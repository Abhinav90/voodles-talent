from datetime import datetime, date
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from app.database import Base


class User(Base):
    __tablename__ = "users"

    user_id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    email = Column(String(255), unique=True, nullable=False, index=True)
    phone = Column(String(50), nullable=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(50), nullable=False, default="recruiter")  # admin, recruiter, resource_manager
    status = Column(String(30), nullable=False, default="active")  # active, inactive
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class RolePermission(Base):
    __tablename__ = "role_permissions"

    id = Column(Integer, primary_key=True, index=True)
    role = Column(String(50), unique=True, nullable=False)
    can_view_salary = Column(Boolean, default=True, nullable=False)
    can_download_resume = Column(Boolean, default=True, nullable=False)
    can_modify_candidates = Column(Boolean, default=True, nullable=False)
    can_delete_candidates = Column(Boolean, default=False, nullable=False)
    can_export_data = Column(Boolean, default=True, nullable=False)


class Category(Base):
    __tablename__ = "categories"

    category_id = Column(Integer, primary_key=True, index=True)
    category_name = Column(String(150), unique=True, nullable=False)
    description = Column(Text, nullable=True)

    skills = relationship("Skill", back_populates="category")
    job_roles = relationship("JobRole", back_populates="category")


class JobRole(Base):
    __tablename__ = "job_roles"

    role_id = Column(Integer, primary_key=True, index=True)
    role_name = Column(String(150), unique=True, nullable=False)
    category_id = Column(Integer, ForeignKey("categories.category_id", ondelete="SET NULL"), nullable=True)

    category = relationship("Category", back_populates="job_roles")
    mapped_skills = relationship("JobRoleSkill", back_populates="job_role", cascade="all, delete-orphan")


class Skill(Base):
    __tablename__ = "skills"

    skill_id = Column(Integer, primary_key=True, index=True)
    skill_name = Column(String(120), unique=True, nullable=False, index=True)
    category_id = Column(Integer, ForeignKey("categories.category_id", ondelete="SET NULL"), nullable=True)

    category = relationship("Category", back_populates="skills")
    candidate_links = relationship("CandidateSkill", back_populates="skill", cascade="all, delete-orphan")


class JobRoleSkill(Base):
    __tablename__ = "job_role_skills"
    __table_args__ = (UniqueConstraint("role_id", "skill_id", name="uq_role_skill"),)

    id = Column(Integer, primary_key=True, index=True)
    role_id = Column(Integer, ForeignKey("job_roles.role_id", ondelete="CASCADE"), nullable=False)
    skill_id = Column(Integer, ForeignKey("skills.skill_id", ondelete="CASCADE"), nullable=False)

    job_role = relationship("JobRole", back_populates="mapped_skills")
    skill = relationship("Skill")


class Candidate(Base):
    __tablename__ = "candidates"

    candidate_id = Column(Integer, primary_key=True, index=True)
    candidate_code = Column(String(30), unique=True, nullable=False, index=True)
    full_name = Column(String(200), nullable=False, index=True)
    email = Column(String(255), nullable=True, index=True)
    phone = Column(String(50), nullable=True, index=True)
    alternate_phone = Column(String(50), nullable=True)
    location = Column(String(150), nullable=True, index=True)
    preferred_location = Column(String(255), nullable=True)
    linkedin_url = Column(String(500), nullable=True)
    github_url = Column(String(500), nullable=True)

    # Professional Info
    current_company = Column(String(200), nullable=True)
    current_job_title = Column(String(150), nullable=True, index=True)
    target_job_role = Column(String(150), nullable=True, index=True)
    total_experience = Column(Float, nullable=True, default=0.0, index=True)
    relevant_experience = Column(Float, nullable=True, default=0.0)
    employment_type = Column(String(50), nullable=True, default="Full-time")
    highest_qualification = Column(String(150), nullable=True)
    graduation_year = Column(Integer, nullable=True)
    certifications = Column(Text, nullable=True)
    previous_employment = Column(Text, nullable=True)

    # Compensation
    current_ctc = Column(Float, nullable=True)       # Annual amount (e.g. LPA or raw)
    expected_ctc = Column(Float, nullable=True)      # Annual amount
    current_in_hand = Column(Float, nullable=True)   # Monthly amount
    expected_in_hand = Column(Float, nullable=True)  # Monthly amount
    currency = Column(String(10), nullable=False, default="INR")

    # Availability
    currently_looking = Column(Boolean, default=True, nullable=False)
    availability_status = Column(String(50), nullable=False, default="Unverified", index=True)
    notice_period = Column(String(80), nullable=True)
    last_working_date = Column(Date, nullable=True)
    available_from = Column(Date, nullable=True)
    preferred_employment_type = Column(String(50), nullable=True)
    open_to_relocation = Column(Boolean, default=False, nullable=False)
    open_to_remote = Column(Boolean, default=True, nullable=False)
    availability_remarks = Column(Text, nullable=True)
    last_contacted_date = Column(Date, nullable=True)
    last_availability_confirmed_at = Column(DateTime, nullable=True)
    next_follow_up_date = Column(Date, nullable=True)

    # Resume & Documents
    resume_file_path = Column(String(500), nullable=True)
    resume_original_name = Column(String(255), nullable=True)
    resume_upload_date = Column(DateTime, nullable=True)
    resume_version = Column(Integer, default=1, nullable=False)
    resume_extracted_text = Column(Text, nullable=True)

    # Internal & Governance
    profile_status = Column(String(30), nullable=False, default="complete", index=True)  # complete, incomplete, archived
    source = Column(String(100), nullable=True)
    verification_status = Column(String(50), nullable=True, default="Unverified")
    consent_recorded = Column(Boolean, default=True, nullable=False)
    internal_remarks = Column(Text, nullable=True)
    recruiter_assigned = Column(Integer, ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    added_by = Column(Integer, ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    last_modified_by = Column(Integer, ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False, index=True)

    skills = relationship("CandidateSkill", back_populates="candidate", cascade="all, delete-orphan")
    notes = relationship("CandidateNote", back_populates="candidate", cascade="all, delete-orphan")
    history = relationship("CandidateHistory", back_populates="candidate", cascade="all, delete-orphan")
    shortlists = relationship("Shortlist", back_populates="candidate", cascade="all, delete-orphan")


class CandidateSkill(Base):
    __tablename__ = "candidate_skills"
    __table_args__ = (UniqueConstraint("candidate_id", "skill_id", "skill_type", name="uq_cand_skill_type"),)

    id = Column(Integer, primary_key=True, index=True)
    candidate_id = Column(Integer, ForeignKey("candidates.candidate_id", ondelete="CASCADE"), nullable=False, index=True)
    skill_id = Column(Integer, ForeignKey("skills.skill_id", ondelete="CASCADE"), nullable=False, index=True)
    skill_type = Column(String(30), nullable=False, default="primary")  # primary, secondary
    experience_years = Column(Float, nullable=True)

    candidate = relationship("Candidate", back_populates="skills")
    skill = relationship("Skill", back_populates="candidate_links")


class CandidateNote(Base):
    __tablename__ = "candidate_notes"

    note_id = Column(Integer, primary_key=True, index=True)
    candidate_id = Column(Integer, ForeignKey("candidates.candidate_id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    note = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    candidate = relationship("Candidate", back_populates="notes")
    author = relationship("User")


class CandidateHistory(Base):
    __tablename__ = "candidate_history"

    history_id = Column(Integer, primary_key=True, index=True)
    candidate_id = Column(Integer, ForeignKey("candidates.candidate_id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    change_type = Column(String(80), nullable=False)
    old_value = Column(Text, nullable=True)
    new_value = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    candidate = relationship("Candidate", back_populates="history")
    user = relationship("User")


class Requirement(Base):
    __tablename__ = "requirements"

    requirement_id = Column(Integer, primary_key=True, index=True)
    requirement_code = Column(String(30), unique=True, nullable=False, index=True)
    client_name = Column(String(200), nullable=False)
    job_title = Column(String(150), nullable=False)
    required_skills = Column(Text, nullable=False)  # Comma-separated or JSON list of skill names
    min_experience = Column(Float, nullable=True, default=0.0)
    max_experience = Column(Float, nullable=True)
    location = Column(String(150), nullable=True)
    employment_type = Column(String(50), nullable=True, default="Full-time")
    budget = Column(Float, nullable=True)  # Max CTC
    required_resources = Column(Integer, default=1, nullable=False)
    preferred_availability = Column(String(80), nullable=True)
    description = Column(Text, nullable=True)
    status = Column(String(30), nullable=False, default="Active")  # Draft, Active, On Hold, Closed
    created_by = Column(Integer, ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    shortlists = relationship("Shortlist", back_populates="requirement", cascade="all, delete-orphan")


class Shortlist(Base):
    __tablename__ = "shortlists"
    __table_args__ = (UniqueConstraint("requirement_id", "candidate_id", name="uq_req_candidate"),)

    shortlist_id = Column(Integer, primary_key=True, index=True)
    requirement_id = Column(Integer, ForeignKey("requirements.requirement_id", ondelete="CASCADE"), nullable=False, index=True)
    candidate_id = Column(Integer, ForeignKey("candidates.candidate_id", ondelete="CASCADE"), nullable=False, index=True)
    added_by = Column(Integer, ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    requirement = relationship("Requirement", back_populates="shortlists")
    candidate = relationship("Candidate", back_populates="shortlists")


class ActivityLog(Base):
    __tablename__ = "activity_logs"

    activity_id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    candidate_id = Column(Integer, ForeignKey("candidates.candidate_id", ondelete="SET NULL"), nullable=True)
    action = Column(String(100), nullable=False, index=True)
    description = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)

    user = relationship("User")
