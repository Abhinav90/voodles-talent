import re
from pathlib import Path
from typing import Dict, List
import fitz  # PyMuPDF
from docx import Document

KNOWN_SKILLS = [
    "Java", "Spring Boot", "Hibernate", "Microservices", "REST APIs", "Python", "Django", "FastAPI", "Flask",
    "JavaScript", "TypeScript", "React", "React.js", "Angular", "Vue.js", "Node.js", "Express.js", "Next.js",
    "C#", ".NET", "ASP.NET", "PHP", "Laravel", "Go", "Golang", "Rust", "Ruby", "Rails",
    "MySQL", "PostgreSQL", "MongoDB", "Redis", "Oracle", "SQL Server", "SQLite", "Elasticsearch",
    "AWS", "Azure", "GCP", "Google Cloud", "Docker", "Kubernetes", "Jenkins", "Terraform", "Ansible", "CI/CD", "Linux",
    "Machine Learning", "Deep Learning", "NLP", "Computer Vision", "TensorFlow", "PyTorch", "Scikit-learn", "LangChain",
    "Generative AI", "Pandas", "NumPy", "Power BI", "Tableau", "SQL", "Spark", "Hadoop", "Kafka",
    "Selenium", "Cypress", "Playwright", "JUnit", "PyTest", "Postman", "Jira", "Git", "GitHub",
    "Figma", "Adobe XD", "HTML", "CSS", "Tailwind CSS", "Bootstrap", "GraphQL",
]

KNOWN_ROLES = [
    "Java Developer", "Python Developer", "React Developer", "Node.js Developer", "Angular Developer",
    "Full Stack Developer", ".NET Developer", "PHP Developer", "Mobile App Developer", "Backend Developer",
    "Frontend Developer", "Software Engineer", "Senior Software Engineer", "Tech Lead",
    "AI Engineer", "ML Engineer", "Generative AI Engineer", "NLP Engineer", "Data Scientist",
    "Data Analyst", "Data Engineer", "Business Intelligence Developer", "Power BI Developer", "Tableau Developer",
    "DevOps Engineer", "AWS Engineer", "Azure Engineer", "Kubernetes Engineer", "Cloud Architect",
    "QA Engineer", "Automation Test Engineer", "UI/UX Designer", "Project Manager", "Business Analyst",
]


def extract_text_from_file(file_path: Path) -> str:
    ext = file_path.suffix.lower()
    if ext == ".pdf":
        doc = fitz.open(str(file_path))
        pages = [page.get_text("text") for page in doc]
        doc.close()
        return "\n".join(pages).strip()
    elif ext == ".docx":
        doc = Document(str(file_path))
        parts = [p.text for p in doc.paragraphs if p.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                if row_text:
                    parts.append(row_text)
        return "\n".join(parts).strip()
    else:
        raise ValueError(f"Unsupported file format: {ext}. Please upload PDF or DOCX.")


def parse_resume_text(text: str, filename: str = "") -> Dict:
    lines = [line.strip() for line in text.splitlines() if line.strip()]

    # Email
    email_match = re.search(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", text)
    email = email_match.group(0) if email_match else ""

    # Phone (supports +91, 10-digit, dashes/spaces)
    phone_match = re.search(r"(?:\+?\d{1,3}[\s-]?)?\(?\d{3,5}\)?[\s.-]?\d{3,5}[\s.-]?\d{4}", text)
    phone = phone_match.group(0).strip() if phone_match else ""

    # LinkedIn & GitHub
    linkedin_match = re.search(r"https?://(?:www\.)?linkedin\.com/in/[A-Za-z0-9_-]+/?", text, re.I)
    github_match = re.search(r"https?://(?:www\.)?github\.com/[A-Za-z0-9_-]+/?", text, re.I)

    # Full Name heuristic: first clean non-header line that isn't email/phone/resume title
    full_name = ""
    skip_words = {"resume", "curriculum vitae", "cv", "profile", "summary", "contact"}
    for line in lines[:6]:
        lower = line.lower()
        if any(w in lower for w in skip_words) or "@" in line or re.search(r"\d{5,}", line):
            continue
        if 2 <= len(line.split()) <= 4 and len(line) <= 50 and re.match(r"^[A-Za-z.\s]+$", line):
            full_name = line
            break
    if not full_name and filename:
        stem = Path(filename).stem.replace("_", " ").replace("-", " ")
        stem = re.sub(r"\b(resume|cv)\b", "", stem, flags=re.I).strip()
        if stem:
            full_name = stem.title()

    # Total Experience heuristic
    exp_match = re.search(r"(\d+(?:\.\d+)?)\+?\s*(?:years?|yrs?)\s*(?:of\s+)?(?:experience|exp)?", text, re.I)
    total_experience = float(exp_match.group(1)) if exp_match else 0.0

    # Skills matching
    found_skills: List[str] = []
    text_lower = text.lower()
    for skill in KNOWN_SKILLS:
        pattern = r"(?<![a-zA-Z0-9])" + re.escape(skill.lower()) + r"(?![a-zA-Z0-9])"
        if re.search(pattern, text_lower):
            found_skills.append(skill)

    # Job Title matching
    job_title = ""
    for role in KNOWN_ROLES:
        if role.lower() in text_lower:
            job_title = role
            break

    # Education heuristic
    edu_keywords = ["B.Tech", "B.E", "M.Tech", "MCA", "BCA", "B.Sc", "M.Sc", "MBA", "Bachelor", "Master", "Ph.D"]
    education = ""
    for line in lines:
        if any(re.search(r"\b" + re.escape(k) + r"\b", line, re.I) for k in edu_keywords):
            education = line[:140]
            break

    # Current company heuristic
    company = ""
    comp_match = re.search(r"(?:current company|employer|working at|organization)\s*[:\-]\s*([A-Za-z0-9&.,\s]+)", text, re.I)
    if comp_match:
        company = comp_match.group(1).strip().splitlines()[0][:100]

    # Certifications heuristic
    certifications = ""
    for idx, line in enumerate(lines):
        if "certification" in line.lower():
            cert_lines = lines[idx + 1 : idx + 4]
            certifications = "; ".join(cert_lines)[:300]
            break

    return {
        "full_name": full_name,
        "email": email,
        "phone": phone,
        "linkedin_url": linkedin_match.group(0) if linkedin_match else "",
        "github_url": github_match.group(0) if github_match else "",
        "current_job_title": job_title,
        "current_company": company,
        "total_experience": total_experience,
        "highest_qualification": education,
        "certifications": certifications,
        "skills": found_skills,
        "extracted_text": text[:15000],
    }
