# TalentVault — Talent Repository & Resource Augmentation Management System (Phase 1)

Internal web-based platform for managing candidate resumes, availability, compensation (annual CTC & monthly in-hand), natural-language candidate search, client requirement matching, shortlisting, and role-based access control.

## Tech Stack
- **Frontend**: React.js (Vite) + Tailwind CSS + Recharts + Lucide Icons
- **Backend**: Python 3.13 + FastAPI + SQLAlchemy + PyMuPDF (`pymupdf`) + `python-docx` + `openpyxl`
- **Database**: PostgreSQL (Supabase / local PostgreSQL)

## Quick Start

### 1. Backend
```powershell
cd backend
# Ensure .env has your valid DATABASE_URL
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```
On startup, FastAPI automatically creates all tables and seeds initial categories, skills, job roles, users, sample candidates, and requirements.

### 2. Frontend
```powershell
cd frontend
npm run dev
```
Open `http://localhost:5173` in your browser.

## Demo Accounts
- **Admin**: `admin@voodles.com` / `Admin@123`
- **Recruiter / HR**: `recruiter@voodles.com` / `Recruiter@123`
- **Resource Manager / BD**: `bd@voodles.com` / `Manager@123`
