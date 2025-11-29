# backend/routers/feedback.py

from fastapi import HTTPException, Request, Form, File, UploadFile, APIRouter, Depends
from pydantic import EmailStr, BaseModel
from typing import Optional
import bleach
import os
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.mime.base import MIMEBase
from email import encoders
import smtplib
import json
from sqlalchemy.orm import Session
import common.utils.auth as auth
from common.utils.database import get_db
import models.models as models

router = APIRouter()

class RatingData(BaseModel):
    rating: int
    feedback: Optional[str] = ""
    page: str
    timestamp: str

def send_feedback_email(name: str, email: str, message: str, image: UploadFile = None, user_profile: Optional[dict] = None):
    # Sanitize inputs to prevent XSS
    name = bleach.clean(name, tags=[], strip=True)
    message = bleach.clean(message, tags=[], strip=True)

    # Validate input lengths
    if len(name) > 100:
        raise HTTPException(status_code=400, detail="Name must not exceed 100 characters")
    if len(message) > 1000:
        raise HTTPException(status_code=400, detail="Message must not exceed 1000 characters")

    sender_email = os.getenv("EMAIL_SENDER_USERNAME")
    password = os.getenv("EMAIL_SENDER_PASSWORD")
    receiver_email = os.getenv("EMAIL_RECEIVER_USERNAME")

    if not sender_email or not password:
        raise HTTPException(status_code=500, detail="Email credentials not configured")

    msg = MIMEMultipart()
    msg['From'] = sender_email
    msg['To'] = receiver_email
    msg['Subject'] = f"Website Feedback from {name or 'Anonymous'}"

    body = f"Name: {name}\nEmail: {email}\nMessage: {message}"
    if user_profile:
        grade_level = user_profile.get('grade_level')
        grade_str = f"{grade_level.get('label', 'N/A')} year {grade_level.get('year', 'N/A')}" if grade_level else 'N/A'
        body += f"\n\nUser Profile:\nGrade Level: {grade_str}\nCourses: {', '.join(user_profile.get('courses', [])) or 'N/A'}\nInterests: {', '.join(user_profile.get('interests', [])) or 'N/A'}"
    msg.attach(MIMEText(body, 'plain'))

    # Handle image attachment
    if image:
        if image.content_type not in ['image/png', 'image/jpeg', 'image/gif']:
            raise HTTPException(status_code=400, detail="Invalid image format")
        if image.size > 5 * 1024 * 1024:  # 5MB limit
            raise HTTPException(status_code=400, detail="Image size exceeds 5MB")

        part = MIMEBase('application', 'octet-stream')
        part.set_payload(image.file.read())
        encoders.encode_base64(part)
        part.add_header(
            'Content-Disposition',
            f'attachment; filename={image.filename}'
        )
        msg.attach(part)

    try:
        with smtplib.SMTP_SSL(os.getenv("EMAIL_HOST", "smtp.gmail.com"), int(os.getenv("EMAIL_PORT", 465))) as server:
            server.login(sender_email, password)
            server.sendmail(sender_email, receiver_email, msg.as_string())
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to send email")

@router.post("/feedback")
async def feedback(request: Request, name: str = Form(...), email: EmailStr = Form(...), message: str = Form(...), image: UploadFile = File(None), current_user: Optional[str] = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    try:
        db_user = db.query(models.User).filter(models.User.username == current_user).first()
        if not db_user:
            raise HTTPException(status_code=404, detail="User not found")
        user_profile = {
            "grade_level": db_user.grade_level,
            "courses": db_user.courses,
            "interests": db_user.interests
        }
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error loading user profile: {e}")
        user_profile = None  # Fallback to no profile if error
    
    try:
        send_feedback_email(name, email, message, image, user_profile)
        return {"message": "Feedback sent successfully"}
    except Exception:
        raise HTTPException(status_code=500, detail="An error occurred while sending feedback")

@router.post("/rating")
async def submit_rating(rating_data: RatingData, current_user: str = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    """
    Endpoint to handle controller rating submissions.
    Stores ratings in a JSON file for later analysis.
    """
    try:
        # Validate rating value
        if rating_data.rating < 1 or rating_data.rating > 5:
            raise HTTPException(status_code=400, detail="Rating must be between 1 and 5")
        
        # Sanitize feedback text
        if rating_data.feedback:
            rating_data.feedback = bleach.clean(rating_data.feedback, tags=[], strip=True)
            if len(rating_data.feedback) > 1000:
                raise HTTPException(status_code=400, detail="Feedback must not exceed 1000 characters")
        
        db_user = db.query(models.User).filter(models.User.username == current_user).first()
        if not db_user:
            raise HTTPException(status_code=404, detail="User not found")
        
        rating_with_profile = {
            'rating': rating_data.rating,
            'feedback': rating_data.feedback,
            'page': rating_data.page,
            'timestamp': rating_data.timestamp,
            'user_profile': {
                'grade_level': db_user.grade_level,
                'courses': db_user.courses or [],
                'interests': db_user.interests or []
            }
        }
        
        # Define the ratings file path
        ratings_file = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ratings.json')
        
        # Load existing ratings or create new list
        ratings = []
        if os.path.exists(ratings_file):
            try:
                with open(ratings_file, 'r') as f:
                    ratings = json.load(f)
            except json.JSONDecodeError:
                ratings = []
        
        # Add new rating
        ratings.append(rating_with_profile)
        
        # Save ratings back to file
        with open(ratings_file, 'w') as f:
            json.dump(ratings, f, indent=2)
        
        return {"message": "Rating submitted successfully", "status": "success"}
    
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error saving rating: {e}")
        raise HTTPException(status_code=500, detail="An error occurred while saving the rating")