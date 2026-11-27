from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload
from app.auth import get_current_user, get_user_permissions, require_permission
from app.database import get_db
from app.models import Candidate, CandidateSkill, Requirement, Shortlist, User
from app.schemas import RequirementCreate, RequirementUpdate, ShortlistBatchRequest
from app.services.helpers import log_activity, serialize_candidate
from app.services.search_engine import parse_natural_language_query, score_candidate

router = APIRouter(tags=["Search & Requirement Matching"])


@router.get("/api/search/natural")
def natural_language_search(
    q: str = Query(..., min_length=1),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    parsed = parse_natural_language_query(q)
    perms = get_user_permissions(db, current_user.role)
    include_salary = perms.get("can_view_salary", False)

    candidates = (
        db.query(Candidate)
        .options(joinedload(Candidate.skills).joinedload(CandidateSkill.skill))
        .filter(Candidate.profile_status != "archived")
        .all()
    )

    q_lower = q.lower().strip()
    scored_results = []
    for c in candidates:
        # Direct name/code/email/skill match check
        text_blob = " ".join(
            [
                c.full_name or "",
                c.candidate_code or "",
                c.current_job_title or "",
                c.target_job_role or "",
                c.location or "",
                " ".join(cs.skill.skill_name for cs in c.skills if cs.skill),
            ]
        ).lower()

        has_structured = any(
            [
                parsed["skills"],
                parsed["role"],
                parsed["min_experience"] is not None,
                parsed["max_experience"] is not None,
                parsed["availability"],
                parsed["max_expected_ctc"] is not None,
                parsed["location"],
            ]
        )

        if not has_structured and q_lower not in text_blob:
            continue

        rel_score = score_candidate(
            c,
            required_skills=parsed["skills"],
            target_role=parsed["role"],
            min_exp=parsed["min_experience"],
            max_exp=parsed["max_experience"],
            preferred_availability=parsed["availability"],
            max_budget=parsed["max_expected_ctc"],
            required_location=parsed["location"],
        )

        # Filter out very weak matches when structured filters exist
        if has_structured and rel_score < 35.0:
            continue

        scored_results.append(
            serialize_candidate(c, include_salary=include_salary, relevance_score=rel_score)
        )

    scored_results.sort(key=lambda x: x["relevance_score"], reverse=True)
    return {"parsed_query": parsed, "total": len(scored_results), "results": scored_results}


# --- Requirements ---
@router.get("/api/requirements")
def list_requirements(
    status: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Requirement).options(joinedload(Requirement.shortlists)).order_by(Requirement.created_at.desc())
    if status:
        q = q.filter(Requirement.status == status)
    reqs = q.all()
    return [
        {
            "requirement_id": r.requirement_id,
            "requirement_code": r.requirement_code,
            "client_name": r.client_name,
            "job_title": r.job_title,
            "required_skills": r.required_skills,
            "min_experience": r.min_experience,
            "max_experience": r.max_experience,
            "location": r.location,
            "employment_type": r.employment_type,
            "budget": r.budget,
            "required_resources": r.required_resources,
            "preferred_availability": r.preferred_availability,
            "description": r.description,
            "status": r.status,
            "shortlist_count": len(r.shortlists),
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in reqs
    ]


@router.post("/api/requirements", status_code=201)
def create_requirement(
    payload: RequirementCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    max_id = db.query(func.max(Requirement.requirement_id)).scalar() or 0
    code = f"REQ-{max_id + 1:04d}"
    r = Requirement(requirement_code=code, **payload.model_dump(), created_by=current_user.user_id)
    db.add(r)
    db.flush()
    log_activity(db, current_user.user_id, "Requirement Created", f"Created requirement {code}: {r.job_title} for {r.client_name}.")
    db.commit()
    return {"requirement_id": r.requirement_id, "requirement_code": r.requirement_code}


@router.put("/api/requirements/{requirement_id}")
def update_requirement(
    requirement_id: int,
    payload: RequirementUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    r = db.query(Requirement).filter(Requirement.requirement_id == requirement_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Requirement not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(r, k, v)
    db.commit()
    return {"message": "Requirement updated"}


@router.get("/api/requirements/{requirement_id}/match")
def match_candidates_for_requirement(
    requirement_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    req = db.query(Requirement).filter(Requirement.requirement_id == requirement_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Requirement not found")

    perms = get_user_permissions(db, current_user.role)
    include_salary = perms.get("can_view_salary", False)
    req_skills = [s.strip() for s in (req.required_skills or "").split(",") if s.strip()]

    shortlisted_ids = {s.candidate_id for s in db.query(Shortlist).filter(Shortlist.requirement_id == requirement_id).all()}

    candidates = (
        db.query(Candidate)
        .options(joinedload(Candidate.skills).joinedload(CandidateSkill.skill))
        .filter(Candidate.profile_status != "archived")
        .all()
    )

    matches = []
    for c in candidates:
        sc = score_candidate(
            c,
            required_skills=req_skills,
            target_role=req.job_title,
            min_exp=req.min_experience,
            max_exp=req.max_experience,
            preferred_availability=req.preferred_availability,
            max_budget=req.budget,
            required_location=req.location,
        )
        if sc >= 35.0:
            item = serialize_candidate(c, include_salary=include_salary, relevance_score=sc)
            item["is_shortlisted"] = c.candidate_id in shortlisted_ids
            matches.append(item)

    matches.sort(key=lambda x: x["relevance_score"], reverse=True)
    return {"requirement_id": req.requirement_id, "matches": matches}


@router.get("/api/requirements/{requirement_id}/shortlist")
def get_shortlist(
    requirement_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    perms = get_user_permissions(db, current_user.role)
    include_salary = perms.get("can_view_salary", False)
    rows = (
        db.query(Shortlist)
        .options(joinedload(Shortlist.candidate).joinedload(Candidate.skills).joinedload(CandidateSkill.skill))
        .filter(Shortlist.requirement_id == requirement_id)
        .order_by(Shortlist.created_at.desc())
        .all()
    )
    return [
        {
            "shortlist_id": s.shortlist_id,
            "notes": s.notes,
            "created_at": s.created_at.isoformat() if s.created_at else None,
            "candidate": serialize_candidate(s.candidate, include_salary=include_salary),
        }
        for s in rows
        if s.candidate
    ]


@router.post("/api/requirements/{requirement_id}/shortlist")
def add_to_shortlist(
    requirement_id: int,
    payload: ShortlistBatchRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    req = db.query(Requirement).filter(Requirement.requirement_id == requirement_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Requirement not found")

    added = 0
    for cid in payload.candidate_ids:
        exists = (
            db.query(Shortlist)
            .filter(Shortlist.requirement_id == requirement_id, Shortlist.candidate_id == cid)
            .first()
        )
        if not exists:
            db.add(Shortlist(requirement_id=requirement_id, candidate_id=cid, added_by=current_user.user_id, notes=payload.notes))
            added += 1
    log_activity(db, current_user.user_id, "Shortlist Updated", f"Added {added} candidate(s) to shortlist for {req.requirement_code}.")
    db.commit()
    return {"added": added}


@router.delete("/api/requirements/{requirement_id}/shortlist/{candidate_id}")
def remove_from_shortlist(
    requirement_id: int,
    candidate_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = (
        db.query(Shortlist)
        .filter(Shortlist.requirement_id == requirement_id, Shortlist.candidate_id == candidate_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Shortlist entry not found")
    db.delete(row)
    db.commit()
    return {"message": "Removed from shortlist"}
