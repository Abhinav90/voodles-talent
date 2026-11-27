from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.routers import auth_users, candidates, dashboard, search_matching, taxonomy_io
from app.seed import seed_database

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="Talent Repository & Resource Augmentation Management System",
    version="1.0.0",
    description="Phase 1 – Core Talent Repository & Management Dashboard",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_users.router)
app.include_router(dashboard.router)
app.include_router(candidates.router)
app.include_router(search_matching.router)
app.include_router(taxonomy_io.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "talent-repository-api"}
