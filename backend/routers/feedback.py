# backend/routers/feedback.py

import base64
import json
import os

import bleach
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session
from typing import Optional

import common.utils.auth as auth
import models.models as models
from common.utils.database import get_db
from common.utils.email import EmailConfigError, EmailSendError, get_email_address, send_email

router = APIRouter()


class RatingData(BaseModel):
    rating: int
    feedback: Optional[str] = ""
    page: str
    timestamp: str


def send_feedback_email(name: str, email: str, message: str, image: UploadFile = None, user_profile: Optional[dict] = None):
    name = bleach.clean(name, tags=[], strip=True)
    message = bleach.clean(message, tags=[], strip=True)

    if len(name) > 100:
        raise HTTPException(status_code=400, detail="Name must not exceed 100 characters")
    if len(message) > 1000:
        raise HTTPException(status_code=400, detail="Message must not exceed 1000 characters")

    body = f"Name: {name}\nEmail: {email}\nMessage: {message}"
    if user_profile:
        grade_level = user_profile.get("grade_level")
        grade_str = (
            f"{grade_level.get('label', 'N/A')} year {grade_level.get('year', 'N/A')}"
            if grade_level
            else "N/A"
        )
        body += (
            f"\n\nUser Profile:\nGrade Level: {grade_str}\n"
            f"Courses: {', '.join(user_profile.get('courses', [])) or 'N/A'}\n"
            f"Interests: {', '.join(user_profile.get('interests', [])) or 'N/A'}"
        )

    attachments = None
    if image and image.filename:
        if image.content_type not in ["image/png", "image/jpeg", "image/gif"]:
            raise HTTPException(status_code=400, detail="Invalid image format")

        content = image.file.read()
        if len(content) > 5 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="Image size exceeds 5MB")

        attachments = [{
            "filename": image.filename,
            "content": base64.b64encode(content).decode(),
        }]

    try:
        send_email(
            to=get_email_address(),
            subject=f"Website Feedback from {name or 'Anonymous'}",
            html_body=f"<pre style='font-family:sans-serif;white-space:pre-wrap'>{bleach.clean(body, tags=[], strip=True)}</pre>",
            plain_body=body,
            attachments=attachments,
        )
    except EmailConfigError:
        raise HTTPException(status_code=500, detail="Email not configured")
    except EmailSendError:
        raise HTTPException(status_code=500, detail="Failed to send email")


@router.post("/feedback")
async def feedback(
    request: Request,
    name: str = Form(...),
    email: EmailStr = Form(...),
    message: str = Form(...),
    image: UploadFile = File(None),
    current_user: Optional[str] = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db),
):
    try:
        db_user = db.query(models.User).filter(models.User.username == current_user).first()
        if not db_user:
            raise HTTPException(status_code=404, detail="User not found")
        user_profile = {
            "grade_level": db_user.grade_level,
            "courses": db_user.courses,
            "interests": db_user.interests,
        }
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error loading user profile: {e}")
        user_profile = None

    try:
        send_feedback_email(name, email, message, image, user_profile)
        return {"message": "Feedback sent successfully"}
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=500, detail="An error occurred while sending feedback")


@router.post("/rating")
async def submit_rating(rating_data: RatingData, current_user: str = Depends(auth.get_current_active_user), db: Session = Depends(get_db)):
    """
    Endpoint to handle controller rating submissions.
    Stores ratings in a JSON file for later analysis.
    """
    try:
        if rating_data.rating < 1 or rating_data.rating > 5:
            raise HTTPException(status_code=400, detail="Rating must be between 1 and 5")

        if rating_data.feedback:
            rating_data.feedback = bleach.clean(rating_data.feedback, tags=[], strip=True)
            if len(rating_data.feedback) > 1000:
                raise HTTPException(status_code=400, detail="Feedback must not exceed 1000 characters")

        db_user = db.query(models.User).filter(models.User.username == current_user).first()
        if not db_user:
            raise HTTPException(status_code=404, detail="User not found")

        rating_with_profile = {
            "rating": rating_data.rating,
            "feedback": rating_data.feedback,
            "page": rating_data.page,
            "timestamp": rating_data.timestamp,
            "user_profile": {
                "grade_level": db_user.grade_level,
                "courses": db_user.courses or [],
                "interests": db_user.interests or [],
            },
        }

        ratings_file = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ratings.json")

        ratings = []
        if os.path.exists(ratings_file):
            try:
                with open(ratings_file, "r") as f:
                    ratings = json.load(f)
            except json.JSONDecodeError:
                ratings = []

        ratings.append(rating_with_profile)

        with open(ratings_file, "w") as f:
            json.dump(ratings, f, indent=2)

        return {"message": "Rating submitted successfully", "status": "success"}

    except HTTPException:
        raise
    except Exception as e:
        print(f"Error saving rating: {e}")
        raise HTTPException(status_code=500, detail="An error occurred while saving the rating")
