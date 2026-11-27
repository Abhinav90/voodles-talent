import re
from typing import Dict, List, Optional
from app.models import Candidate
from app.services.resume_parser import KNOWN_SKILLS

AVAILABILITY_KEYWORDS = {
    "immediately available": "Immediately Available",
    "immediate": "Immediately Available",
    "immediately": "Immediately Available",
    "open to work": "Open to Work",
    "open to opportunities": "Open to Work",
    "active": "Open to Work",
    "serving notice": "Serving Notice Period",
    "notice period": "Serving Notice Period",
    "available soon": "Available Soon",
    "not looking": "Not Looking",
}

COMMON_CITIES = [
    "gurgaon", "gurugram", "delhi", "noida", "bangalore", "bengaluru", "hyderabad",
    "pune", "mumbai", "chennai", "kolkata", "ahmedabad", "jaipur", "chandigarh", "remote",
]

ROLE_SYNONYMS = {
    "java developer": ["java developer", "java", "spring boot"],
    "python developer": ["python developer", "python", "django", "fastapi"],
    "react developer": ["react developer", "react.js developer", "react", "react.js"],
    "node.js developer": ["node.js developer", "node developer", "node.js", "nodejs"],
    "full stack developer": ["full stack developer", "fullstack"],
    "ai/ml engineer": ["ai/ml", "ml engineer", "ai engineer", "machine learning"],
    "devops engineer": ["devops engineer", "devops", "kubernetes", "docker"],
    "data analyst": ["data analyst", "power bi", "tableau", "sql"],
}


def parse_natural_language_query(query: str) -> Dict:
    q = query.strip()
    q_lower = q.lower()

    extracted_skills: List[str] = []
    for skill in KNOWN_SKILLS:
        pattern = r"(?<![a-zA-Z0-9])" + re.escape(skill.lower()) + r"(?![a-zA-Z0-9])"
        if re.search(pattern, q_lower):
            extracted_skills.append(skill)

    # Experience range: "3-5 years", "3 to 5 years", "4 years"
    min_exp: Optional[float] = None
    max_exp: Optional[float] = None
    range_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)\s*(?:years?|yrs?)", q_lower)
    if range_match:
        min_exp = float(range_match.group(1))
        max_exp = float(range_match.group(2))
    else:
        single_exp = re.search(r"(?:at least|min|minimum|with)?\s*(\d+(?:\.\d+)?)\+?\s*(?:years?|yrs?)", q_lower)
        if single_exp:
            min_exp = float(single_exp.group(1))

    # Salary / CTC: "below 12 LPA", "less than 15 LPA", "under 10 LPA"
    max_ctc: Optional[float] = None
    ctc_match = re.search(r"(?:below|less than|under|max|upto|up to|<)\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(?:lpa|lakhs?)?", q_lower)
    if ctc_match:
        max_ctc = float(ctc_match.group(1))

    # Availability
    availability: Optional[str] = None
    for kw, status_val in AVAILABILITY_KEYWORDS.items():
        if kw in q_lower:
            availability = status_val
            break

    # Location
    location: Optional[str] = None
    for city in COMMON_CITIES:
        if re.search(r"\b" + re.escape(city) + r"\b", q_lower):
            location = city.title()
            break

    # Role detection
    role: Optional[str] = None
    for role_name, triggers in ROLE_SYNONYMS.items():
        if any(t in q_lower for t in triggers):
            role = role_name.title()
            break

    return {
        "raw_query": query,
        "role": role,
        "skills": extracted_skills,
        "min_experience": min_exp,
        "max_experience": max_exp,
        "availability": availability,
        "max_expected_ctc": max_ctc,
        "location": location,
    }


def score_candidate(
    candidate: Candidate,
    required_skills: List[str],
    target_role: Optional[str] = None,
    min_exp: Optional[float] = None,
    max_exp: Optional[float] = None,
    preferred_availability: Optional[str] = None,
    max_budget: Optional[float] = None,
    required_location: Optional[str] = None,
) -> float:
    """
    Weighted scoring per PRD Section 9.4:
    - Technical Skills: 40%
    - Relevant Experience: 25%
    - Job Role Match: 15%
    - Availability: 10%
    - Salary Compatibility: 10%
    """
    score = 0.0

    # 1. Technical Skills (40%)
    cand_skills = {cs.skill.skill_name.lower() for cs in candidate.skills if cs.skill}
    if required_skills:
        req_lower = [s.strip().lower() for s in required_skills if s.strip()]
        if req_lower:
            matched = sum(1 for s in req_lower if any(s in cs or cs in s for cs in cand_skills))
            score += 40.0 * (matched / len(req_lower))
    else:
        score += 40.0

    # 2. Relevant Experience (25%)
    exp = candidate.relevant_experience if candidate.relevant_experience is not None else (candidate.total_experience or 0.0)
    if min_exp is not None or max_exp is not None:
        lo = min_exp or 0.0
        hi = max_exp if max_exp is not None else 50.0
        if lo <= exp <= hi:
            score += 25.0
        elif exp < lo and lo > 0:
            score += max(0.0, 25.0 * (exp / lo))
        elif exp > hi:
            score += 15.0  # overqualified still partially matches
    else:
        score += 25.0

    # 3. Job Role Match (15%)
    if target_role:
        role_l = target_role.lower()
        cand_roles = f"{candidate.current_job_title or ''} {candidate.target_job_role or ''}".lower()
        if role_l in cand_roles or any(w in cand_roles for w in role_l.split() if len(w) > 2):
            score += 15.0
    else:
        score += 15.0

    # 4. Availability (10%)
    if preferred_availability:
        if candidate.availability_status.lower() == preferred_availability.lower():
            score += 10.0
        elif candidate.availability_status in ("Immediately Available", "Open to Work"):
            score += 7.0
    else:
        if candidate.availability_status in ("Immediately Available", "Open to Work"):
            score += 10.0
        elif candidate.availability_status in ("Serving Notice Period", "Available Soon"):
            score += 6.0

    # 5. Salary Compatibility (10%)
    if max_budget is not None and candidate.expected_ctc is not None:
        if candidate.expected_ctc <= max_budget:
            score += 10.0
        elif candidate.expected_ctc <= max_budget * 1.15:
            score += 5.0
    else:
        score += 10.0

    # Small location bonus tie-breaker (capped at 100)
    if required_location and candidate.location:
        if required_location.lower() in candidate.location.lower() or (
            candidate.preferred_location and required_location.lower() in candidate.preferred_location.lower()
        ):
            score = min(100.0, score + 3.0)

    return round(min(score, 100.0), 1)
