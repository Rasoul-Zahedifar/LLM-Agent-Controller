from fastapi import HTTPException, Request, Form, File, UploadFile, APIRouter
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

router = APIRouter()

class RatingData(BaseModel):
    rating: int
    feedback: Optional[str] = ""
    page: str
    timestamp: str

def send_feedback_email(name: str, email: str, message: str, image: UploadFile = None):
    # Sanitize inputs to prevent XSS
    name = bleach.clean(name, tags=[], strip=True)
    message = bleach.clean(message, tags=[], strip=True)

    # Validate input lengths
    if len(name) > 100:
        raise HTTPException(status_code=400, detail="Name must not exceed 100 characters")
    if len(message) > 1000:
        raise HTTPException(status_code=400, detail="Message must not exceed 1000 characters")

    sender_email = os.getenv("EMAIL_USERNAME")
    receiver_email = "foadhades@gmail.com"
    password = os.getenv("EMAIL_PASSWORD")

    if not sender_email or not password:
        raise HTTPException(status_code=500, detail="Email credentials not configured")

    msg = MIMEMultipart()
    msg['From'] = sender_email
    msg['To'] = receiver_email
    msg['Subject'] = f"Website Feedback from {name or 'Anonymous'}"

    body = f"Name: {name}\nEmail: {email}\nMessage: {message}"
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
async def feedback(request: Request, name: str = Form(...), email: EmailStr = Form(...), message: str = Form(...), image: UploadFile = File(None)):
    try:
        send_feedback_email(name, email, message, image)
        return {"message": "Feedback sent successfully"}
    except Exception:
        raise HTTPException(status_code=500, detail="An error occurred while sending feedback")

@router.post("/rating")
async def submit_rating(rating_data: RatingData):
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
        ratings.append({
            'rating': rating_data.rating,
            'feedback': rating_data.feedback,
            'page': rating_data.page,
            'timestamp': rating_data.timestamp
        })
        
        # Save ratings back to file
        with open(ratings_file, 'w') as f:
            json.dump(ratings, f, indent=2)
        
        return {"message": "Rating submitted successfully", "status": "success"}
    
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error saving rating: {e}")
        raise HTTPException(status_code=500, detail="An error occurred while saving the rating")