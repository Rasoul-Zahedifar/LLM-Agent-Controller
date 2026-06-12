# backend/routers/login.py

from fastapi import APIRouter, HTTPException, Depends, status, UploadFile, File, Response, Form 
from sqlalchemy.orm import Session 
from sqlalchemy import text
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


def migrate_users_table():
    """Ensure users table has role/pin columns."""
    try:
        with engine.begin() as conn:
            table_exists = conn.execute(
                text("SELECT name FROM sqlite_master WHERE type='table' AND name='users'")
            ).fetchone()
            if not table_exists:
                return

            columns = conn.execute(text("PRAGMA table_info(users)")).fetchall()
            column_names = {row[1] for row in columns}
            if "is_teacher" not in column_names:
                conn.execute(text("ALTER TABLE users ADD COLUMN is_teacher BOOLEAN DEFAULT 0"))
                conn.execute(text("UPDATE users SET is_teacher = 0 WHERE is_teacher IS NULL"))
            if "pinned_courses" not in column_names:
                conn.execute(text("ALTER TABLE users ADD COLUMN pinned_courses JSON DEFAULT '[]'"))
                conn.execute(text("UPDATE users SET pinned_courses = '[]' WHERE pinned_courses IS NULL"))
            if "avatar_3d_male" not in column_names:
                conn.execute(text("ALTER TABLE users ADD COLUMN avatar_3d_male TEXT DEFAULT 'male_avatar_num1'"))
            if "avatar_3d_female" not in column_names:
                conn.execute(text("ALTER TABLE users ADD COLUMN avatar_3d_female TEXT DEFAULT 'female_avatar_num1'"))
    except Exception as exc:
        print(f"⚠️ Failed to migrate users role/pin columns: {exc}")


migrate_users_table()


def _normalize_string_list(value):
    if isinstance(value, list):
        normalized = []
        seen = set()
        for item in value:
            text = str(item or '').strip()
            if not text:
                continue
            key = text.lower()
            if key in seen:
                continue
            seen.add(key)
            normalized.append(text)
        return normalized
    return []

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
        "is_teacher": bool(db_user.is_teacher),
        "pinned_courses": _normalize_string_list(db_user.pinned_courses),
        "grade_level": db_user.grade_level,
        "courses": db_user.courses,
        "interests": db_user.interests,
        "avatar_3d_male": db_user.avatar_3d_male or "male_avatar_num1",
        "avatar_3d_female": db_user.avatar_3d_female or "female_avatar_num1",
        "enable_quiz_reminders": db_prefs.enable_quiz_reminders if db_prefs else True,
        "quiz_reminder_frequency": db_prefs.quiz_reminder_frequency if db_prefs else 7,
        "enable_course_reminders": db_prefs.enable_course_reminders if db_prefs else True,
        "course_reminder_frequency": db_prefs.course_reminder_frequency if db_prefs else 3,
        "enable_community_notifications": db_prefs.enable_community_notifications if db_prefs else True,
        "created_at": db_user.created_at.isoformat() if db_user.created_at else None,
        "has_avatar": bool(db_user.avatar_image),
        "score": db_user.score or 0,
        "current_streak": db_user.current_streak or 0,
    }

    return user_data


@router.post("/user/change-password")
def change_user_password(
    payload: schemas.PasswordChangeRequest,
    db: Session = Depends(get_db),
    current_user: str = Depends(auth.get_current_active_user),
):
    if len(payload.new_password) < 4:
        raise HTTPException(status_code=400, detail="New password must be at least 4 characters")

    db_user = db.query(models.User).filter(models.User.username == current_user).first()
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")

    if not auth.verify_password(payload.current_password, db_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect")

    db_user.hashed_password = auth.get_password_hash(payload.new_password)
    db.commit()

    return {"message": "Password updated successfully"}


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
    if profile_update.pinned_courses is not None:
        db_user.pinned_courses = _normalize_string_list(profile_update.pinned_courses)
    if profile_update.avatar_3d_male is not None:
        db_user.avatar_3d_male = profile_update.avatar_3d_male
    if profile_update.avatar_3d_female is not None:
        db_user.avatar_3d_female = profile_update.avatar_3d_female
    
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
        "is_teacher": bool(db_user.is_teacher),
        "pinned_courses": _normalize_string_list(db_user.pinned_courses),
        "grade_level": db_user.grade_level,
        "courses": db_user.courses,
        "interests": db_user.interests,
        "avatar_3d_male": db_user.avatar_3d_male or "male_avatar_num1",
        "avatar_3d_female": db_user.avatar_3d_female or "female_avatar_num1",
        "enable_quiz_reminders": db_prefs.enable_quiz_reminders,
        "quiz_reminder_frequency": db_prefs.quiz_reminder_frequency,
        "enable_course_reminders": db_prefs.enable_course_reminders,
        "course_reminder_frequency": db_prefs.course_reminder_frequency,
        "enable_community_notifications": db_prefs.enable_community_notifications,
        "created_at": db_user.created_at.isoformat() if db_user.created_at else None,
        "has_avatar": bool(db_user.avatar_image),
        "score": db_user.score or 0,
        "current_streak": db_user.current_streak or 0,
    }

    return user_data
    

MAX_AVATAR_SIZE = 5 * 1024 * 1024  # 5MB
ALLOWED_AVATAR_TYPES = {"image/png", "image/jpeg", "image/gif"}


@router.post("/user/avatar")
async def upload_user_avatar(
    file: UploadFile = File(...),
    scale: float = Form(1.0),
    offset_x: float = Form(0),
    offset_y: float = Form(0),
    db: Session = Depends(get_db),
    current_user: str = Depends(auth.get_current_active_user),
):
    if file.content_type not in ALLOWED_AVATAR_TYPES:
        raise HTTPException(status_code=400, detail="Unsupported image type")

    content = await file.read()
    if len(content) > MAX_AVATAR_SIZE:
        raise HTTPException(status_code=400, detail="Image too large")

    db_user = db.query(models.User).filter(models.User.username == current_user).first()
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")

    db_user.avatar_image = content
    db_user.avatar_mime_type = file.content_type
    db_user.avatar_crop = {
        "scale": float(scale),
        "offsetX": float(offset_x),
        "offsetY": float(offset_y),
    }
    db.commit()

    return {"success": True}


@router.get("/user/avatar")
def get_user_avatar(
    db: Session = Depends(get_db),
    current_user: str = Depends(auth.get_current_active_user),
):
    db_user = db.query(models.User).filter(models.User.username == current_user).first()
    if not db_user or not db_user.avatar_image:
        # No avatar yet - return empty 204 to avoid noisy 404 logs
        return Response(status_code=status.HTTP_204_NO_CONTENT)

    media_type = db_user.avatar_mime_type or "image/png"
    headers: dict[str, str] = {}
    if db_user.avatar_crop:
        try:
            crop = db_user.avatar_crop or {}
            headers["X-Avatar-Scale"] = str(crop.get("scale", 1.0))
            headers["X-Avatar-Offset-X"] = str(crop.get("offsetX", 0.0))
            headers["X-Avatar-Offset-Y"] = str(crop.get("offsetY", 0.0))
        except Exception:
            pass

    # Expose custom headers so frontend (different origin) can read them
    expose_headers = [
        "X-Avatar-Scale",
        "X-Avatar-Offset-X",
        "X-Avatar-Offset-Y",
    ]
    headers["Access-Control-Expose-Headers"] = ", ".join(expose_headers)

    return Response(content=db_user.avatar_image, media_type=media_type, headers=headers)


@router.delete("/user/avatar")
def delete_user_avatar(
    db: Session = Depends(get_db),
    current_user: str = Depends(auth.get_current_active_user),
):
    db_user = db.query(models.User).filter(models.User.username == current_user).first()
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")

    db_user.avatar_image = None
    db_user.avatar_mime_type = None
    db_user.avatar_crop = None
    db.commit()

    return {"success": True}


@router.get("/users/{username}/avatar")
def get_public_user_avatar(
    username: str,
    db: Session = Depends(get_db),
):
    db_user = db.query(models.User).filter(models.User.username == username).first()
    if not db_user or not db_user.avatar_image:
        # No avatar yet - return empty 204 to avoid noisy 404 logs
        return Response(status_code=status.HTTP_204_NO_CONTENT)

    media_type = db_user.avatar_mime_type or "image/png"
    headers: dict[str, str] = {}
    if db_user.avatar_crop:
        try:
            crop = db_user.avatar_crop or {}
            headers["X-Avatar-Scale"] = str(crop.get("scale", 1.0))
            headers["X-Avatar-Offset-X"] = str(crop.get("offsetX", 0.0))
            headers["X-Avatar-Offset-Y"] = str(crop.get("offsetY", 0.0))
        except Exception:
            pass

    expose_headers = [
        "X-Avatar-Scale",
        "X-Avatar-Offset-X",
        "X-Avatar-Offset-Y",
    ]
    headers["Access-Control-Expose-Headers"] = ", ".join(expose_headers)

    return Response(content=db_user.avatar_image, media_type=media_type, headers=headers)
