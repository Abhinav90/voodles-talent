from datetime import datetime, timedelta, date
from sqlalchemy.orm import Session
from app.auth import hash_password
from app.models import (
    ActivityLog,
    Candidate,
    CandidateHistory,
    CandidateNote,
    CandidateSkill,
    Category,
    JobRole,
    JobRoleSkill,
    Requirement,
    RolePermission,
    Shortlist,
    Skill,
    User,
)


def seed_database(db: Session):
    # 1. Users
    if db.query(User).count() == 0:
        users = [
            User(
                name="System Admin",
                email="admin@voodles.com",
                phone="+91-9810000001",
                password_hash=hash_password("Admin@123"),
                role="admin",
                status="active",
            ),
            User(
                name="Priya Sharma",
                email="recruiter@voodles.com",
                phone="+91-9810000002",
                password_hash=hash_password("Recruiter@123"),
                role="recruiter",
                status="active",
            ),
            User(
                name="Rahul Verma",
                email="bd@voodles.com",
                phone="+91-9810000003",
                password_hash=hash_password("Manager@123"),
                role="resource_manager",
                status="active",
            ),
        ]
        db.add_all(users)
        db.flush()

    # 2. Role Permissions
    if db.query(RolePermission).count() == 0:
        db.add_all(
            [
                RolePermission(
                    role="admin",
                    can_view_salary=True,
                    can_download_resume=True,
                    can_modify_candidates=True,
                    can_delete_candidates=True,
                    can_export_data=True,
                ),
                RolePermission(
                    role="recruiter",
                    can_view_salary=True,
                    can_download_resume=True,
                    can_modify_candidates=True,
                    can_delete_candidates=False,
                    can_export_data=True,
                ),
                RolePermission(
                    role="resource_manager",
                    can_view_salary=True,
                    can_download_resume=True,
                    can_modify_candidates=False,
                    can_delete_candidates=False,
                    can_export_data=True,
                ),
            ]
        )
        db.flush()

    # 3. Categories
    if db.query(Category).count() == 0:
        cat_data = [
            ("Software Development", "Backend, Frontend, and Full Stack engineering roles"),
            ("Data Science & Analytics", "Data analysis, BI, and data engineering"),
            ("Artificial Intelligence & Machine Learning", "AI, ML, NLP, Computer Vision, and GenAI"),
            ("Cloud & DevOps", "AWS, Azure, GCP, Kubernetes, CI/CD, and SRE"),
            ("Quality Assurance & Testing", "Manual and automated QA engineering"),
            ("UI/UX & Design", "Product design, UX research, and UI prototyping"),
            ("Project Management", "Agile delivery, Scrum Master, and Technical PM"),
            ("Business Analysis", "Requirements analysis and functional consulting"),
            ("Cybersecurity", "AppSec, InfoSec, and cloud security"),
            ("IT Support & Infrastructure", "System administration and network operations"),
        ]
        cat_map = {}
        for cname, desc in cat_data:
            c = Category(category_name=cname, description=desc)
            db.add(c)
            db.flush()
            cat_map[cname] = c

        # 4. Skills
        skill_defs = [
            ("Java", "Software Development"), ("Spring Boot", "Software Development"),
            ("Hibernate", "Software Development"), ("Microservices", "Software Development"),
            ("REST APIs", "Software Development"), ("Python", "Software Development"),
            ("Django", "Software Development"), ("FastAPI", "Software Development"),
            ("React.js", "Software Development"), ("Node.js", "Software Development"),
            ("Angular", "Software Development"), ("TypeScript", "Software Development"),
            (".NET", "Software Development"), ("PHP", "Software Development"),
            ("MySQL", "Software Development"), ("PostgreSQL", "Software Development"),
            ("MongoDB", "Software Development"), ("Redis", "Software Development"),
            ("AWS", "Cloud & DevOps"), ("Azure", "Cloud & DevOps"),
            ("Docker", "Cloud & DevOps"), ("Kubernetes", "Cloud & DevOps"),
            ("Terraform", "Cloud & DevOps"), ("Jenkins", "Cloud & DevOps"),
            ("Machine Learning", "Artificial Intelligence & Machine Learning"),
            ("Deep Learning", "Artificial Intelligence & Machine Learning"),
            ("PyTorch", "Artificial Intelligence & Machine Learning"),
            ("LangChain", "Artificial Intelligence & Machine Learning"),
            ("Generative AI", "Artificial Intelligence & Machine Learning"),
            ("SQL", "Data Science & Analytics"), ("Power BI", "Data Science & Analytics"),
            ("Tableau", "Data Science & Analytics"), ("Pandas", "Data Science & Analytics"),
            ("Selenium", "Quality Assurance & Testing"), ("Cypress", "Quality Assurance & Testing"),
            ("Figma", "UI/UX & Design"),
        ]
        skill_map = {}
        for sname, cname in skill_defs:
            sk = Skill(skill_name=sname, category_id=cat_map[cname].category_id)
            db.add(sk)
            db.flush()
            skill_map[sname] = sk

        # 5. Job Roles
        roles_def = [
            ("Java Developer", "Software Development", ["Java", "Spring Boot", "Hibernate", "Microservices", "REST APIs", "MySQL"]),
            ("Python Developer", "Software Development", ["Python", "Django", "FastAPI", "PostgreSQL", "AWS"]),
            ("React.js Developer", "Software Development", ["React.js", "TypeScript", "REST APIs"]),
            ("Node.js Developer", "Software Development", ["Node.js", "TypeScript", "MongoDB", "REST APIs"]),
            ("Full Stack Developer", "Software Development", ["React.js", "Node.js", "PostgreSQL", "Docker"]),
            ("AI/ML Engineer", "Artificial Intelligence & Machine Learning", ["Python", "Machine Learning", "Deep Learning", "PyTorch", "LangChain"]),
            ("Data Analyst", "Data Science & Analytics", ["SQL", "Power BI", "Tableau", "Python", "Pandas"]),
            ("DevOps Engineer", "Cloud & DevOps", ["AWS", "Docker", "Kubernetes", "Terraform", "Jenkins"]),
            ("QA Automation Engineer", "Quality Assurance & Testing", ["Selenium", "Cypress", "Java"]),
            ("UI/UX Designer", "UI/UX & Design", ["Figma"]),
        ]
        for rname, cname, rskills in roles_def:
            jr = JobRole(role_name=rname, category_id=cat_map[cname].category_id)
            db.add(jr)
            db.flush()
            for sn in rskills:
                if sn in skill_map:
                    db.add(JobRoleSkill(role_id=jr.role_id, skill_id=skill_map[sn].skill_id))
        db.flush()

    # 6. Candidates
    if db.query(Candidate).count() == 0:
        admin = db.query(User).filter(User.role == "admin").first()
        recruiter = db.query(User).filter(User.role == "recruiter").first()
        skill_lookup = {s.skill_name: s for s in db.query(Skill).all()}
        now = datetime.utcnow()

        sample_candidates = [
            {
                "code": "CAND-0001", "name": "Aarav Mehta", "email": "aarav.mehta@example.com", "phone": "+91-9876501001",
                "loc": "Gurgaon", "pref": "Gurgaon, Noida, Delhi", "comp": "Infosys", "title": "Java Developer", "target": "Senior Java Developer",
                "exp": 4.5, "rel_exp": 4.5, "ctc": 9.5, "ectc": 11.5, "inhand": 68000, "einhand": 85000,
                "avail": "Immediately Available", "notice": "Immediate", "looking": True, "emp": "Full-time",
                "qual": "B.Tech Computer Science", "grad": 2020, "source": "LinkedIn",
                "primary": ["Java", "Spring Boot", "Microservices"], "secondary": ["MySQL", "Docker", "REST APIs"],
                "confirmed_days_ago": 2,
            },
            {
                "code": "CAND-0002", "name": "Sneha Kulkarni", "email": "sneha.kulkarni@example.com", "phone": "+91-9876501002",
                "loc": "Bangalore", "pref": "Bangalore, Remote", "comp": "TCS", "title": "Python Developer", "target": "Backend Python Engineer",
                "exp": 5.0, "rel_exp": 4.5, "ctc": 12.0, "ectc": 15.0, "inhand": 85000, "einhand": 105000,
                "avail": "Open to Work", "notice": "30 Days", "looking": True, "emp": "Full-time",
                "qual": "B.E. Information Technology", "grad": 2019, "source": "Naukri",
                "primary": ["Python", "Django", "FastAPI"], "secondary": ["AWS", "PostgreSQL", "Docker"],
                "confirmed_days_ago": 5,
            },
            {
                "code": "CAND-0003", "name": "Rohan Kapoor", "email": "rohan.kapoor@example.com", "phone": "+91-9876501003",
                "loc": "Noida", "pref": "Noida, Gurgaon, Delhi", "comp": "HCLTech", "title": "Java Developer", "target": "Java Backend Developer",
                "exp": 3.5, "rel_exp": 3.5, "ctc": 7.8, "ectc": 10.5, "inhand": 56000, "einhand": 75000,
                "avail": "Immediately Available", "notice": "Immediate", "looking": True, "emp": "Full-time",
                "qual": "MCA", "grad": 2021, "source": "Referral",
                "primary": ["Java", "Spring Boot", "Hibernate"], "secondary": ["MySQL", "REST APIs", "AWS"],
                "confirmed_days_ago": 1,
            },
            {
                "code": "CAND-0004", "name": "Ananya Iyer", "email": "ananya.iyer@example.com", "phone": "+91-9876501004",
                "loc": "Hyderabad", "pref": "Hyderabad, Bangalore", "comp": "Deloitte", "title": "React.js Developer", "target": "Senior Frontend Engineer",
                "exp": 4.0, "rel_exp": 4.0, "ctc": 11.0, "ectc": 14.0, "inhand": 78000, "einhand": 98000,
                "avail": "Serving Notice Period", "notice": "20 Days", "looking": True, "emp": "Full-time",
                "qual": "B.Tech ECE", "grad": 2020, "source": "LinkedIn",
                "primary": ["React.js", "TypeScript"], "secondary": ["Node.js", "REST APIs", "AWS"],
                "confirmed_days_ago": 7,
            },
            {
                "code": "CAND-0005", "name": "Vikram Singh", "email": "vikram.singh@example.com", "phone": "+91-9876501005",
                "loc": "Gurgaon", "pref": "Gurgaon, Bangalore", "comp": "Accenture", "title": "DevOps Engineer", "target": "Lead DevOps Engineer",
                "exp": 6.5, "rel_exp": 6.0, "ctc": 18.0, "ectc": 22.0, "inhand": 122000, "einhand": 148000,
                "avail": "Open to Work", "notice": "60 Days", "looking": True, "emp": "Full-time",
                "qual": "B.Tech CSE", "grad": 2018, "source": "LinkedIn",
                "primary": ["AWS", "Kubernetes", "Docker"], "secondary": ["Terraform", "Jenkins", "Python"],
                "confirmed_days_ago": 10,
            },
            {
                "code": "CAND-0006", "name": "Neha Gupta", "email": "neha.gupta@example.com", "phone": "+91-9876501006",
                "loc": "Delhi", "pref": "Delhi, Gurgaon, Noida", "comp": "Wipro", "title": "Data Analyst", "target": "Senior Data Analyst",
                "exp": 3.0, "rel_exp": 3.0, "ctc": 7.0, "ectc": 9.5, "inhand": 52000, "einhand": 69000,
                "avail": "Immediately Available", "notice": "Immediate", "looking": True, "emp": "Full-time",
                "qual": "B.Sc Statistics", "grad": 2021, "source": "Naukri",
                "primary": ["SQL", "Power BI", "Tableau"], "secondary": ["Python", "Pandas"],
                "confirmed_days_ago": 3,
            },
            {
                "code": "CAND-0007", "name": "Siddharth Nair", "email": "siddharth.nair@example.com", "phone": "+91-9876501007",
                "loc": "Pune", "pref": "Pune, Mumbai, Remote", "comp": "Persistent Systems", "title": "AI/ML Engineer", "target": "Generative AI Engineer",
                "exp": 4.0, "rel_exp": 3.5, "ctc": 15.0, "ectc": 19.0, "inhand": 102000, "einhand": 130000,
                "avail": "Available Soon", "notice": "45 Days", "looking": True, "emp": "Full-time",
                "qual": "M.Tech AI", "grad": 2020, "source": "Direct",
                "primary": ["Python", "Machine Learning", "Generative AI", "LangChain"], "secondary": ["PyTorch", "FastAPI", "AWS"],
                "confirmed_days_ago": 4,
            },
            {
                "code": "CAND-0008", "name": "Pooja Deshmukh", "email": "pooja.deshmukh@example.com", "phone": "+91-9876501008",
                "loc": "Mumbai", "pref": "Mumbai, Pune", "comp": "Capgemini", "title": "Full Stack Developer", "target": "Full Stack Engineer",
                "exp": 5.5, "rel_exp": 5.0, "ctc": 14.0, "ectc": 17.5, "inhand": 96000, "einhand": 120000,
                "avail": "Not Looking", "notice": "90 Days", "looking": False, "emp": "Full-time",
                "qual": "B.E. Computer Engineering", "grad": 2019, "source": "LinkedIn",
                "primary": ["React.js", "Node.js", "PostgreSQL"], "secondary": ["Docker", "TypeScript", "AWS"],
                "confirmed_days_ago": 45,
            },
            {
                "code": "CAND-0009", "name": "Karan Malhotra", "email": "karan.malhotra@example.com", "phone": "+91-9876501009",
                "loc": "Gurgaon", "pref": "Gurgaon, Remote", "comp": "Paytm", "title": "Node.js Developer", "target": "Senior Node.js Developer",
                "exp": 6.0, "rel_exp": 5.5, "ctc": 19.0, "ectc": 24.0, "inhand": 128000, "einhand": 160000,
                "avail": "Open to Work", "notice": "30 Days", "looking": True, "emp": "Contract",
                "qual": "B.Tech IT", "grad": 2018, "source": "Referral",
                "primary": ["Node.js", "TypeScript", "MongoDB"], "secondary": ["Redis", "AWS", "Docker"],
                "confirmed_days_ago": 6,
            },
            {
                "code": "CAND-0010", "name": "Meera Krishnan", "email": "meera.krishnan@example.com", "phone": "+91-9876501010",
                "loc": "Chennai", "pref": "Chennai, Bangalore", "comp": "Cognizant", "title": "QA Automation Engineer", "target": "SDET",
                "exp": 4.2, "rel_exp": 4.0, "ctc": 8.5, "ectc": 11.0, "inhand": 61000, "einhand": 79000,
                "avail": "Unverified", "notice": "30 Days", "looking": True, "emp": "Full-time",
                "qual": "B.E. CSE", "grad": 2020, "source": "Naukri",
                "primary": ["Selenium", "Java", "Cypress"], "secondary": ["REST APIs", "Jenkins"],
                "confirmed_days_ago": None,
            },
        ]

        created_cands = []
        for idx, item in enumerate(sample_candidates):
            confirmed_at = now - timedelta(days=item["confirmed_days_ago"]) if item["confirmed_days_ago"] is not None else None
            c = Candidate(
                candidate_code=item["code"],
                full_name=item["name"],
                email=item["email"],
                phone=item["phone"],
                location=item["loc"],
                preferred_location=item["pref"],
                current_company=item["comp"],
                current_job_title=item["title"],
                target_job_role=item["target"],
                total_experience=item["exp"],
                relevant_experience=item["rel_exp"],
                employment_type=item["emp"],
                highest_qualification=item["qual"],
                graduation_year=item["grad"],
                current_ctc=item["ctc"],
                expected_ctc=item["ectc"],
                current_in_hand=item["inhand"],
                expected_in_hand=item["einhand"],
                currency="INR",
                currently_looking=item["looking"],
                availability_status=item["avail"],
                notice_period=item["notice"],
                available_from=date.today() + timedelta(days=7 if item["avail"] == "Immediately Available" else 30),
                open_to_relocation=True,
                open_to_remote=True,
                last_contacted_date=date.today() - timedelta(days=idx + 1),
                last_availability_confirmed_at=confirmed_at,
                next_follow_up_date=date.today() + timedelta(days=14),
                profile_status="incomplete" if item["avail"] == "Unverified" else "complete",
                source=item["source"],
                verification_status="Verified" if confirmed_at else "Unverified",
                consent_recorded=True,
                added_by=admin.user_id if admin else None,
                recruiter_assigned=recruiter.user_id if recruiter else None,
                last_modified_by=admin.user_id if admin else None,
                created_at=now - timedelta(days=idx * 2),
                updated_at=now - timedelta(days=idx),
            )
            db.add(c)
            db.flush()
            created_cands.append(c)

            for sname in item["primary"]:
                if sname in skill_lookup:
                    db.add(CandidateSkill(candidate_id=c.candidate_id, skill_id=skill_lookup[sname].skill_id, skill_type="primary"))
            for sname in item["secondary"]:
                if sname in skill_lookup:
                    db.add(CandidateSkill(candidate_id=c.candidate_id, skill_id=skill_lookup[sname].skill_id, skill_type="secondary"))

        # Add sample note & history
        if created_cands:
            db.add(
                CandidateNote(
                    candidate_id=created_cands[0].candidate_id,
                    user_id=recruiter.user_id if recruiter else None,
                    note="Spoke with candidate; confirmed immediate availability for Gurgaon/Noida Java roles.",
                )
            )
            db.add(
                CandidateHistory(
                    candidate_id=created_cands[0].candidate_id,
                    user_id=recruiter.user_id if recruiter else None,
                    change_type="Availability Updated",
                    old_value="Open to Work",
                    new_value="Immediately Available",
                )
            )

        # 7. Sample Requirements & Shortlist
        req1 = Requirement(
            requirement_code="REQ-0001",
            client_name="FinEdge Solutions",
            job_title="Java Developer",
            required_skills="Java, Spring Boot, Microservices",
            min_experience=3.0,
            max_experience=6.0,
            location="Gurgaon",
            employment_type="Full-time",
            budget=12.0,
            required_resources=2,
            preferred_availability="Immediately Available",
            description="Looking for Java & Spring Boot backend developers for NCR fintech engagement.",
            status="Active",
            created_by=admin.user_id if admin else None,
        )
        req2 = Requirement(
            requirement_code="REQ-0002",
            client_name="CloudScale Corp",
            job_title="DevOps Engineer",
            required_skills="AWS, Kubernetes, Docker, Terraform",
            min_experience=4.0,
            max_experience=8.0,
            location="Bangalore",
            employment_type="Full-time",
            budget=24.0,
            required_resources=1,
            preferred_availability="Open to Work",
            description="Senior Cloud & Kubernetes engineer for platform modernization.",
            status="Active",
            created_by=admin.user_id if admin else None,
        )
        db.add_all([req1, req2])
        db.flush()

        db.add(
            Shortlist(
                requirement_id=req1.requirement_id,
                candidate_id=created_cands[0].candidate_id,
                added_by=admin.user_id if admin else None,
                notes="Strong Java + Spring Boot fit within budget.",
            )
        )

        # 8. Sample Activity Logs
        db.add_all(
            [
                ActivityLog(
                    user_id=admin.user_id if admin else None,
                    candidate_id=created_cands[0].candidate_id,
                    action="Candidate Added",
                    description="Added candidate Aarav Mehta (CAND-0001) to repository.",
                ),
                ActivityLog(
                    user_id=recruiter.user_id if recruiter else None,
                    candidate_id=created_cands[0].candidate_id,
                    action="Availability Changed",
                    description="Updated availability of Aarav Mehta to Immediately Available.",
                ),
                ActivityLog(
                    user_id=admin.user_id if admin else None,
                    candidate_id=created_cands[2].candidate_id,
                    action="Candidate Added",
                    description="Added candidate Rohan Kapoor (CAND-0003) to repository.",
                ),
            ]
        )
        db.commit()
