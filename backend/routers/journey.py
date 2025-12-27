# backend/routers/journey.py

from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session
from common.utils.database import get_db
import models.models as models
import common.utils.auth as auth
from datetime import datetime, date
from typing import Dict, Any

router = APIRouter()


@router.post("/check")
def check_journey_popup(
    db: Session = Depends(get_db),
    current_user: str = Depends(auth.get_current_active_user)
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


@router.get("/progress")
def get_journey_progress(
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get user's journey progress (locked lessons and quiz scores)"""
    try:
        user = db.query(models.User).filter(models.User.username == current_user).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        return {
            "locked_lessons": user.locked_lessons or {},
            "quiz_scores": user.quiz_scores or {}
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
    db: Session = Depends(get_db)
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
