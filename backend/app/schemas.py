from datetime import date, datetime
from typing import List, Optional
from pydantic import BaseModel, EmailStr


# --- Auth & Users ---
class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict


class UserCreate(BaseModel):
    name: str
    email: EmailStr
    phone: Optional[str] = None
    password: str
    role: str = "recruiter"
    status: str = "active"


class UserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    role: Optional[str] = None
    status: Optional[str] = None


class PasswordResetRequest(BaseModel):
    new_password: str


class RolePermissionUpdate(BaseModel):
    can_view_salary: bool
    can_download_resume: bool
    can_modify_candidates: bool
    can_delete_candidates: bool
    can_export_data: bool


# --- Categories & Skills ---
class CategoryCreate(BaseModel):
    category_name: str
    description: Optional[str] = None


class SkillCreate(BaseModel):
    skill_name: str
    category_id: Optional[int] = None


class SkillUpdate(BaseModel):
    skill_name: Optional[str] = None
    category_id: Optional[int] = None


class SkillMergeRequest(BaseModel):
    source_skill_id: int
    target_skill_id: int


class JobRoleCreate(BaseModel):
    role_name: str
    category_id: Optional[int] = None
    skill_ids: List[int] = []


# --- Candidates ---
class CandidateSkillIn(BaseModel):
    skill_name: str
    skill_type: str = "primary"
    experience_years: Optional[float] = None


class CandidateCreate(BaseModel):
    full_name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    alternate_phone: Optional[str] = None
    location: Optional[str] = None
    preferred_location: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None

    current_company: Optional[str] = None
    current_job_title: Optional[str] = None
    target_job_role: Optional[str] = None
    total_experience: Optional[float] = 0.0
    relevant_experience: Optional[float] = 0.0
    employment_type: Optional[str] = "Full-time"
    highest_qualification: Optional[str] = None
    graduation_year: Optional[int] = None
    certifications: Optional[str] = None
    previous_employment: Optional[str] = None

    current_ctc: Optional[float] = None
    expected_ctc: Optional[float] = None
    current_in_hand: Optional[float] = None
    expected_in_hand: Optional[float] = None
    currency: str = "INR"

    currently_looking: bool = True
    availability_status: str = "Unverified"
    notice_period: Optional[str] = None
    last_working_date: Optional[date] = None
    available_from: Optional[date] = None
    preferred_employment_type: Optional[str] = None
    open_to_relocation: bool = False
    open_to_remote: bool = True
    availability_remarks: Optional[str] = None
    last_contacted_date: Optional[date] = None
    next_follow_up_date: Optional[date] = None

    resume_file_path: Optional[str] = None
    resume_original_name: Optional[str] = None
    resume_extracted_text: Optional[str] = None

    profile_status: str = "complete"
    source: Optional[str] = None
    verification_status: Optional[str] = "Unverified"
    consent_recorded: bool = True
    internal_remarks: Optional[str] = None
    recruiter_assigned: Optional[int] = None

    skills: List[CandidateSkillIn] = []


class CandidateUpdate(CandidateCreate):
    full_name: Optional[str] = None
    skills: Optional[List[CandidateSkillIn]] = None


class AvailabilityUpdate(BaseModel):
    availability_status: str
    notice_period: Optional[str] = None
    available_from: Optional[date] = None
    last_working_date: Optional[date] = None
    last_contacted_date: Optional[date] = None
    next_follow_up_date: Optional[date] = None
    confirm_availability: bool = True
    availability_remarks: Optional[str] = None


class NoteCreate(BaseModel):
    note: str


class DuplicateCheckRequest(BaseModel):
    email: Optional[str] = None
    phone: Optional[str] = None
    full_name: Optional[str] = None
    linkedin_url: Optional[str] = None
    exclude_candidate_id: Optional[int] = None


class MergeCandidatesRequest(BaseModel):
    primary_candidate_id: int
    duplicate_candidate_id: int


# --- Requirements & Shortlists ---
class RequirementCreate(BaseModel):
    client_name: str
    job_title: str
    required_skills: str
    min_experience: Optional[float] = 0.0
    max_experience: Optional[float] = None
    location: Optional[str] = None
    employment_type: Optional[str] = "Full-time"
    budget: Optional[float] = None
    required_resources: int = 1
    preferred_availability: Optional[str] = None
    description: Optional[str] = None
    status: str = "Active"


class RequirementUpdate(BaseModel):
    client_name: Optional[str] = None
    job_title: Optional[str] = None
    required_skills: Optional[str] = None
    min_experience: Optional[float] = None
    max_experience: Optional[float] = None
    location: Optional[str] = None
    employment_type: Optional[str] = None
    budget: Optional[float] = None
    required_resources: Optional[int] = None
    preferred_availability: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None


class ShortlistBatchRequest(BaseModel):
    candidate_ids: List[int]
    notes: Optional[str] = None
