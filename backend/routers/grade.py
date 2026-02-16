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


@router.get("/grade/leaderboard")
async def get_leaderboard(
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db)
):
    """
    Get leaderboard data showing top 3 users and current user's rank.
    """
    try:
        # Get top 3 users by score
        top_users = db.query(models.User).filter(models.User.is_active == True).order_by(
            models.User.score.desc().nullslast()
        ).limit(3).all()

        # Get current user's rank and info
        user_query = db.query(models.User).filter(models.User.username == current_user).first()
        if not user_query:
            raise HTTPException(status_code=404, detail="User not found")

        user_score = user_query.score or 0

        # Calculate user's rank
        users_above_count = db.query(models.User).filter(
            models.User.is_active == True,
            models.User.score > user_score
        ).count()

        # Check for ties at the same score
        same_score_count = db.query(models.User).filter(
            models.User.is_active == True,
            models.User.score == user_score
        ).count()

        # If there are users with same score, find position among them
        if same_score_count > 1:
            same_score_users = db.query(models.User).filter(
                models.User.is_active == True,
                models.User.score == user_score
            ).order_by(models.User.username).all()

            # Find user's position among same score users
            user_position = next((i + 1 for i, u in enumerate(same_score_users) if u.username == current_user), 1)
            user_rank = users_above_count + user_position
        else:
            user_rank = users_above_count + 1

        # Prepare top 3 data
        top_three = []
        for i, user in enumerate(top_users, 1):
            top_three.append({
                "rank": i,
                "username": user.username,
                "score": user.score or 0,
                "is_teacher": bool(user.is_teacher),
            })

        # Prepare user data
        user_data = {
            "rank": user_rank,
            "username": current_user,
            "score": user_score,
            "is_teacher": bool(user_query.is_teacher),
        }

        return {
            "top_three": top_three,
            "user_rank": user_data,
            "total_users": db.query(models.User).filter(models.User.is_active == True).count()
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"Error getting leaderboard: {e}")
        raise HTTPException(status_code=500, detail="An error occurred while retrieving leaderboard")
