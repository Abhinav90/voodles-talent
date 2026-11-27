from datetime import datetime, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload
from app.auth import get_current_user
from app.database import get_db
from app.models import (
    ActivityLog,
    Candidate,
    CandidateSkill,
    Category,
    Shortlist,
    Skill,
    User,
)

router = APIRouter(tags=["Dashboard & Activity"])


@router.get("/api/dashboard/stats")
def get_dashboard_stats(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    now = datetime.utcnow()
    thirty_days_ago = now - timedelta(days=30)

    active_q = db.query(Candidate).filter(Candidate.profile_status != "archived")

    total_candidates = active_q.count()
    active_candidates = active_q.filter(Candidate.availability_status == "Open to Work").count()
    not_looking = active_q.filter(Candidate.availability_status == "Not Looking").count()
    available_candidates = active_q.filter(Candidate.availability_status == "Immediately Available").count()
    notice_period = active_q.filter(Candidate.availability_status == "Serving Notice Period").count()
    recently_added = active_q.filter(Candidate.created_at >= thirty_days_ago).count()
    profiles_updated = active_q.filter(Candidate.updated_at >= thirty_days_ago).count()
    incomplete_profiles = active_q.filter(Candidate.profile_status == "incomplete").count()

    return {
        "total_candidates": total_candidates,
        "active_candidates": active_candidates,
        "not_looking": not_looking,
        "available_candidates": available_candidates,
        "notice_period": notice_period,
        "recently_added": recently_added,
        "profiles_updated": profiles_updated,
        "incomplete_profiles": incomplete_profiles,
    }


@router.get("/api/dashboard/analytics")
def get_dashboard_analytics(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    candidates = db.query(Candidate).filter(Candidate.profile_status != "archived").all()

    # Availability breakdown
    avail_counts = {}
    role_counts = {}
    loc_counts = {}
    emp_counts = {}
    exp_buckets = {"0-2 yrs": 0, "2-5 yrs": 0, "5-8 yrs": 0, "8+ yrs": 0}

    for c in candidates:
        avail_counts[c.availability_status] = avail_counts.get(c.availability_status, 0) + 1
        role = c.current_job_title or c.target_job_role or "Unspecified"
        role_counts[role] = role_counts.get(role, 0) + 1
        loc = c.location or "Unspecified"
        loc_counts[loc] = loc_counts.get(loc, 0) + 1
        emp = c.employment_type or "Full-time"
        emp_counts[emp] = emp_counts.get(emp, 0) + 1

        exp = c.total_experience or 0
        if exp < 2:
            exp_buckets["0-2 yrs"] += 1
        elif exp < 5:
            exp_buckets["2-5 yrs"] += 1
        elif exp < 8:
            exp_buckets["5-8 yrs"] += 1
        else:
            exp_buckets["8+ yrs"] += 1

    # Technical category breakdown via candidate_skills -> skills -> categories
    cat_rows = (
        db.query(Category.category_name, func.count(func.distinct(CandidateSkill.candidate_id)))
        .join(Skill, Skill.category_id == Category.category_id)
        .join(CandidateSkill, CandidateSkill.skill_id == Skill.skill_id)
        .group_by(Category.category_name)
        .all()
    )

    recent_shortlists = (
        db.query(Shortlist)
        .options(joinedload(Shortlist.candidate), joinedload(Shortlist.requirement))
        .order_by(Shortlist.created_at.desc())
        .limit(5)
        .all()
    )

    return {
        "by_category": [{"name": r[0], "count": r[1]} for r in cat_rows],
        "by_experience": [{"name": k, "count": v} for k, v in exp_buckets.items()],
        "by_availability": [{"name": k, "count": v} for k, v in avail_counts.items()],
        "by_job_role": sorted(
            [{"name": k, "count": v} for k, v in role_counts.items()], key=lambda x: -x["count"]
        )[:8],
        "by_location": sorted(
            [{"name": k, "count": v} for k, v in loc_counts.items()], key=lambda x: -x["count"]
        )[:8],
        "by_employment_type": [{"name": k, "count": v} for k, v in emp_counts.items()],
        "recent_shortlists": [
            {
                "shortlist_id": s.shortlist_id,
                "candidate_name": s.candidate.full_name if s.candidate else "Unknown",
                "candidate_id": s.candidate_id,
                "requirement_title": s.requirement.job_title if s.requirement else "Unknown",
                "client_name": s.requirement.client_name if s.requirement else "",
                "created_at": s.created_at.isoformat() if s.created_at else None,
            }
            for s in recent_shortlists
        ],
    }


@router.get("/api/activity-logs")
def get_activity_logs(
    action: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(ActivityLog).options(joinedload(ActivityLog.user)).order_by(ActivityLog.created_at.desc())
    if action:
        q = q.filter(ActivityLog.action == action)
    logs = q.limit(limit).all()
    return [
        {
            "activity_id": l.activity_id,
            "user_name": l.user.name if l.user else "System",
            "action": l.action,
            "candidate_id": l.candidate_id,
            "description": l.description,
            "created_at": l.created_at.isoformat() if l.created_at else None,
        }
        for l in logs
    ]
