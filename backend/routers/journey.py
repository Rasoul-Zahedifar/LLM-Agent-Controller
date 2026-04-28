# backend/routers/journey.py

from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session
from common.utils.database import get_db, engine, Base
import models.models as models
import common.utils.auth as auth
from datetime import datetime, date
from typing import Dict, Any

router = APIRouter()

Base.metadata.create_all(bind=engine)


def _merge_quiz_score_lock_fields(user: models.User, lesson_slug: str, score: int, total: int, percentage: float):
    scores = dict(user.quiz_scores or {})
    prev = dict(scores.get(lesson_slug) or {})
    prev.update(
        {
            "score": score,
            "total": total,
            "percentage": percentage,
            "retryPending": False,
        }
    )
    scores[lesson_slug] = prev
    user.quiz_scores = scores


@router.post("/check")
def check_journey_popup(
    db: Session = Depends(get_db),
    current_user: str = Depends(auth.get_current_active_user),
):
    """
    Decide if we should show the guided journey popup for this user today.
    - Shows at most once per day per user
    """
    today = date.today()

    user = db.query(models.User).filter(models.User.username == current_user).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Initialize fields if needed
    if user.journey_show_count is None:
        user.journey_show_count = 0

    # If already shown today -> don't show again
    if user.journey_last_shown_at and user.journey_last_shown_at.date() == today:
        return {"show": False}

    # First time today -> show and update meta
    user.journey_last_shown_at = datetime.combine(today, datetime.min.time())
    user.journey_show_count = (user.journey_show_count or 0) + 1
    db.commit()

    return {"show": True}


def _serialize_attempt_row(row: models.JourneyQuizAttempt) -> Dict[str, Any]:
    pl = row.payload if isinstance(row.payload, dict) else {}
    return {
        "score": row.score,
        "total": row.total,
        "percentage": row.percentage,
        "completedAt": row.completed_at.isoformat() if row.completed_at else None,
        "lastResult": pl.get("lastResult"),
        "perQuestionFeedback": pl.get("perQuestionFeedback") or {},
        "aiQuizReport": pl.get("aiQuizReport"),
    }


@router.get("/progress")
def get_journey_progress(
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db),
):
    """Get user's journey progress (locks, quiz scores, and persisted adaptive quiz attempts)."""
    try:
        user = db.query(models.User).filter(models.User.username == current_user).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        rows = (
            db.query(models.JourneyQuizAttempt)
            .filter(models.JourneyQuizAttempt.username == current_user)
            .all()
        )
        journey_quiz_attempts: Dict[str, Any] = {}
        for r in rows:
            journey_quiz_attempts[r.lesson_slug] = _serialize_attempt_row(r)

        return {
            "locked_lessons": user.locked_lessons or {},
            "quiz_scores": user.quiz_scores or {},
            "journey_quiz_attempts": journey_quiz_attempts,
        }
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error in get_journey_progress: {str(e)}")
        raise HTTPException(status_code=500, detail="An error occurred while fetching journey progress")


@router.put("/progress")
def update_journey_progress(
    progress: Dict[str, Any],
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db),
):
    """Update user's journey progress (locked lessons and quiz scores)"""
    try:
        user = db.query(models.User).filter(models.User.username == current_user).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        # Update both locked lessons and quiz scores
        if "locked_lessons" in progress:
            user.locked_lessons = progress["locked_lessons"]
        if "quiz_scores" in progress:
            user.quiz_scores = progress["quiz_scores"]

        db.commit()

        return {"success": True, "message": "Journey progress updated successfully"}
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error in update_journey_progress: {str(e)}")
        db.rollback()
        raise HTTPException(status_code=500, detail="An error occurred while updating journey progress")


@router.put("/quiz-attempt")
def upsert_journey_quiz_attempt(
    body: Dict[str, Any],
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db),
):
    """
    Upsert the latest journey adaptive quiz attempt for a lesson (full summary + per-question AI + coach report).
    Partial update: pass partial='ai' with lessonSlug + aiQuizReport to merge coach JSON only.
    """
    try:
        user = db.query(models.User).filter(models.User.username == current_user).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        lesson_slug = body.get("lessonSlug") or body.get("lesson_slug")
        if not lesson_slug or not isinstance(lesson_slug, str):
            raise HTTPException(status_code=400, detail="lessonSlug is required")

        partial = body.get("partial")

        if partial == "ai":
            ai = body.get("aiQuizReport")
            row = (
                db.query(models.JourneyQuizAttempt)
                .filter(
                    models.JourneyQuizAttempt.username == current_user,
                    models.JourneyQuizAttempt.lesson_slug == lesson_slug,
                )
                .first()
            )
            if not row:
                raise HTTPException(status_code=404, detail="No quiz attempt to attach AI report to")
            pl = dict(row.payload) if isinstance(row.payload, dict) else {}
            pl["aiQuizReport"] = ai
            row.payload = pl
            db.commit()
            db.refresh(row)
            return {"success": True, "attempt": _serialize_attempt_row(row)}

        last_result = body.get("lastResult")
        if not isinstance(last_result, dict):
            raise HTTPException(status_code=400, detail="lastResult is required for full save")

        score = int(body.get("score", last_result.get("score", 0)))
        total = int(body.get("total", last_result.get("total", 0)))
        pct = body.get("percentage")
        if pct is None:
            pct = float(last_result.get("percentage") or (100.0 * score / total) if total else 0.0)
        else:
            pct = float(pct)

        per_fb = body.get("perQuestionFeedback") or body.get("per_question_feedback") or {}
        if not isinstance(per_fb, dict):
            per_fb = {}

        row = (
            db.query(models.JourneyQuizAttempt)
            .filter(
                models.JourneyQuizAttempt.username == current_user,
                models.JourneyQuizAttempt.lesson_slug == lesson_slug,
            )
            .first()
        )

        # Omit aiQuizReport in body to keep an existing coach JSON when debounced saves refresh feedback only.
        if "aiQuizReport" in body:
            ai_report = body.get("aiQuizReport")
        else:
            ai_report = (row.payload or {}).get("aiQuizReport") if row else None

        payload: Dict[str, Any] = {
            "lastResult": last_result,
            "perQuestionFeedback": per_fb,
            "aiQuizReport": ai_report,
        }
        now = datetime.utcnow()
        if row:
            row.score = score
            row.total = total
            row.percentage = pct
            row.completed_at = now
            row.payload = payload
        else:
            row = models.JourneyQuizAttempt(
                username=current_user,
                lesson_slug=lesson_slug,
                completed_at=now,
                score=score,
                total=total,
                percentage=pct,
                payload=payload,
            )
            db.add(row)

        _merge_quiz_score_lock_fields(user, lesson_slug, score, total, pct)
        db.commit()
        db.refresh(row)

        return {"success": True, "attempt": _serialize_attempt_row(row)}
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error in upsert_journey_quiz_attempt: {str(e)}")
        db.rollback()
        raise HTTPException(status_code=500, detail="An error occurred while saving quiz attempt")


@router.delete("/quiz-attempt/{lesson_slug}")
def delete_journey_quiz_attempt(
    lesson_slug: str,
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db),
):
    """Remove persisted attempt for a lesson (e.g. user starts a fresh adaptive quiz). Locks stay in quiz_scores."""
    try:
        deleted = (
            db.query(models.JourneyQuizAttempt)
            .filter(
                models.JourneyQuizAttempt.username == current_user,
                models.JourneyQuizAttempt.lesson_slug == lesson_slug,
            )
            .delete()
        )
        db.commit()
        return {"success": True, "deleted": deleted}
    except Exception as e:
        print(f"Error in delete_journey_quiz_attempt: {str(e)}")
        db.rollback()
        raise HTTPException(status_code=500, detail="An error occurred while deleting quiz attempt")


@router.post("/reset-all-progress")
def reset_all_journey_progress(
    progress: Dict[str, Any],
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db),
):
    """
    Fully reset journey progress for the current user.
    - Clears journey quiz scores and locks (provided by frontend)
    - Deletes saved quiz answers used for seen-question history
    - Deletes journey quiz attempt snapshots
    """
    try:
        user = db.query(models.User).filter(models.User.username == current_user).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        user.locked_lessons = progress.get("locked_lessons", {})
        user.quiz_scores = {}

        db.query(models.QuizAnswer).filter(models.QuizAnswer.username == current_user).delete()
        db.query(models.JourneyQuizAttempt).filter(models.JourneyQuizAttempt.username == current_user).delete()
        db.commit()

        return {"success": True, "message": "Journey progress and quiz history reset successfully"}
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error in reset_all_journey_progress: {str(e)}")
        db.rollback()
        raise HTTPException(status_code=500, detail="An error occurred while resetting journey progress")
