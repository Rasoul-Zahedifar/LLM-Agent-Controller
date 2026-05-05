# backend/routers/admin_education.py
"""Admin CRUD for education content (quiz, practice, daily MCQ, AI pool)."""
import uuid
from pathlib import Path
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

import models.models as models
from common import education_content
from common.utils.database import get_db
from routers.login import get_current_admin

router = APIRouter(prefix="/education", tags=["admin-education"])

_STATIC_ROOT = Path(__file__).resolve().parent.parent / "static"
_EDU_IMAGES_DIR = _STATIC_ROOT / "education_images"
_MAX_EDU_IMAGE_BYTES = 4 * 1024 * 1024
_EDU_IMAGE_MIME_EXT = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/gif": ".gif",
    "image/webp": ".webp",
}


def _slug_ok(slug: str) -> bool:
    return bool(slug) and slug in set(education_content.valid_lesson_slugs())


@router.get("/quiz/{lesson_slug}")
def admin_list_quiz(
    lesson_slug: str,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_admin),
):
    if not _slug_ok(lesson_slug):
        raise HTTPException(status_code=400, detail="Invalid lesson slug")
    return {"items": education_content.admin_list_quiz_problems(db, lesson_slug)}


@router.post("/quiz/{lesson_slug}")
def admin_add_quiz(
    lesson_slug: str,
    body: Dict[str, Any],
    db: Session = Depends(get_db),
    _: str = Depends(get_current_admin),
):
    if not _slug_ok(lesson_slug):
        raise HTTPException(status_code=400, detail="Invalid lesson slug")
    try:
        education_content.admin_create_quiz_problem(db, lesson_slug, body)
        return {"success": True}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))


@router.put("/quiz/{lesson_slug}/{display_id}")
def admin_put_quiz(
    lesson_slug: str,
    display_id: int,
    body: Dict[str, Any],
    db: Session = Depends(get_db),
    _: str = Depends(get_current_admin),
):
    if not _slug_ok(lesson_slug):
        raise HTTPException(status_code=400, detail="Invalid lesson slug")
    try:
        education_content.admin_update_quiz_problem(db, lesson_slug, display_id, body)
        return {"success": True}
    except LookupError:
        raise HTTPException(status_code=404, detail="Not found")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/quiz/{lesson_slug}/{display_id}")
def admin_del_quiz(
    lesson_slug: str,
    display_id: int,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_admin),
):
    try:
        education_content.admin_delete_quiz_problem(db, lesson_slug, display_id)
        return {"success": True}
    except LookupError:
        raise HTTPException(status_code=404, detail="Not found")


@router.get("/practice/{lesson_slug}")
def admin_list_practice(
    lesson_slug: str,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_admin),
):
    if not _slug_ok(lesson_slug):
        raise HTTPException(status_code=400, detail="Invalid lesson slug")
    return {"items": education_content.admin_list_practice(db, lesson_slug)}


@router.post("/practice/{lesson_slug}")
def admin_add_practice(
    lesson_slug: str,
    body: Dict[str, Any],
    db: Session = Depends(get_db),
    _: str = Depends(get_current_admin),
):
    if not _slug_ok(lesson_slug):
        raise HTTPException(status_code=400, detail="Invalid lesson slug")
    try:
        education_content.admin_create_practice(db, lesson_slug, body)
        return {"success": True}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.put("/practice/{lesson_slug}/{display_id}")
def admin_put_practice(
    lesson_slug: str,
    display_id: int,
    body: Dict[str, Any],
    db: Session = Depends(get_db),
    _: str = Depends(get_current_admin),
):
    try:
        education_content.admin_update_practice(db, lesson_slug, display_id, body)
        return {"success": True}
    except LookupError:
        raise HTTPException(status_code=404, detail="Not found")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/practice/{lesson_slug}/{display_id}")
def admin_del_practice(
    lesson_slug: str,
    display_id: int,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_admin),
):
    try:
        education_content.admin_delete_practice(db, lesson_slug, display_id)
        return {"success": True}
    except LookupError:
        raise HTTPException(status_code=404, detail="Not found")


@router.get("/daily")
def admin_list_daily(
    lesson_slug: Optional[str] = None,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_admin),
):
    if lesson_slug and not _slug_ok(lesson_slug):
        raise HTTPException(status_code=400, detail="Invalid lesson slug")
    return {"questions": education_content.admin_list_daily(db, lesson_slug)}


@router.post("/daily")
def admin_add_daily(
    body: Dict[str, Any],
    db: Session = Depends(get_db),
    _: str = Depends(get_current_admin),
):
    slug = str(body.get("lesson_slug") or body.get("category") or "").strip()
    if not _slug_ok(slug):
        raise HTTPException(status_code=400, detail="Invalid lesson slug")
    try:
        row = education_content.admin_create_daily(db, body)
        return {"success": True, "id": row.id}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.put("/daily/{question_id}")
def admin_put_daily(
    question_id: int,
    body: Dict[str, Any],
    db: Session = Depends(get_db),
    _: str = Depends(get_current_admin),
):
    if (body.get("lesson_slug") or body.get("category")) and not _slug_ok(
        str(body.get("lesson_slug") or body.get("category") or "").strip()
    ):
        raise HTTPException(status_code=400, detail="Invalid lesson slug")
    try:
        education_content.admin_update_daily(db, question_id, body)
        return {"success": True}
    except LookupError:
        raise HTTPException(status_code=404, detail="Not found")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/daily/{question_id}")
def admin_del_daily(
    question_id: int,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_admin),
):
    try:
        education_content.admin_delete_daily(db, question_id)
        return {"success": True}
    except LookupError:
        raise HTTPException(status_code=404, detail="Not found")


def _serialize_ai_row(r: models.AiGeneratedQuizQuestion) -> Dict[str, Any]:
    rating_count = int(r.thumbs_down or 0)
    rating_sum = int(r.thumbs_up or 0)
    rating_avg = round((rating_sum / rating_count), 3) if rating_count > 0 else 0.0
    return {
        "id": r.id,
        "lesson_slug": r.lesson_slug,
        "seed_question_id": r.seed_question_id,
        "question": r.question_html,
        "options": list(r.options_json or []),
        "correct_option": r.correct_option,
        "solution": r.solution_html,
        "status": r.status,
        "thumbs_up": r.thumbs_up,  # legacy key (now stores rating_sum)
        "thumbs_down": r.thumbs_down,  # legacy key (now stores rating_count)
        "rating_count": rating_count,
        "rating_avg": rating_avg,
        "created_at": r.created_at.isoformat() if r.created_at else None,
        "updated_at": r.updated_at.isoformat() if r.updated_at else None,
    }


def _serialize_ai_practice_row(r: models.AiGeneratedPracticeQuestion) -> Dict[str, Any]:
    cnt = int(r.rating_count or 0)
    s = int(r.rating_sum or 0)
    avg = round((s / cnt), 3) if cnt > 0 else 0.0
    return {
        "id": r.id,
        "lesson_slug": r.lesson_slug,
        "seed_problem_id": r.seed_problem_id,
        "title": r.title or "",
        "question": r.question_html,
        "solution": r.solution_html,
        "status": r.status,
        "rating_count": cnt,
        "rating_avg": avg,
        "created_at": r.created_at.isoformat() if r.created_at else None,
        "updated_at": r.updated_at.isoformat() if r.updated_at else None,
    }


def _serialize_ai_practice_row(r: models.AiGeneratedPracticeQuestion) -> Dict[str, Any]:
    cnt = int(r.rating_count or 0)
    s = int(r.rating_sum or 0)
    avg = round((s / cnt), 3) if cnt > 0 else 0.0
    return {
        "id": r.id,
        "lesson_slug": r.lesson_slug,
        "seed_problem_id": r.seed_problem_id,
        "title": r.title or "",
        "question": r.question_html,
        "solution": r.solution_html,
        "status": r.status,
        "rating_count": cnt,
        "rating_avg": avg,
        "created_at": r.created_at.isoformat() if r.created_at else None,
        "updated_at": r.updated_at.isoformat() if r.updated_at else None,
    }


@router.get("/ai-questions")
def admin_list_ai(
    lesson_slug: str,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_admin),
):
    if not _slug_ok(lesson_slug):
        raise HTTPException(status_code=400, detail="Invalid lesson slug")
    rows = (
        db.query(models.AiGeneratedQuizQuestion)
        .filter(models.AiGeneratedQuizQuestion.lesson_slug == lesson_slug)
        .order_by(models.AiGeneratedQuizQuestion.created_at.desc())
        .all()
    )
    return {"items": [_serialize_ai_row(r) for r in rows]}


@router.get("/ai-practice")
def admin_list_ai_practice(
    lesson_slug: str,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_admin),
):
    if not _slug_ok(lesson_slug):
        raise HTTPException(status_code=400, detail="Invalid lesson slug")
    rows = (
        db.query(models.AiGeneratedPracticeQuestion)
        .filter(models.AiGeneratedPracticeQuestion.lesson_slug == lesson_slug)
        .order_by(models.AiGeneratedPracticeQuestion.created_at.desc())
        .all()
    )
    return {"items": [_serialize_ai_practice_row(r) for r in rows]}


@router.get("/ai-practice")
def admin_list_ai_practice(
    lesson_slug: str,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_admin),
):
    if not _slug_ok(lesson_slug):
        raise HTTPException(status_code=400, detail="Invalid lesson slug")
    rows = (
        db.query(models.AiGeneratedPracticeQuestion)
        .filter(models.AiGeneratedPracticeQuestion.lesson_slug == lesson_slug)
        .order_by(models.AiGeneratedPracticeQuestion.created_at.desc())
        .all()
    )
    return {"items": [_serialize_ai_practice_row(r) for r in rows]}


@router.put("/ai-questions/{question_id}")
def admin_put_ai(
    question_id: str,
    body: Dict[str, Any],
    db: Session = Depends(get_db),
    _: str = Depends(get_current_admin),
):
    if not question_id.startswith("aiq_"):
        raise HTTPException(status_code=400, detail="Invalid id")
    row = db.query(models.AiGeneratedQuizQuestion).filter(models.AiGeneratedQuizQuestion.id == question_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Not found")
    if "question" in body:
        row.question_html = str(body.get("question") or "")
    if "options" in body:
        opts = body.get("options")
        if not isinstance(opts, list) or len(opts) < 2:
            raise HTTPException(status_code=400, detail="options must be a list (min 2)")
        row.options_json = list(opts)
    if "correct_option" in body:
        row.correct_option = int(body["correct_option"])
    if "solution" in body:
        row.solution_html = str(body.get("solution") or "")
    if "status" in body and str(body["status"]) in ("trial", "accepted"):
        row.status = str(body["status"])
    db.commit()
    db.refresh(row)
    return {"item": _serialize_ai_row(row)}


@router.delete("/ai-questions/{question_id}")
def admin_del_ai(
    question_id: str,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_admin),
):
    if not question_id.startswith("aiq_"):
        raise HTTPException(status_code=400, detail="Invalid id")
    n = db.query(models.AiGeneratedQuizQuestion).filter(models.AiGeneratedQuizQuestion.id == question_id).delete()
    db.commit()
    if not n:
        raise HTTPException(status_code=404, detail="Not found")
    return {"success": True}


@router.put("/ai-practice/{question_id}")
def admin_put_ai_practice(
    question_id: str,
    body: Dict[str, Any],
    db: Session = Depends(get_db),
    _: str = Depends(get_current_admin),
):
    if not question_id.startswith("aip_"):
        raise HTTPException(status_code=400, detail="Invalid id")
    row = db.query(models.AiGeneratedPracticeQuestion).filter(models.AiGeneratedPracticeQuestion.id == question_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Not found")
    if "title" in body:
        row.title = str(body.get("title") or "")
    if "question" in body:
        row.question_html = str(body.get("question") or "")
    if "solution" in body:
        row.solution_html = str(body.get("solution") or "")
    if "status" in body and str(body["status"]) in ("trial", "accepted"):
        row.status = str(body["status"])
    db.commit()
    db.refresh(row)
    return {"item": _serialize_ai_practice_row(row)}


@router.delete("/ai-practice/{question_id}")
def admin_del_ai_practice(
    question_id: str,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_admin),
):
    if not question_id.startswith("aip_"):
        raise HTTPException(status_code=400, detail="Invalid id")
    n = db.query(models.AiGeneratedPracticeQuestion).filter(models.AiGeneratedPracticeQuestion.id == question_id).delete()
    db.commit()
    if not n:
        raise HTTPException(status_code=404, detail="Not found")
    return {"success": True}


@router.put("/ai-practice/{question_id}")
def admin_put_ai_practice(
    question_id: str,
    body: Dict[str, Any],
    db: Session = Depends(get_db),
    _: str = Depends(get_current_admin),
):
    if not question_id.startswith("aip_"):
        raise HTTPException(status_code=400, detail="Invalid id")
    row = db.query(models.AiGeneratedPracticeQuestion).filter(models.AiGeneratedPracticeQuestion.id == question_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Not found")
    if "title" in body:
        row.title = str(body.get("title") or "")
    if "question" in body:
        row.question_html = str(body.get("question") or "")
    if "solution" in body:
        row.solution_html = str(body.get("solution") or "")
    if "status" in body and str(body["status"]) in ("trial", "accepted"):
        row.status = str(body["status"])
    db.commit()
    db.refresh(row)
    return {"item": _serialize_ai_practice_row(row)}


@router.delete("/ai-practice/{question_id}")
def admin_del_ai_practice(
    question_id: str,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_admin),
):
    if not question_id.startswith("aip_"):
        raise HTTPException(status_code=400, detail="Invalid id")
    n = db.query(models.AiGeneratedPracticeQuestion).filter(models.AiGeneratedPracticeQuestion.id == question_id).delete()
    db.commit()
    if not n:
        raise HTTPException(status_code=404, detail="Not found")
    return {"success": True}


@router.post("/upload-image")
async def admin_upload_education_image(
    file: UploadFile = File(...),
    _: str = Depends(get_current_admin),
):
    """Store an image for quiz / practice / solution HTML. Served under /static/education_images/."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename")
    ctype = (file.content_type or "").split(";")[0].strip().lower()
    if ctype not in _EDU_IMAGE_MIME_EXT:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported image type: {ctype or 'unknown'}. Use JPEG, PNG, GIF, or WebP.",
        )
    body = await file.read()
    if len(body) > _MAX_EDU_IMAGE_BYTES:
        raise HTTPException(status_code=400, detail="Image too large (max 4MB)")
    if len(body) < 24:
        raise HTTPException(status_code=400, detail="Empty or invalid file")
    _EDU_IMAGES_DIR.mkdir(parents=True, exist_ok=True)
    ext = _EDU_IMAGE_MIME_EXT[ctype]
    name = f"{uuid.uuid4().hex}{ext}"
    dest = _EDU_IMAGES_DIR / name
    dest.write_bytes(body)
    return {"url": f"/static/education_images/{name}"}
