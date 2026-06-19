# backend/routers/journey.py

import uuid
from datetime import datetime, date
import random
import re
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import case
from sqlalchemy.orm import Session
from sqlalchemy.sql.expression import func as sql_func

import common.utils.auth as auth
import models.models as models
from common.utils.database import Base, engine, get_db
from services.ai_practice_variant import generate_practice_variant
from services.ai_quiz_variant import generate_quiz_variant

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
        "aiQuizRatings": pl.get("aiQuizRatings") or {},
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
            incoming_scores = progress["quiz_scores"] if isinstance(progress.get("quiz_scores"), dict) else {}
            existing_scores = user.quiz_scores if isinstance(user.quiz_scores, dict) else {}
            # Preserve internal/system keys that client payload may not include.
            preserved_internal = {k: v for k, v in existing_scores.items() if isinstance(k, str) and k.startswith("__")}
            merged_scores = dict(incoming_scores)
            for k, v in preserved_internal.items():
                if k not in merged_scores:
                    merged_scores[k] = v
            user.quiz_scores = merged_scores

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

        ai_quiz_ratings = body.get("aiQuizRatings") or {}
        if not isinstance(ai_quiz_ratings, dict):
            ai_quiz_ratings = {}
        if not ai_quiz_ratings and row and isinstance(row.payload, dict):
            existing_ratings = row.payload.get("aiQuizRatings")
            if isinstance(existing_ratings, dict):
                ai_quiz_ratings = existing_ratings

        payload: Dict[str, Any] = {
            "lastResult": last_result,
            "perQuestionFeedback": per_fb,
            "aiQuizReport": ai_report,
            "aiQuizRatings": ai_quiz_ratings,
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
    - Keeps AI solved-example session data for continuity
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


# --- AI-generated quiz variants (Delta Learning adaptive quiz) ---
_AI_QUIZ_MIN_VOTES = 5
_AI_QUIZ_PROMOTE_RATING = 3.5
_AI_PRACTICE_MIN_VOTES = 10
_AI_PRACTICE_PROMOTE_RATING = 3.0
_AI_PRACTICE_SESSION_KEY = "__journey_ai_examples__"


def _compute_avg_rating(rating_sum: Optional[int], rating_count: Optional[int]) -> float:
    cnt = int(rating_count or 0)
    if cnt <= 0:
        return 0.0
    return round((int(rating_sum or 0)) / cnt, 3)


def _parse_star_rating(body: Dict[str, Any]) -> int:
    if "rating" in body:
        rating = body.get("rating")
        if isinstance(rating, bool):
            raise HTTPException(status_code=400, detail="rating must be integer 1..5")
        try:
            out = int(rating)
        except (TypeError, ValueError):
            raise HTTPException(status_code=400, detail="rating must be integer 1..5")
        if out < 1 or out > 5:
            raise HTTPException(status_code=400, detail="rating must be between 1 and 5")
        return out

    # Backward compatibility with old thumbs payload.
    satisfied = body.get("satisfied")
    if isinstance(satisfied, bool):
        return 5 if satisfied else 1
    raise HTTPException(status_code=400, detail="rating (1..5) is required")


def _text_fingerprint(s: str) -> str:
    cleaned = re.sub(r"<[^>]+>", " ", s or "")
    cleaned = re.sub(r"[^a-z0-9\s]", " ", cleaned.lower())
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def _token_jaccard(a: str, b: str) -> float:
    sa = {x for x in _text_fingerprint(a).split(" ") if len(x) > 2}
    sb = {x for x in _text_fingerprint(b).split(" ") if len(x) > 2}
    if not sa or not sb:
        return 0.0
    return len(sa & sb) / max(1, len(sa | sb))


def _is_practice_variant_too_similar(
    candidate: Dict[str, Any],
    seed: Dict[str, Any],
    recent_rows: List[models.AiGeneratedPracticeQuestion],
) -> bool:
    c_q = str(candidate.get("question") or "")
    c_s = str(candidate.get("solution") or "")
    seed_q = str(seed.get("question") or "")
    if _token_jaccard(c_q, seed_q) > 0.8:
        return True
    for row in recent_rows:
        if _token_jaccard(c_q, row.question_html or "") > 0.72:
            return True
        if _token_jaccard(c_s, row.solution_html or "") > 0.78:
            return True
    return False


def _serialize_ai_quiz_row(row: models.AiGeneratedQuizQuestion, time_limit_seconds: Optional[int]) -> Dict[str, Any]:
    rating_count = int(row.thumbs_down or 0)
    rating_sum = int(row.thumbs_up or 0)
    return {
        "id": row.id,
        "question": row.question_html,
        "options": list(row.options_json or []),
        "correct_option": int(row.correct_option),
        "solution": row.solution_html,
        "time_limit_seconds": time_limit_seconds,
        "aiGenerated": True,
        "ai_type": "quiz",
        "rating_count": rating_count,
        "rating_avg": _compute_avg_rating(rating_sum, rating_count),
    }


def _get_user_ai_practice_session(user: models.User) -> Dict[str, Any]:
    raw = user.quiz_scores if isinstance(user.quiz_scores, dict) else {}
    bucket = raw.get(_AI_PRACTICE_SESSION_KEY)
    return bucket if isinstance(bucket, dict) else {}


def _normalize_bookmarked_ids(raw_ids: Any) -> List[str]:
    if not isinstance(raw_ids, list):
        return []
    out: List[str] = []
    seen = set()
    for val in raw_ids[:400]:
        sid = str(val or "").strip()
        if not sid or sid in seen:
            continue
        seen.add(sid)
        out.append(sid)
    return out


def _normalize_ai_ratings(raw_ratings: Any) -> Dict[str, int]:
    if not isinstance(raw_ratings, dict):
        return {}
    out: Dict[str, int] = {}
    for key, value in list(raw_ratings.items())[:500]:
        sid = str(key or "").strip()
        if not sid:
            continue
        try:
            rating = int(value)
        except (TypeError, ValueError):
            continue
        if 1 <= rating <= 5:
            out[sid] = rating
    return out


def _normalize_ai_practice_payload(raw_payload: Any) -> Dict[str, Any]:
    payload = raw_payload if isinstance(raw_payload, dict) else {}
    items = payload.get("items")
    bookmarked_ids = _normalize_bookmarked_ids(payload.get("bookmarkedIds"))
    ai_ratings = _normalize_ai_ratings(payload.get("aiRatings"))
    return {
        "items": items if isinstance(items, list) else [],
        "bookmarkedIds": bookmarked_ids,
        "aiRatings": ai_ratings,
    }


def _serialize_ai_practice_session_payload(raw_payload: Any) -> Dict[str, Any]:
    normalized = _normalize_ai_practice_payload(raw_payload)
    return {
        "items": normalized["items"],
        "bookmarkedIds": normalized["bookmarkedIds"],
        "aiRatings": normalized["aiRatings"],
    }


def _migrate_legacy_ai_practice_session_if_any(
    *,
    db: Session,
    user: models.User,
    lesson_slug: str,
) -> Optional[models.JourneyAiPracticeSession]:
    bucket = _get_user_ai_practice_session(user)
    if lesson_slug not in bucket:
        return None
    legacy_entry = bucket.get(lesson_slug)
    if isinstance(legacy_entry, list):
        payload = {"items": legacy_entry, "bookmarkedIds": [], "aiRatings": {}}
    elif isinstance(legacy_entry, dict):
        payload = legacy_entry
    else:
        payload = {"items": [], "bookmarkedIds": [], "aiRatings": {}}

    row = models.JourneyAiPracticeSession(
        username=user.username,
        lesson_slug=lesson_slug,
        payload=_normalize_ai_practice_payload(payload),
    )
    db.add(row)
    scores = dict(user.quiz_scores or {})
    bucket.pop(lesson_slug, None)
    scores[_AI_PRACTICE_SESSION_KEY] = bucket
    user.quiz_scores = scores
    db.commit()
    db.refresh(row)
    return row


@router.get("/ai-practice/session/{lesson_slug}")
def ai_practice_session_get(
    lesson_slug: str,
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db),
):
    user = db.query(models.User).filter(models.User.username == current_user).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    row = (
        db.query(models.JourneyAiPracticeSession)
        .filter(
            models.JourneyAiPracticeSession.username == current_user,
            models.JourneyAiPracticeSession.lesson_slug == lesson_slug,
        )
        .first()
    )
    if not row:
        row = _migrate_legacy_ai_practice_session_if_any(db=db, user=user, lesson_slug=lesson_slug)
    if not row:
        return {"items": [], "bookmarkedIds": [], "aiRatings": {}}
    return _serialize_ai_practice_session_payload(row.payload)


@router.put("/ai-practice/session/{lesson_slug}")
def ai_practice_session_put(
    lesson_slug: str,
    body: Dict[str, Any],
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db),
):
    user = db.query(models.User).filter(models.User.username == current_user).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    incoming = body.get("items")
    if not isinstance(incoming, list):
        raise HTTPException(status_code=400, detail="items must be a list")

    cleaned = []
    for item in incoming[:80]:
        if not isinstance(item, dict):
            continue
        item_id = str(item.get("id") or "").strip()
        if not item_id:
            continue
        cleaned.append(
            {
                "id": item_id,
                "title": str(item.get("title") or "")[:512],
                "prompt": str(item.get("prompt") or ""),
                "answer": str(item.get("answer") or ""),
                "aiPending": bool(item.get("aiPending")),
            }
        )
    bookmarked_ids = _normalize_bookmarked_ids(body.get("bookmarkedIds"))
    ai_ratings = _normalize_ai_ratings(body.get("aiRatings"))

    payload = {
        "items": cleaned,
        "bookmarkedIds": bookmarked_ids,
        "aiRatings": ai_ratings,
    }
    row = (
        db.query(models.JourneyAiPracticeSession)
        .filter(
            models.JourneyAiPracticeSession.username == current_user,
            models.JourneyAiPracticeSession.lesson_slug == lesson_slug,
        )
        .first()
    )
    if row:
        row.payload = _normalize_ai_practice_payload(payload)
    else:
        row = models.JourneyAiPracticeSession(
            username=current_user,
            lesson_slug=lesson_slug,
            payload=_normalize_ai_practice_payload(payload),
        )
        db.add(row)

    # Cleanup any legacy copy in users.quiz_scores to avoid drift.
    scores = dict(user.quiz_scores or {})
    bucket = _get_user_ai_practice_session(user)
    if lesson_slug in bucket:
        bucket.pop(lesson_slug, None)
        scores[_AI_PRACTICE_SESSION_KEY] = bucket
        user.quiz_scores = scores

    db.commit()
    return {
        "success": True,
        "count": len(cleaned),
        "bookmarkedCount": len(bookmarked_ids),
        "ratedCount": len(ai_ratings),
    }


@router.delete("/ai-practice/session/{lesson_slug}")
def ai_practice_session_delete(
    lesson_slug: str,
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db),
):
    user = db.query(models.User).filter(models.User.username == current_user).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    (
        db.query(models.JourneyAiPracticeSession)
        .filter(
            models.JourneyAiPracticeSession.username == current_user,
            models.JourneyAiPracticeSession.lesson_slug == lesson_slug,
        )
        .delete()
    )
    # Cleanup legacy field too, if present.
    scores = dict(user.quiz_scores or {})
    bucket = _get_user_ai_practice_session(user)
    if lesson_slug in bucket:
        bucket.pop(lesson_slug, None)
        scores[_AI_PRACTICE_SESSION_KEY] = bucket
        user.quiz_scores = scores
    db.commit()
    return {"success": True}


@router.delete("/ai-practice/session/{lesson_slug}/item/{item_id}")
def ai_practice_session_delete_item(
    lesson_slug: str,
    item_id: str,
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db),
):
    user = db.query(models.User).filter(models.User.username == current_user).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    sid = str(item_id or "").strip()
    if not sid:
        raise HTTPException(status_code=400, detail="item_id is required")

    row = (
        db.query(models.JourneyAiPracticeSession)
        .filter(
            models.JourneyAiPracticeSession.username == current_user,
            models.JourneyAiPracticeSession.lesson_slug == lesson_slug,
        )
        .first()
    )
    if not row:
        row = _migrate_legacy_ai_practice_session_if_any(db=db, user=user, lesson_slug=lesson_slug)
    if not row:
        return {"success": True, "deleted": False, "remaining": 0}

    payload = _normalize_ai_practice_payload(row.payload)
    items = payload.get("items") if isinstance(payload.get("items"), list) else []
    next_items = [
        item for item in items
        if str((item or {}).get("id") or "").strip() != sid
    ]
    deleted = len(next_items) != len(items)
    bookmarked_ids = [bid for bid in payload.get("bookmarkedIds", []) if str(bid) != sid]
    ai_ratings = dict(payload.get("aiRatings", {}) or {})
    ai_ratings.pop(sid, None)

    row.payload = _normalize_ai_practice_payload(
        {
            "items": next_items,
            "bookmarkedIds": bookmarked_ids,
            "aiRatings": ai_ratings,
        }
    )
    db.commit()
    return {"success": True, "deleted": deleted, "remaining": len(next_items)}


@router.get("/ai-quiz/item/{question_id}")
def ai_quiz_get_item(
    question_id: str,
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db),
):
    """Fetch a stored AI question by id (for review / hydration)."""
    _ = current_user
    if not question_id.startswith("aiq_"):
        raise HTTPException(status_code=400, detail="invalid question id")
    row = db.query(models.AiGeneratedQuizQuestion).filter(models.AiGeneratedQuizQuestion.id == question_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="not found")
    return {"question": _serialize_ai_quiz_row(row, None)}


@router.get("/ai-quiz/pick")
def ai_quiz_pick_one(
    lesson_slug: str,
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db),
):
    """Return one random accepted AI question for this lesson, or null if the pool is empty."""
    _ = current_user
    row = (
        db.query(models.AiGeneratedQuizQuestion)
        .filter(
            models.AiGeneratedQuizQuestion.lesson_slug == lesson_slug,
            models.AiGeneratedQuizQuestion.status == "accepted",
        )
        .order_by(sql_func.random())
        .first()
    )
    if not row:
        return {"question": None}
    return {"question": _serialize_ai_quiz_row(row, None)}


@router.post("/ai-quiz/generate")
def ai_quiz_generate(
    body: Dict[str, Any],
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db),
):
    """Create a new variant from a seed bank question, persist as ``trial``, return client payload."""
    _ = current_user
    lesson_slug = body.get("lessonSlug") or body.get("lesson_slug")
    seed = body.get("seedQuestion") or body.get("seed_question")
    if not lesson_slug or not isinstance(lesson_slug, str):
        raise HTTPException(status_code=400, detail="lessonSlug is required")
    if not isinstance(seed, dict):
        raise HTTPException(status_code=400, detail="seedQuestion is required")

    variant = generate_quiz_variant(lesson_slug=lesson_slug, seed=seed)
    if not variant:
        raise HTTPException(status_code=422, detail="Could not generate a safe variant for this seed")

    qid = "aiq_" + uuid.uuid4().hex
    try:
        sid = seed.get("id")
        seed_id = int(sid) if sid is not None and str(sid).isdigit() else None
    except (TypeError, ValueError):
        seed_id = None

    tl = seed.get("time_limit_seconds")
    try:
        tls = int(tl) if tl is not None else None
    except (TypeError, ValueError):
        tls = None

    row = models.AiGeneratedQuizQuestion(
        id=qid,
        lesson_slug=lesson_slug,
        seed_question_id=seed_id,
        question_html=variant["question"],
        options_json=variant["options"],
        correct_option=int(variant["correct_option"]),
        solution_html=variant["solution"],
        status="trial",
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"question": _serialize_ai_quiz_row(row, tls)}


@router.post("/ai-quiz/{question_id}/rate")
def ai_quiz_rate(
    question_id: str,
    body: Dict[str, Any],
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db),
):
    """Star rating (1..5) for trial AI quiz questions; promotes or deletes after enough ratings."""
    _ = current_user
    if not question_id or not question_id.startswith("aiq_"):
        raise HTTPException(status_code=400, detail="invalid question id")

    rating = _parse_star_rating(body)

    row = db.query(models.AiGeneratedQuizQuestion).filter(models.AiGeneratedQuizQuestion.id == question_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="question not found")

    if row.status != "trial":
        return {"success": True, "status": row.status, "skipped": True}

    # Reuse existing columns to avoid migration:
    # thumbs_up -> rating_sum, thumbs_down -> rating_count
    row.thumbs_up = int(row.thumbs_up or 0) + int(rating)
    row.thumbs_down = int(row.thumbs_down or 0) + 1

    total = int(row.thumbs_down or 0)
    avg = _compute_avg_rating(row.thumbs_up, row.thumbs_down)
    if total >= _AI_QUIZ_MIN_VOTES:
        if avg >= _AI_QUIZ_PROMOTE_RATING:
            row.status = "accepted"
        else:
            db.delete(row)
            db.commit()
            return {"success": True, "status": "deleted", "reason": "low_rating"}

    db.commit()
    db.refresh(row)
    return {
        "success": True,
        "status": row.status,
        "rating": rating,
        "rating_count": int(row.thumbs_down or 0),
        "rating_avg": _compute_avg_rating(row.thumbs_up, row.thumbs_down),
    }


def _serialize_ai_practice_row(row: models.AiGeneratedPracticeQuestion) -> Dict[str, Any]:
    return {
        "id": row.id,
        "title": row.title or "",
        "question": row.question_html,
        "solution": row.solution_html,
        "aiGenerated": True,
        "ai_type": "practice",
        "rating_count": int(row.rating_count or 0),
        "rating_avg": _compute_avg_rating(row.rating_sum, row.rating_count),
    }


@router.get("/ai-practice/item/{question_id}")
def ai_practice_get_item(
    question_id: str,
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db),
):
    _ = current_user
    if not question_id.startswith("aip_"):
        raise HTTPException(status_code=400, detail="invalid question id")
    row = db.query(models.AiGeneratedPracticeQuestion).filter(models.AiGeneratedPracticeQuestion.id == question_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="not found")
    return {"question": _serialize_ai_practice_row(row)}


@router.get("/ai-practice/pick")
@router.get("/ai-practice/pick/{lesson_slug}")
def ai_practice_pick_one(
    lesson_slug: Optional[str] = None,
    lessonSlug: Optional[str] = Query(default=None),
    exclude_ids: Optional[str] = Query(default=None),
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db),
):
    _ = current_user
    chosen_slug = (lesson_slug or lessonSlug or "").strip()
    if not chosen_slug:
        raise HTTPException(status_code=400, detail="lesson_slug is required")

    excluded = set()
    if exclude_ids:
        excluded = {x.strip() for x in exclude_ids.split(",") if x.strip()}

    q = db.query(models.AiGeneratedPracticeQuestion).filter(
        models.AiGeneratedPracticeQuestion.lesson_slug == chosen_slug,
    )
    if excluded:
        q = q.filter(~models.AiGeneratedPracticeQuestion.id.in_(excluded))

    row = (
        q.order_by(
            case((models.AiGeneratedPracticeQuestion.status == "trial", 0), else_=1),
            models.AiGeneratedPracticeQuestion.rating_count.asc(),
            sql_func.random(),
        )
        .first()
    )
    if not row:
        return {"question": None}
    return {"question": _serialize_ai_practice_row(row)}


@router.post("/ai-practice/generate")
def ai_practice_generate(
    body: Dict[str, Any],
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db),
):
    _ = current_user
    lesson_slug = body.get("lessonSlug") or body.get("lesson_slug")
    seed = body.get("seedProblem") or body.get("seed_problem")
    if not lesson_slug or not isinstance(lesson_slug, str):
        raise HTTPException(status_code=400, detail="lessonSlug is required")
    if not isinstance(seed, dict):
        raise HTTPException(status_code=400, detail="seedProblem is required")

    recent_rows = (
        db.query(models.AiGeneratedPracticeQuestion)
        .filter(models.AiGeneratedPracticeQuestion.lesson_slug == lesson_slug)
        .order_by(models.AiGeneratedPracticeQuestion.created_at.desc())
        .limit(10)
        .all()
    )
    recent_variants = [
        {
            "title": str(r.title or ""),
            "question": str(r.question_html or ""),
            "solution": str(r.solution_html or ""),
        }
        for r in recent_rows
    ]

    variant = None
    for attempt in range(4):
        nonce = f"{datetime.utcnow().isoformat()}-{random.randint(1000, 999999)}-try{attempt + 1}"
        candidate = generate_practice_variant(
            lesson_slug=lesson_slug,
            seed=seed,
            recent_variants=recent_variants,
            diversity_nonce=nonce,
        )
        if not candidate:
            continue
        if _is_practice_variant_too_similar(candidate, seed, recent_rows):
            continue
        variant = candidate
        break

    if not variant:
        raise HTTPException(status_code=422, detail="Could not generate a sufficiently distinct variant")

    try:
        sid = seed.get("id")
        seed_id = int(sid) if sid is not None and str(sid).isdigit() else None
    except (TypeError, ValueError):
        seed_id = None

    row = models.AiGeneratedPracticeQuestion(
        id="aip_" + uuid.uuid4().hex,
        lesson_slug=lesson_slug,
        seed_problem_id=seed_id,
        title=variant.get("title") or "",
        question_html=variant["question"],
        solution_html=variant["solution"],
        status="trial",
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"question": _serialize_ai_practice_row(row)}


@router.post("/ai-practice/{question_id}/rate")
def ai_practice_rate(
    question_id: str,
    body: Dict[str, Any],
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db),
):
    _ = current_user
    if not question_id.startswith("aip_"):
        raise HTTPException(status_code=400, detail="invalid question id")
    rating = _parse_star_rating(body)

    row = db.query(models.AiGeneratedPracticeQuestion).filter(models.AiGeneratedPracticeQuestion.id == question_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="question not found")
    if row.status != "trial":
        return {"success": True, "status": row.status, "skipped": True}

    row.rating_sum = int(row.rating_sum or 0) + rating
    row.rating_count = int(row.rating_count or 0) + 1
    avg = _compute_avg_rating(row.rating_sum, row.rating_count)
    if int(row.rating_count or 0) >= _AI_PRACTICE_MIN_VOTES:
        if avg > _AI_PRACTICE_PROMOTE_RATING:
            row.status = "accepted"
        else:
            db.delete(row)
            db.commit()
            return {"success": True, "status": "deleted", "reason": "low_rating"}

    db.commit()
    db.refresh(row)
    return {
        "success": True,
        "status": row.status,
        "rating": rating,
        "rating_count": int(row.rating_count or 0),
        "rating_avg": _compute_avg_rating(row.rating_sum, row.rating_count),
    }
