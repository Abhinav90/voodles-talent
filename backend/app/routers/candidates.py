from datetime import datetime, timedelta
from pathlib import Path
from typing import List, Optional
import uuid
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload
from app.auth import get_current_user, get_user_permissions, require_admin, require_permission
from app.config import get_settings
from app.database import get_db
from app.models import (
    Candidate,
    CandidateHistory,
    CandidateNote,
    CandidateSkill,
    Skill,
    User,
)
from app.schemas import (
    AvailabilityUpdate,
    CandidateCreate,
    CandidateUpdate,
    DuplicateCheckRequest,
    MergeCandidatesRequest,
    NoteCreate,
)
from app.services.helpers import (
    find_duplicates,
    generate_candidate_code,
    log_activity,
    record_history,
    serialize_candidate,
    sync_candidate_skills,
)
from app.services.resume_parser import extract_text_from_file, parse_resume_text

router = APIRouter(tags=["Candidates & Resumes"])
settings = get_settings()

ALLOWED_EXTENSIONS = {".pdf", ".docx"}


@router.get("/api/candidates")
def list_candidates(
    search: Optional[str] = Query(None),
    job_role: Optional[str] = Query(None),
    skills: Optional[str] = Query(None),
    min_exp: Optional[float] = Query(None),
    max_exp: Optional[float] = Query(None),
    location: Optional[str] = Query(None),
    preferred_location: Optional[str] = Query(None),
    employment_type: Optional[str] = Query(None),
    availability: Optional[str] = Query(None),
    min_expected_ctc: Optional[float] = Query(None),
    max_expected_ctc: Optional[float] = Query(None),
    min_current_ctc: Optional[float] = Query(None),
    max_current_ctc: Optional[float] = Query(None),
    profile_filter: Optional[str] = Query(None),  # recently_added, recently_updated, complete, incomplete, archived, unverified_availability
    sort_by: str = Query("updated_at"),
    sort_dir: str = Query("desc"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    perms = get_user_permissions(db, current_user.role)
    include_salary = perms.get("can_view_salary", False)
    include_internal = current_user.role in ("admin", "recruiter")

    q = db.query(Candidate).options(joinedload(Candidate.skills).joinedload(CandidateSkill.skill))

    if profile_filter == "archived":
        q = q.filter(Candidate.profile_status == "archived")
    else:
        q = q.filter(Candidate.profile_status != "archived")

    if profile_filter == "recently_added":
        q = q.filter(Candidate.created_at >= datetime.utcnow() - timedelta(days=30))
    elif profile_filter == "recently_updated":
        q = q.filter(Candidate.updated_at >= datetime.utcnow() - timedelta(days=30))
    elif profile_filter == "complete":
        q = q.filter(Candidate.profile_status == "complete")
    elif profile_filter == "incomplete":
        q = q.filter(Candidate.profile_status == "incomplete")
    elif profile_filter == "unverified_availability":
        cutoff = datetime.utcnow() - timedelta(days=30)
        q = q.filter(
            or_(
                Candidate.availability_status == "Unverified",
                Candidate.last_availability_confirmed_at.is_(None),
                Candidate.last_availability_confirmed_at < cutoff,
            )
        )

    if search:
        like = f"%{search.strip()}%"
        q = q.filter(
            or_(
                Candidate.full_name.ilike(like),
                Candidate.email.ilike(like),
                Candidate.phone.ilike(like),
                Candidate.current_job_title.ilike(like),
                Candidate.target_job_role.ilike(like),
                Candidate.candidate_code.ilike(like),
                Candidate.location.ilike(like),
                Candidate.skills.any(CandidateSkill.skill.has(Skill.skill_name.ilike(like))),
            )
        )

    if job_role:
        like_r = f"%{job_role.strip()}%"
        q = q.filter(or_(Candidate.current_job_title.ilike(like_r), Candidate.target_job_role.ilike(like_r)))

    if skills:
        for sk in [s.strip() for s in skills.split(",") if s.strip()]:
            q = q.filter(Candidate.skills.any(CandidateSkill.skill.has(Skill.skill_name.ilike(f"%{sk}%"))))

    if min_exp is not None:
        q = q.filter(Candidate.total_experience >= min_exp)
    if max_exp is not None:
        q = q.filter(Candidate.total_experience <= max_exp)
    if location:
        q = q.filter(Candidate.location.ilike(f"%{location.strip()}%"))
    if preferred_location:
        q = q.filter(Candidate.preferred_location.ilike(f"%{preferred_location.strip()}%"))
    if employment_type:
        q = q.filter(Candidate.employment_type == employment_type)
    if availability:
        statuses = [s.strip() for s in availability.split(",") if s.strip()]
        q = q.filter(Candidate.availability_status.in_(statuses))

    if include_salary:
        if min_expected_ctc is not None:
            q = q.filter(Candidate.expected_ctc >= min_expected_ctc)
        if max_expected_ctc is not None:
            q = q.filter(Candidate.expected_ctc <= max_expected_ctc)
        if min_current_ctc is not None:
            q = q.filter(Candidate.current_ctc >= min_current_ctc)
        if max_current_ctc is not None:
            q = q.filter(Candidate.current_ctc <= max_current_ctc)

    sort_col = getattr(Candidate, sort_by, Candidate.updated_at)
    q = q.order_by(sort_col.desc() if sort_dir == "desc" else sort_col.asc())

    total = q.count()
    items = q.offset((page - 1) * page_size).limit(page_size).all()

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": [
            serialize_candidate(c, include_salary=include_salary, include_internal=include_internal) for c in items
        ],
    }


@router.post("/api/candidates/check-duplicates")
def check_duplicates(
    payload: DuplicateCheckRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    matches = find_duplicates(
        db,
        email=payload.email,
        phone=payload.phone,
        full_name=payload.full_name,
        linkedin_url=payload.linkedin_url,
        exclude_candidate_id=payload.exclude_candidate_id,
    )
    return {"duplicates": matches}


@router.post("/api/candidates", status_code=201)
def create_candidate(
    payload: CandidateCreate,
    current_user: User = Depends(require_permission("can_modify_candidates")),
    db: Session = Depends(get_db),
):
    data = payload.model_dump(exclude={"skills"})
    c = Candidate(
        candidate_code=generate_candidate_code(db),
        **data,
        added_by=current_user.user_id,
        last_modified_by=current_user.user_id,
        resume_upload_date=datetime.utcnow() if payload.resume_file_path else None,
        last_availability_confirmed_at=datetime.utcnow() if payload.availability_status != "Unverified" else None,
    )
    db.add(c)
    db.flush()

    if payload.skills:
        sync_candidate_skills(db, c, payload.skills)

    log_activity(db, current_user.user_id, "Candidate Added", f"Added candidate {c.full_name} ({c.candidate_code}).", c.candidate_id)
    db.commit()
    db.refresh(c)
    perms = get_user_permissions(db, current_user.role)
    return serialize_candidate(c, include_salary=perms["can_view_salary"])


@router.get("/api/candidates/{candidate_id}")
def get_candidate(candidate_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = (
        db.query(Candidate)
        .options(
            joinedload(Candidate.skills).joinedload(CandidateSkill.skill),
            joinedload(Candidate.notes).joinedload(CandidateNote.author),
            joinedload(Candidate.history).joinedload(CandidateHistory.user),
        )
        .filter(Candidate.candidate_id == candidate_id)
        .first()
    )
    if not c:
        raise HTTPException(status_code=404, detail="Candidate not found")

    perms = get_user_permissions(db, current_user.role)
    include_internal = current_user.role in ("admin", "recruiter")
    data = serialize_candidate(c, include_salary=perms["can_view_salary"], include_internal=include_internal)
    data["notes"] = (
        [
            {
                "note_id": n.note_id,
                "note": n.note,
                "author_name": n.author.name if n.author else "Unknown",
                "created_at": n.created_at.isoformat() if n.created_at else None,
            }
            for n in sorted(c.notes, key=lambda x: x.created_at, reverse=True)
        ]
        if include_internal
        else []
    )
    data["history"] = [
        {
            "history_id": h.history_id,
            "change_type": h.change_type,
            "old_value": h.old_value,
            "new_value": h.new_value,
            "user_name": h.user.name if h.user else "System",
            "created_at": h.created_at.isoformat() if h.created_at else None,
        }
        for h in sorted(c.history, key=lambda x: x.created_at, reverse=True)
    ]
    return data


@router.put("/api/candidates/{candidate_id}")
def update_candidate(
    candidate_id: int,
    payload: CandidateUpdate,
    current_user: User = Depends(require_permission("can_modify_candidates")),
    db: Session = Depends(get_db),
):
    c = db.query(Candidate).filter(Candidate.candidate_id == candidate_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Candidate not found")

    old_ctc = c.expected_ctc
    old_avail = c.availability_status

    updates = payload.model_dump(exclude_unset=True, exclude={"skills"})
    for field, val in updates.items():
        setattr(c, field, val)
    c.last_modified_by = current_user.user_id
    c.updated_at = datetime.utcnow()

    if payload.skills is not None:
        sync_candidate_skills(db, c, payload.skills)

    if "expected_ctc" in updates and updates["expected_ctc"] != old_ctc:
        record_history(db, c.candidate_id, current_user.user_id, "Salary Updated", str(old_ctc), str(c.expected_ctc))
        log_activity(db, current_user.user_id, "Salary Information Updated", f"Updated expected CTC for {c.full_name}.", c.candidate_id)

    if "availability_status" in updates and updates["availability_status"] != old_avail:
        record_history(db, c.candidate_id, current_user.user_id, "Availability Updated", old_avail, c.availability_status)
        log_activity(db, current_user.user_id, "Availability Changed", f"Changed availability of {c.full_name} to {c.availability_status}.", c.candidate_id)

    log_activity(db, current_user.user_id, "Candidate Updated", f"Updated profile for {c.full_name} ({c.candidate_code}).", c.candidate_id)
    db.commit()
    db.refresh(c)
    perms = get_user_permissions(db, current_user.role)
    return serialize_candidate(c, include_salary=perms["can_view_salary"])


@router.patch("/api/candidates/{candidate_id}/availability")
def update_availability(
    candidate_id: int,
    payload: AvailabilityUpdate,
    current_user: User = Depends(require_permission("can_modify_candidates")),
    db: Session = Depends(get_db),
):
    c = db.query(Candidate).filter(Candidate.candidate_id == candidate_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Candidate not found")

    old_status = c.availability_status
    c.availability_status = payload.availability_status
    c.notice_period = payload.notice_period
    c.available_from = payload.available_from
    c.last_working_date = payload.last_working_date
    c.last_contacted_date = payload.last_contacted_date
    c.next_follow_up_date = payload.next_follow_up_date
    c.availability_remarks = payload.availability_remarks
    if payload.confirm_availability:
        c.last_availability_confirmed_at = datetime.utcnow()
        c.verification_status = "Verified"
    c.last_modified_by = current_user.user_id
    c.updated_at = datetime.utcnow()

    record_history(db, c.candidate_id, current_user.user_id, "Availability Updated", old_status, payload.availability_status)
    log_activity(
        db,
        current_user.user_id,
        "Availability Changed",
        f"Updated availability of {c.full_name} from {old_status} to {payload.availability_status}.",
        c.candidate_id,
    )
    db.commit()
    return {"message": "Availability updated", "availability_status": c.availability_status}


@router.post("/api/candidates/{candidate_id}/notes", status_code=201)
def add_note(
    candidate_id: int,
    payload: NoteCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    c = db.query(Candidate).filter(Candidate.candidate_id == candidate_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Candidate not found")
    note = CandidateNote(candidate_id=candidate_id, user_id=current_user.user_id, note=payload.note.strip())
    db.add(note)
    db.commit()
    return {"note_id": note.note_id, "note": note.note, "author_name": current_user.name, "created_at": note.created_at.isoformat()}


@router.post("/api/candidates/{candidate_id}/archive")
def archive_candidate(
    candidate_id: int,
    current_user: User = Depends(require_permission("can_modify_candidates")),
    db: Session = Depends(get_db),
):
    c = db.query(Candidate).filter(Candidate.candidate_id == candidate_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Candidate not found")
    c.profile_status = "archived"
    c.updated_at = datetime.utcnow()
    log_activity(db, current_user.user_id, "Candidate Archived", f"Archived candidate {c.full_name} ({c.candidate_code}).", c.candidate_id)
    db.commit()
    return {"message": "Candidate archived"}


@router.delete("/api/candidates/{candidate_id}")
def delete_candidate(
    candidate_id: int,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    c = db.query(Candidate).filter(Candidate.candidate_id == candidate_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Candidate not found")
    name, code = c.full_name, c.candidate_code
    db.delete(c)
    log_activity(db, current_user.user_id, "Candidate Deleted", f"Permanently deleted candidate {name} ({code}).")
    db.commit()
    return {"message": "Candidate deleted"}


@router.post("/api/candidates/merge")
def merge_candidates(
    payload: MergeCandidatesRequest,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if payload.primary_candidate_id == payload.duplicate_candidate_id:
        raise HTTPException(status_code=400, detail="Cannot merge a candidate with themselves")
    primary = db.query(Candidate).filter(Candidate.candidate_id == payload.primary_candidate_id).first()
    dup = db.query(Candidate).filter(Candidate.candidate_id == payload.duplicate_candidate_id).first()
    if not primary or not dup:
        raise HTTPException(status_code=404, detail="Candidate not found")

    for field in ["email", "phone", "location", "current_company", "current_job_title", "linkedin_url", "github_url", "resume_file_path"]:
        if not getattr(primary, field) and getattr(dup, field):
            setattr(primary, field, getattr(dup, field))

    # Merge skills
    existing_skill_ids = {cs.skill_id for cs in primary.skills}
    for cs in dup.skills:
        if cs.skill_id not in existing_skill_ids:
            db.add(CandidateSkill(candidate_id=primary.candidate_id, skill_id=cs.skill_id, skill_type=cs.skill_type))

    dup.profile_status = "archived"
    log_activity(db, current_user.user_id, "Candidate Merged", f"Merged {dup.candidate_code} into {primary.candidate_code}.", primary.candidate_id)
    db.commit()
    return {"message": f"Merged {dup.candidate_code} into {primary.candidate_code}"}


# --- Resume Upload, Parse, Bulk Upload, Download ---
@router.post("/api/resumes/parse")
async def upload_and_parse_resume(
    file: UploadFile = File(...),
    current_user: User = Depends(require_permission("can_modify_candidates")),
):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Only PDF and DOCX files are supported")

    content = await file.read()
    if len(content) > settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024:
        raise HTTPException(status_code=400, detail=f"File exceeds {settings.MAX_UPLOAD_SIZE_MB}MB limit")

    stored_name = f"{uuid.uuid4().hex}{ext}"
    dest = settings.upload_path / stored_name
    dest.write_bytes(content)

    try:
        text = extract_text_from_file(dest)
        parsed = parse_resume_text(text, file.filename or "")
    except Exception as exc:
        parsed = {"full_name": "", "email": "", "phone": "", "skills": [], "extracted_text": "", "parse_warning": str(exc)}

    return {
        "resume_file_path": stored_name,
        "resume_original_name": file.filename,
        "parsed": parsed,
    }


@router.post("/api/resumes/bulk-parse")
async def bulk_parse_resumes(
    files: List[UploadFile] = File(...),
    current_user: User = Depends(require_permission("can_modify_candidates")),
    db: Session = Depends(get_db),
):
    results = []
    for f in files:
        ext = Path(f.filename or "").suffix.lower()
        if ext not in ALLOWED_EXTENSIONS:
            results.append({"filename": f.filename, "status": "error", "error": "Unsupported file type (PDF/DOCX only)"})
            continue
        try:
            content = await f.read()
            if len(content) > settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024:
                results.append({"filename": f.filename, "status": "error", "error": f"Exceeds {settings.MAX_UPLOAD_SIZE_MB}MB"})
                continue
            stored_name = f"{uuid.uuid4().hex}{ext}"
            dest = settings.upload_path / stored_name
            dest.write_bytes(content)
            text = extract_text_from_file(dest)
            parsed = parse_resume_text(text, f.filename or "")
            dups = find_duplicates(db, email=parsed.get("email"), phone=parsed.get("phone"), full_name=parsed.get("full_name"))
            results.append(
                {
                    "filename": f.filename,
                    "status": "ok",
                    "resume_file_path": stored_name,
                    "resume_original_name": f.filename,
                    "parsed": parsed,
                    "duplicates": dups,
                }
            )
        except Exception as exc:
            results.append({"filename": f.filename, "status": "error", "error": str(exc)})
    return {"results": results}


@router.get("/api/candidates/{candidate_id}/resume")
def download_resume(
    candidate_id: int,
    current_user: User = Depends(require_permission("can_download_resume")),
    db: Session = Depends(get_db),
):
    c = db.query(Candidate).filter(Candidate.candidate_id == candidate_id).first()
    if not c or not c.resume_file_path:
        raise HTTPException(status_code=404, detail="Resume not found for this candidate")
    file_path = settings.upload_path / c.resume_file_path
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Resume file missing on server")
    return FileResponse(path=str(file_path), filename=c.resume_original_name or c.resume_file_path)
