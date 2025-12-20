# backend/routers/login.py

from fastapi import APIRouter, HTTPException, Depends, HTTPException, status
from sqlalchemy.orm import Session
from common.utils.database import engine, get_db, Base
import models.schemas as schemas
import models.models as models
import common.utils.auth as auth
from datetime import timedelta, datetime, date
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import secrets
from typing import Dict, Any

router = APIRouter()
security = HTTPBearer()

Base.metadata.create_all(bind=engine)

def get_current_admin(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """Verify admin token"""
    token = credentials.credentials
    # For now, just check if token exists (in production, validate properly)
    if not token or len(token) < 10:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid admin token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return token


@router.post("/register", response_model=schemas.User)
def register(user: schemas.UserCreate, db: Session = Depends(get_db)):
    db_user = db.query(models.User).filter(models.User.username == user.username).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Username already registered")

    hashed_password = auth.get_password_hash(user.password)
    new_user = models.User(username=user.username, hashed_password=hashed_password)

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return new_user


@router.post("/login", response_model=schemas.Token)
def login(user: schemas.UserCreate, db: Session = Depends(get_db)):
    db_user = db.query(models.User).filter(models.User.username == user.username).first()

    if not db_user or not auth.verify_password(user.password, db_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token_expires = timedelta(minutes=auth.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = auth.create_access_token(
        data={"sub": user.username},
        expires_delta=access_token_expires
    )

    return {"access_token": access_token, "token_type": "bearer"}


@router.get("/user/profile")
def get_user_profile(db: Session = Depends(get_db), current_user: str = Depends(auth.get_current_user)):
    db_user = db.query(models.User).filter(models.User.username == current_user).first()
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")

    # Get user preferences
    db_prefs = db.query(models.UserPreference).filter(models.UserPreference.username == current_user).first()

    # Create response with preferences merged
    user_data = {
        "id": db_user.id,
        "username": db_user.username,
        "grade_level": db_user.grade_level,
        "courses": db_user.courses,
        "interests": db_user.interests,
        "enable_quiz_reminders": db_prefs.enable_quiz_reminders if db_prefs else True,
        "quiz_reminder_frequency": db_prefs.quiz_reminder_frequency if db_prefs else 7,
        "enable_course_reminders": db_prefs.enable_course_reminders if db_prefs else True,
        "course_reminder_frequency": db_prefs.course_reminder_frequency if db_prefs else 3,
        "enable_community_notifications": db_prefs.enable_community_notifications if db_prefs else True,
    }

    return user_data


@router.put("/user/profile")
def update_user_profile(
    profile_update: schemas.UserProfileUpdate,
    db: Session = Depends(get_db),
    current_user: str = Depends(auth.get_current_user)
):
    db_user = db.query(models.User).filter(models.User.username == current_user).first()
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")

    # Update user basic info
    if profile_update.grade_level is not None:
        db_user.grade_level = profile_update.grade_level
    if profile_update.courses is not None:
        db_user.courses = profile_update.courses
    if profile_update.interests is not None:
        db_user.interests = profile_update.interests

    # Update or create user preferences
    db_prefs = db.query(models.UserPreference).filter(models.UserPreference.username == current_user).first()
    if not db_prefs:
        # Create new preferences if they don't exist
        db_prefs = models.UserPreference(username=current_user)

    if profile_update.enable_quiz_reminders is not None:
        db_prefs.enable_quiz_reminders = profile_update.enable_quiz_reminders
    if profile_update.quiz_reminder_frequency is not None:
        db_prefs.quiz_reminder_frequency = profile_update.quiz_reminder_frequency
    if profile_update.enable_course_reminders is not None:
        db_prefs.enable_course_reminders = profile_update.enable_course_reminders
    if profile_update.course_reminder_frequency is not None:
        db_prefs.course_reminder_frequency = profile_update.course_reminder_frequency
    if profile_update.enable_community_notifications is not None:
        db_prefs.enable_community_notifications = profile_update.enable_community_notifications

    if not db_prefs.id:
        db.add(db_prefs)

    db.commit()
    db.refresh(db_user)

    # Return updated user data with preferences
    user_data = {
        "id": db_user.id,
        "username": db_user.username,
        "grade_level": db_user.grade_level,
        "courses": db_user.courses,
        "interests": db_user.interests,
        "enable_quiz_reminders": db_prefs.enable_quiz_reminders,
        "quiz_reminder_frequency": db_prefs.quiz_reminder_frequency,
        "enable_course_reminders": db_prefs.enable_course_reminders,
        "course_reminder_frequency": db_prefs.course_reminder_frequency,
        "enable_community_notifications": db_prefs.enable_community_notifications,
    }

    return user_data


@router.post("/journey/check")
def check_journey_popup(
    db: Session = Depends(get_db),
    current_user: str = Depends(auth.get_current_user)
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


@router.post("/admin/login")
def admin_login(request: dict):
    """Admin login with password"""
    # Simple admin password check - in production, use proper authentication
    ADMIN_PASSWORD = "admin123"  # Change this in production
    password = request.get("password")

    if password == ADMIN_PASSWORD:
        # Create a simple admin token (in production, use JWT)
        import secrets
        admin_token = secrets.token_hex(32)
        return {"admin_token": admin_token, "message": "Admin login successful"}
    else:
        raise HTTPException(status_code=401, detail="Invalid admin password")


@router.get("/admin/stats")
def get_admin_stats(
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Get admin statistics"""
    try:
        user_count = db.query(models.User).count()
        return {"user_count": user_count}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error: {str(e)}")


@router.get("/admin/users")
def get_all_users(
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Get all users for admin"""
    try:
        users = db.query(models.User).all()
        return [
            {
                "id": user.id,
                "username": user.username,
                "grade_level": user.grade_level,
                "courses": user.courses,
                "created_at": user.created_at
            }
            for user in users
        ]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error: {str(e)}")


@router.get("/journey/progress")
def get_journey_progress(
    current_user: str = Depends(auth.get_current_user),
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


@router.put("/journey/progress")
def update_journey_progress(
    progress: Dict[str, Any],
    current_user: str = Depends(auth.get_current_user),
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
