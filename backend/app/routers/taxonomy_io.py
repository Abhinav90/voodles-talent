import csv
import io
from typing import List, Optional
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload
from app.auth import get_current_user, get_user_permissions, require_admin, require_permission
from app.database import get_db
from app.models import Candidate, CandidateSkill, Category, JobRole, JobRoleSkill, Shortlist, Skill, User
from app.schemas import CategoryCreate, JobRoleCreate, SkillCreate, SkillMergeRequest, SkillUpdate
from app.services.helpers import (
    generate_candidate_code,
    get_or_create_skill,
    log_activity,
    serialize_candidate,
)

router = APIRouter(tags=["Taxonomy & Import/Export"])


# --- Categories ---
@router.get("/api/categories")
def list_categories(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cats = db.query(Category).order_by(Category.category_name.asc()).all()
    return [{"category_id": c.category_id, "category_name": c.category_name, "description": c.description} for c in cats]


@router.post("/api/categories", status_code=201)
def create_category(payload: CategoryCreate, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    existing = db.query(Category).filter(func.lower(Category.category_name) == payload.category_name.strip().lower()).first()
    if existing:
        raise HTTPException(status_code=400, detail="Category already exists")
    c = Category(category_name=payload.category_name.strip(), description=payload.description)
    db.add(c)
    db.commit()
    return {"category_id": c.category_id, "category_name": c.category_name, "description": c.description}


# --- Skills ---
@router.get("/api/skills")
def list_skills(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    skills = db.query(Skill).options(joinedload(Skill.category)).order_by(Skill.skill_name.asc()).all()
    return [
        {
            "skill_id": s.skill_id,
            "skill_name": s.skill_name,
            "category_id": s.category_id,
            "category_name": s.category.category_name if s.category else None,
        }
        for s in skills
    ]


@router.post("/api/skills", status_code=201)
def create_skill(payload: SkillCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sk = get_or_create_skill(db, payload.skill_name, payload.category_id)
    if payload.category_id and not sk.category_id:
        sk.category_id = payload.category_id
    db.commit()
    return {"skill_id": sk.skill_id, "skill_name": sk.skill_name, "category_id": sk.category_id}


@router.put("/api/skills/{skill_id}")
def update_skill(skill_id: int, payload: SkillUpdate, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    sk = db.query(Skill).filter(Skill.skill_id == skill_id).first()
    if not sk:
        raise HTTPException(status_code=404, detail="Skill not found")
    if payload.skill_name is not None:
        sk.skill_name = payload.skill_name.strip()
    if payload.category_id is not None:
        sk.category_id = payload.category_id
    db.commit()
    return {"skill_id": sk.skill_id, "skill_name": sk.skill_name, "category_id": sk.category_id}


@router.post("/api/skills/merge")
def merge_skills(payload: SkillMergeRequest, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    if payload.source_skill_id == payload.target_skill_id:
        raise HTTPException(status_code=400, detail="Source and target skills must differ")
    src = db.query(Skill).filter(Skill.skill_id == payload.source_skill_id).first()
    tgt = db.query(Skill).filter(Skill.skill_id == payload.target_skill_id).first()
    if not src or not tgt:
        raise HTTPException(status_code=404, detail="Skill not found")

    links = db.query(CandidateSkill).filter(CandidateSkill.skill_id == src.skill_id).all()
    for link in links:
        exists = (
            db.query(CandidateSkill)
            .filter(
                CandidateSkill.candidate_id == link.candidate_id,
                CandidateSkill.skill_id == tgt.skill_id,
                CandidateSkill.skill_type == link.skill_type,
            )
            .first()
        )
        if exists:
            db.delete(link)
        else:
            link.skill_id = tgt.skill_id

    db.delete(src)
    log_activity(db, current_user.user_id, "Skill Merged", f"Merged skill '{src.skill_name}' into '{tgt.skill_name}'.")
    db.commit()
    return {"message": f"Merged '{src.skill_name}' into '{tgt.skill_name}'"}


# --- Job Roles ---
@router.get("/api/job-roles")
def list_job_roles(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    roles = (
        db.query(JobRole)
        .options(joinedload(JobRole.category), joinedload(JobRole.mapped_skills).joinedload(JobRoleSkill.skill))
        .order_by(JobRole.role_name.asc())
        .all()
    )
    return [
        {
            "role_id": r.role_id,
            "role_name": r.role_name,
            "category_id": r.category_id,
            "category_name": r.category.category_name if r.category else None,
            "skills": [{"skill_id": ms.skill.skill_id, "skill_name": ms.skill.skill_name} for ms in r.mapped_skills if ms.skill],
        }
        for r in roles
    ]


@router.post("/api/job-roles", status_code=201)
def create_job_role(payload: JobRoleCreate, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    existing = db.query(JobRole).filter(func.lower(JobRole.role_name) == payload.role_name.strip().lower()).first()
    if existing:
        raise HTTPException(status_code=400, detail="Job role already exists")
    jr = JobRole(role_name=payload.role_name.strip(), category_id=payload.category_id)
    db.add(jr)
    db.flush()
    for sid in payload.skill_ids:
        db.add(JobRoleSkill(role_id=jr.role_id, skill_id=sid))
    db.commit()
    return {"role_id": jr.role_id, "role_name": jr.role_name}


# --- CSV Import ---
@router.post("/api/import/csv")
async def import_csv_candidates(
    file: UploadFile = File(...),
    current_user: User = Depends(require_permission("can_modify_candidates")),
    db: Session = Depends(get_db),
):
    content = await file.read()
    text = content.decode("utf-8-sig", errors="replace")
    reader = csv.DictReader(io.StringIO(text))
    created = 0
    skipped = 0
    errors: List[str] = []

    for idx, row in enumerate(reader, start=2):
        norm = {k.strip().lower(): (v.strip() if v else "") for k, v in row.items() if k}
        name = norm.get("candidate name") or norm.get("full_name") or norm.get("name") or ""
        if not name:
            skipped += 1
            errors.append(f"Row {idx}: Missing candidate name")
            continue

        email = norm.get("email") or None
        if email and db.query(Candidate).filter(func.lower(Candidate.email) == email.lower()).first():
            skipped += 1
            errors.append(f"Row {idx}: Duplicate email {email}")
            continue

        def to_float(val):
            try:
                return float(val) if val else None
            except ValueError:
                return None

        c = Candidate(
            candidate_code=generate_candidate_code(db),
            full_name=name,
            email=email,
            phone=norm.get("phone") or None,
            current_job_title=norm.get("current role") or norm.get("current_job_title") or norm.get("role") or None,
            total_experience=to_float(norm.get("experience") or norm.get("total_experience")) or 0.0,
            current_ctc=to_float(norm.get("current ctc") or norm.get("current_ctc")),
            expected_ctc=to_float(norm.get("expected ctc") or norm.get("expected_ctc")),
            current_in_hand=to_float(norm.get("current in-hand") or norm.get("current_in_hand")),
            expected_in_hand=to_float(norm.get("expected in-hand") or norm.get("expected_in_hand")),
            availability_status=norm.get("availability") or "Unverified",
            location=norm.get("location") or None,
            source="CSV Import",
            added_by=current_user.user_id,
            last_modified_by=current_user.user_id,
        )
        db.add(c)
        db.flush()

        skills_str = norm.get("skills") or ""
        for sname in [s.strip() for s in skills_str.split(",") if s.strip()]:
            sk = get_or_create_skill(db, sname)
            db.add(CandidateSkill(candidate_id=c.candidate_id, skill_id=sk.skill_id, skill_type="primary"))
        created += 1

    log_activity(db, current_user.user_id, "CSV Imported", f"Imported {created} candidates from CSV ({skipped} skipped).")
    db.commit()
    return {"created": created, "skipped": skipped, "errors": errors[:20]}


# --- Export (CSV / Excel) ---
@router.get("/api/export/candidates")
def export_candidates(
    format: str = Query("csv", pattern="^(csv|xlsx)$"),
    requirement_id: Optional[int] = Query(None),
    availability: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    current_user: User = Depends(require_permission("can_export_data")),
    db: Session = Depends(get_db),
):
    perms = get_user_permissions(db, current_user.role)
    include_salary = perms.get("can_view_salary", False)

    q = db.query(Candidate).options(joinedload(Candidate.skills).joinedload(CandidateSkill.skill))
    if requirement_id:
        q = q.join(Shortlist, Shortlist.candidate_id == Candidate.candidate_id).filter(Shortlist.requirement_id == requirement_id)
    else:
        q = q.filter(Candidate.profile_status != "archived")
    if availability:
        q = q.filter(Candidate.availability_status == availability)
    if search:
        like = f"%{search}%"
        q = q.filter(
            (Candidate.full_name.ilike(like))
            | (Candidate.current_job_title.ilike(like))
            | (Candidate.location.ilike(like))
            | (Candidate.candidate_code.ilike(like))
        )

    candidates = q.order_by(Candidate.updated_at.desc()).all()
    rows = [serialize_candidate(c, include_salary=include_salary) for c in candidates]

    headers = [
        "Candidate ID", "Full Name", "Email", "Phone", "Current Role", "Primary Skills",
        "Total Exp (yrs)", "Availability", "Notice Period", "Location",
    ]
    if include_salary:
        headers.extend(["Current CTC", "Expected CTC", "Current In-Hand", "Expected In-Hand"])

    def build_row(r):
        base = [
            r["candidate_code"], r["full_name"], r["email"] or "", r["phone"] or "",
            r["current_job_title"] or "", ", ".join(r["primary_skills"]),
            r["total_experience"] or 0, r["availability_status"], r["notice_period"] or "", r["location"] or "",
        ]
        if include_salary:
            base.extend([r["current_ctc"] or "", r["expected_ctc"] or "", r["current_in_hand"] or "", r["expected_in_hand"] or ""])
        return base

    if format == "xlsx":
        wb = Workbook()
        ws = wb.active
        ws.title = "Candidates"
        ws.append(headers)
        for r in rows:
            ws.append(build_row(r))
        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)
        return StreamingResponse(
            buf,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": "attachment; filename=candidates_export.xlsx"},
        )

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(headers)
    for r in rows:
        writer.writerow(build_row(r))
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=candidates_export.csv"},
    )
