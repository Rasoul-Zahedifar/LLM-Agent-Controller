# backend/routers/grade.py

from fastapi import HTTPException, APIRouter, Depends
from pydantic import BaseModel
from typing import List, Optional
from sqlalchemy.orm import Session
from sqlalchemy import func
import common.utils.auth as auth
from common.utils.database import get_db
import models.models as models
import models.schemas as schemas

router = APIRouter()

@router.post("/grade/save-answers")
async def save_grade_answers(
    answers_batch: schemas.GradeAnswersBatch,
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db)
):
    """
    Save grade answers for a user.
    """
    try:
        # Get user
        db_user = db.query(models.User).filter(models.User.username == current_user).first()
        if not db_user:
            raise HTTPException(status_code=404, detail="User not found")

        # Calculate total points earned from this batch
        total_points = sum(answer_data.score for answer_data in answers_batch.answers)

        # Save each answer
        saved_answers = []
        for answer_data in answers_batch.answers:
            grade_answer = models.QuizAnswer(
                username=db_user.username,
                course_slug=answer_data.course_slug,
                question_id=answer_data.question_id,
                user_answer=answer_data.user_answer,
                correct_answer=answer_data.correct_answer,
                score=answer_data.score
            )
            db.add(grade_answer)
            saved_answers.append(grade_answer)

        # Update user total score
        if total_points > 0:
            if db_user.score is None:
                db_user.score = 0
            db_user.score += total_points
            db_user.updated_at = func.now()

        db.commit()

        # Refresh to get the IDs
        for answer in saved_answers:
            db.refresh(answer)

        return {
            "message": "Grade answers saved successfully",
            "saved_count": len(saved_answers)
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"Error saving grade answers: {e}")
        db.rollback()
        raise HTTPException(status_code=500, detail="An error occurred while saving grade answers")

@router.get("/grade/user-score")
async def get_user_score(
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db)
):
    """
    Get user's total grade score.
    """
    try:
        # Get user
        db_user = db.query(models.User).filter(models.User.username == current_user).first()
        if not db_user:
            raise HTTPException(status_code=404, detail="User not found")

        return {
            "total_score": db_user.score,
            "username": current_user
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"Error getting user score: {e}")
        raise HTTPException(status_code=500, detail="An error occurred while retrieving user score")
