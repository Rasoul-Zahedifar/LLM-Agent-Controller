# backend/main.py

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import feedback, course_search, chatbot, controller, login, grade, notifications, admin, admin_education, journey, forum, content, teacher_courses, courses, education_public
from fastapi.staticfiles import StaticFiles
import os
import sys
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

backend_dir = Path(__file__).resolve()
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

app = FastAPI()

path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")
os.makedirs(path, exist_ok=True)
app.mount("/static", StaticFiles(directory=path, html=True), name="static")

# Create ratings.json file if it doesn't exist
ratings_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ratings.json")
with open(ratings_path, 'w') as f:
        f.write("[]")


@app.on_event("startup")
def _ensure_education_store():
    """Populate ChromaDB education store if empty (runs in background)."""
    def _run():
        try:
            from db.education_store import get_client, get_collection
            from db.education_loader import rebuild_store
            client = get_client()
            col = get_collection(client)
            if col.count() == 0:
                n = rebuild_store(include_sqlite=True)
                print(f"[startup] Populated education store: {n} documents")
        except Exception as e:
            print(f"[startup] Education store init skipped: {e}")

    import threading
    threading.Thread(target=_run, daemon=True).start()


@app.on_event("startup")
def _seed_education_sqlite():
    """Import quiz / practice / daily JSON into SQLite when tables are empty."""
    try:
        from common.utils.database import SessionLocal
        from common import education_content
        import models.models as _models

        db = SessionLocal()
        try:
            if not db.query(_models.EducationQuizProblem).first():
                education_content.seed_from_json_files(db)
                print("[startup] Seeded education content tables from JSON")
        finally:
            db.close()
    except Exception as e:
        print(f"[startup] Education DB seed skipped: {e}")

# Configure CORS from environment variable
cors_origins_str = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://172.20.10.3:5173")
cors_origins = [origin.strip() for origin in cors_origins_str.split(",")]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(feedback.router, prefix="/api", tags=["feedback"])
app.include_router(course_search.router, prefix="/api", tags=["course_search"])
app.include_router(chatbot.router, prefix="/api", tags=["chat"])
app.include_router(login.router, prefix="/api", tags=["login"])
app.include_router(admin.router, prefix="/api/admin", tags=["admin"])
app.include_router(admin_education.router, prefix="/api/admin", tags=["admin"])
app.include_router(journey.router, prefix="/api/journey", tags=["journey"])
app.include_router(controller.router, prefix="/api/controller", tags=["chat"])
app.include_router(grade.router, prefix="/api", tags=["grade"])
app.include_router(notifications.router, prefix="/api", tags=["notifications"])
app.include_router(forum.router, prefix="/api", tags=["forum"])
app.include_router(content.router, prefix="/api", tags=["content"])
app.include_router(teacher_courses.router, prefix="/api", tags=["teacher_courses"])
app.include_router(courses.router, prefix="/api", tags=["courses"])
app.include_router(education_public.router, prefix="/api/education", tags=["education"])
