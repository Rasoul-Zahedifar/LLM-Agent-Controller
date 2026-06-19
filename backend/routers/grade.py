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


@router.get("/grade/seen-questions")
async def get_seen_questions(
    course_slug: Optional[str] = None,
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db),
):
    """
    Return question IDs that current user has already seen/answered.
    If course_slug is provided, return only for that course.
    """
    try:
        user = db.query(models.User).filter(models.User.username == current_user).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        query = db.query(models.QuizAnswer.question_id).filter(models.QuizAnswer.username == current_user)
        if course_slug:
            query = query.filter(models.QuizAnswer.course_slug == course_slug)

        rows = query.distinct().all()
        seen_ids = []
        for row in rows:
            try:
                seen_ids.append(int(row[0]))
            except Exception:
                continue

        return {"course_slug": course_slug, "seen_question_ids": seen_ids}
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error getting seen questions: {e}")
        raise HTTPException(status_code=500, detail="An error occurred while retrieving seen questions")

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
    Get leaderboard data for all active users, plus top 3 and current user rank.
    """
    try:
        active_users = (
            db.query(models.User)
            .filter(models.User.is_active == True)
            .order_by(models.User.score.desc().nullslast(), models.User.username.asc())
            .all()
        )

        if not active_users:
            return {
                "rows": [],
                "top_three": [],
                "user_rank": None,
                "total_users": 0,
            }

        ranked_rows = []
        previous_score = None
        current_rank = 0

        for index, user in enumerate(active_users):
            user_score = user.score or 0
            if previous_score is None or user_score < previous_score:
                current_rank = index + 1
            previous_score = user_score

            ranked_rows.append({
                "rank": current_rank,
                "username": user.username,
                "score": user_score,
                "is_teacher": bool(user.is_teacher),
            })

        user_row = next((row for row in ranked_rows if row["username"] == current_user), None)
        if user_row is None:
            raise HTTPException(status_code=404, detail="User not found")

        top_three = ranked_rows[:3]

        return {
            "rows": ranked_rows,
            "top_three": top_three,
            "user_rank": user_row,
            "total_users": len(ranked_rows),
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"Error getting leaderboard: {e}")
        raise HTTPException(status_code=500, detail="An error occurred while retrieving leaderboard")
