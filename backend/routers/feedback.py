from fastapi import HTTPException, Request, Form, File, UploadFile, APIRouter
from pydantic import EmailStr
import bleach
import os
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.mime.base import MIMEBase
from email import encoders
import smtplib

router = APIRouter()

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
    except Exception as e:
        raise HTTPException(status_code=500, detail="Failed to send email")

@router.post("/feedback")
async def feedback(request: Request, name: str = Form(...), email: EmailStr = Form(...), message: str = Form(...), image: UploadFile = File(None)):
    try:
        send_feedback_email(name, email, message, image)
        return {"message": "Feedback sent successfully"}
    except Exception:
        raise HTTPException(status_code=500, detail="An error occurred while sending feedback")