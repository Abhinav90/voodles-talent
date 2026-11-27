from datetime import datetime, timedelta
from typing import Dict, List, Optional
from sqlalchemy import func, or_
from sqlalchemy.orm import Session
from app.models import (
    ActivityLog,
    Candidate,
    CandidateHistory,
    CandidateSkill,
    Skill,
    User,
)


def log_activity(
    db: Session,
    user_id: Optional[int],
    action: str,
    description: str,
    candidate_id: Optional[int] = None,
):
    entry = ActivityLog(
        user_id=user_id,
        candidate_id=candidate_id,
        action=action,
        description=description,
    )
    db.add(entry)


def record_history(
    db: Session,
    candidate_id: int,
    user_id: Optional[int],
    change_type: str,
    old_value: Optional[str],
    new_value: Optional[str],
):
    entry = CandidateHistory(
        candidate_id=candidate_id,
        user_id=user_id,
        change_type=change_type,
        old_value=old_value,
        new_value=new_value,
    )
    db.add(entry)


def generate_candidate_code(db: Session) -> str:
    max_id = db.query(func.max(Candidate.candidate_id)).scalar() or 0
    return f"CAND-{max_id + 1:04d}"


def get_or_create_skill(db: Session, skill_name: str, category_id: Optional[int] = None) -> Skill:
    clean = skill_name.strip()
    existing = db.query(Skill).filter(func.lower(Skill.skill_name) == clean.lower()).first()
    if existing:
        return existing
    skill = Skill(skill_name=clean, category_id=category_id)
    db.add(skill)
    db.flush()
    return skill


def sync_candidate_skills(db: Session, candidate: Candidate, skills_in: list):
    db.query(CandidateSkill).filter(CandidateSkill.candidate_id == candidate.candidate_id).delete()
    seen = set()
    for item in skills_in:
        name = item.skill_name.strip()
        if not name:
            continue
        key = (name.lower(), item.skill_type)
        if key in seen:
            continue
        seen.add(key)
        skill = get_or_create_skill(db, name)
        db.add(
            CandidateSkill(
                candidate_id=candidate.candidate_id,
                skill_id=skill.skill_id,
                skill_type=item.skill_type,
                experience_years=item.experience_years,
            )
        )


def find_duplicates(
    db: Session,
    email: Optional[str] = None,
    phone: Optional[str] = None,
    full_name: Optional[str] = None,
    linkedin_url: Optional[str] = None,
    exclude_candidate_id: Optional[int] = None,
) -> List[Dict]:
    conditions = []
    if email and email.strip():
        conditions.append(func.lower(Candidate.email) == email.strip().lower())
    if phone and phone.strip():
        digits = "".join(ch for ch in phone if ch.isdigit())
        if len(digits) >= 7:
            conditions.append(Candidate.phone.ilike(f"%{digits[-10:]}%"))
    if linkedin_url and linkedin_url.strip():
        conditions.append(func.lower(Candidate.linkedin_url) == linkedin_url.strip().lower())
    if full_name and full_name.strip():
        conditions.append(func.lower(Candidate.full_name) == full_name.strip().lower())

    if not conditions:
        return []

    query = db.query(Candidate).filter(or_(*conditions))
    if exclude_candidate_id:
        query = query.filter(Candidate.candidate_id != exclude_candidate_id)

    matches = query.limit(10).all()
    results = []
    for c in matches:
        reasons = []
        if email and c.email and c.email.lower() == email.strip().lower():
            reasons.append("Email")
        if phone and c.phone and "".join(ch for ch in phone if ch.isdigit())[-10:] in "".join(ch for ch in c.phone if ch.isdigit()):
            reasons.append("Phone")
        if linkedin_url and c.linkedin_url and c.linkedin_url.lower() == linkedin_url.strip().lower():
            reasons.append("LinkedIn URL")
        if full_name and c.full_name.lower() == full_name.strip().lower():
            reasons.append("Full Name")
        results.append(
            {
                "candidate_id": c.candidate_id,
                "candidate_code": c.candidate_code,
                "full_name": c.full_name,
                "email": c.email,
                "phone": c.phone,
                "current_job_title": c.current_job_title,
                "availability_status": c.availability_status,
                "match_reasons": reasons,
                "is_primary_match": ("Email" in reasons or "Phone" in reasons),
            }
        )
    return results


def serialize_candidate(
    c: Candidate,
    include_salary: bool = True,
    include_internal: bool = True,
    relevance_score: Optional[float] = None,
) -> Dict:
    primary_skills = [cs.skill.skill_name for cs in c.skills if cs.skill and cs.skill_type == "primary"]
    secondary_skills = [cs.skill.skill_name for cs in c.skills if cs.skill and cs.skill_type != "primary"]
    needs_verification = (
        c.availability_status == "Unverified"
        or c.last_availability_confirmed_at is None
        or (datetime.utcnow() - c.last_availability_confirmed_at) > timedelta(days=30)
    )

    data = {
        "candidate_id": c.candidate_id,
        "candidate_code": c.candidate_code,
        "full_name": c.full_name,
        "email": c.email,
        "phone": c.phone,
        "alternate_phone": c.alternate_phone,
        "location": c.location,
        "preferred_location": c.preferred_location,
        "linkedin_url": c.linkedin_url,
        "github_url": c.github_url,
        "current_company": c.current_company,
        "current_job_title": c.current_job_title,
        "target_job_role": c.target_job_role,
        "total_experience": c.total_experience,
        "relevant_experience": c.relevant_experience,
        "employment_type": c.employment_type,
        "highest_qualification": c.highest_qualification,
        "graduation_year": c.graduation_year,
        "certifications": c.certifications,
        "previous_employment": c.previous_employment,
        "currency": c.currency,
        "currently_looking": c.currently_looking,
        "availability_status": c.availability_status,
        "notice_period": c.notice_period,
        "last_working_date": c.last_working_date.isoformat() if c.last_working_date else None,
        "available_from": c.available_from.isoformat() if c.available_from else None,
        "preferred_employment_type": c.preferred_employment_type,
        "open_to_relocation": c.open_to_relocation,
        "open_to_remote": c.open_to_remote,
        "availability_remarks": c.availability_remarks,
        "last_contacted_date": c.last_contacted_date.isoformat() if c.last_contacted_date else None,
        "last_availability_confirmed_at": c.last_availability_confirmed_at.isoformat() if c.last_availability_confirmed_at else None,
        "next_follow_up_date": c.next_follow_up_date.isoformat() if c.next_follow_up_date else None,
        "needs_availability_verification": needs_verification,
        "resume_file_path": c.resume_file_path,
        "resume_original_name": c.resume_original_name,
        "resume_upload_date": c.resume_upload_date.isoformat() if c.resume_upload_date else None,
        "resume_version": c.resume_version,
        "profile_status": c.profile_status,
        "primary_skills": primary_skills,
        "secondary_skills": secondary_skills,
        "all_skills": [
            {
                "skill_id": cs.skill_id,
                "skill_name": cs.skill.skill_name,
                "skill_type": cs.skill_type,
                "experience_years": cs.experience_years,
            }
            for cs in c.skills
            if cs.skill
        ],
        "created_at": c.created_at.isoformat() if c.created_at else None,
        "updated_at": c.updated_at.isoformat() if c.updated_at else None,
    }

    if include_salary:
        data.update(
            {
                "current_ctc": c.current_ctc,
                "expected_ctc": c.expected_ctc,
                "current_in_hand": c.current_in_hand,
                "expected_in_hand": c.expected_in_hand,
            }
        )
    else:
        data.update(
            {
                "current_ctc": None,
                "expected_ctc": None,
                "current_in_hand": None,
                "expected_in_hand": None,
                "salary_restricted": True,
            }
        )

    if include_internal:
        data.update(
            {
                "source": c.source,
                "verification_status": c.verification_status,
                "consent_recorded": c.consent_recorded,
                "internal_remarks": c.internal_remarks,
                "recruiter_assigned": c.recruiter_assigned,
                "added_by": c.added_by,
                "last_modified_by": c.last_modified_by,
            }
        )

    if relevance_score is not None:
        data["relevance_score"] = relevance_score

    return data
