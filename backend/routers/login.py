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

    if not db_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Check if user is active BEFORE checking password
    if not db_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated. Please contact administrator.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not auth.verify_password(user.password, db_user.hashed_password):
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
def get_user_profile(db: Session = Depends(get_db), current_user: str = Depends(auth.get_current_active_user)):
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
    current_user: str = Depends(auth.get_current_active_user)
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


