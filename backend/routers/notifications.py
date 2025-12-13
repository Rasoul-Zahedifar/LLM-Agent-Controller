# backend/routers/notifications.py

from fastapi import APIRouter, HTTPException, Depends
import os
import json
import uuid
from datetime import datetime
import random
from sqlalchemy.orm import Session
from sqlalchemy import and_
from common.utils.database import get_db
from models import models, schemas
import common.utils.auth as auth

router = APIRouter()

def load_courses():
    courses_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'frontend/public/content/courses.json')
    if not os.path.exists(courses_path):
        raise FileNotFoundError(f"Courses file not found at {courses_path}")
    with open(courses_path, 'r') as f:
        courses = json.load(f)
    return courses

def create_default_notifications(db: Session, username: str):
    """Create default notifications for a new user"""
    courses = load_courses()
    active_courses = [c for c in courses if c.get('active', False)]
    notifications = []

    # Course notifications
    for course in active_courses[:3]:
        notifications.append(models.Notification(
            id=str(uuid.uuid4()),
            username=username,
            type="course",
            title=f"New Course Available: {course['title']}",
            message=f"The {course['title']} course is ready for study. Let's get started!",
            time_ago=f"{random.randint(1, 24)} hours ago",
            unread=True,
            icon="📚",
            course_slug=course['slug']
        ))

    # Quiz notifications
    notifications.extend([
        models.Notification(
            id=str(uuid.uuid4()),
            username=username,
            type="quiz",
            title="Quiz Time!",
            message="You haven't taken a quiz in 5 days. Test your knowledge and earn points!",
            time_ago=f"{random.randint(2, 7)} days ago",
            unread=True,
            icon="🧠"
        ),
        models.Notification(
            id=str(uuid.uuid4()),
            username=username,
            type="quiz",
            title="Weekly Quiz Available",
            message="Complete this week's quiz to maintain your study streak and rank!",
            time_ago=f"{random.randint(2, 7)} days ago",
            unread=True,
            icon="🎯"
        )
    ])

    # Update notifications
    for message in ["Scoring system has been improved", "New features added to chatbot"]:
        notifications.append(models.Notification(
            id=str(uuid.uuid4()),
            username=username,
            type="update",
            title="New Update",
            message=message,
            time_ago=f"{random.randint(1, 7)} days ago",
            unread=True,
            icon="✨"
        ))

    # Welcome notification
    notifications.append(models.Notification(
        id=str(uuid.uuid4()),
        username=username,
        type="achievement",
        title="Welcome!",
        message="Welcome to the Control Engineering Learning Platform!",
        time_ago="1 day ago",
        unread=True,
        icon="🎉"
    ))

    db.add_all(notifications)
    db.commit()

def get_user_notifications(db: Session, username: str):
    """Get all notifications for a user, ordered by created_at desc"""
    return db.query(models.Notification).filter(
        models.Notification.username == username
    ).order_by(models.Notification.created_at.desc()).all()

def format_time_ago(created_at):
    """Convert datetime to human readable time ago"""
    now = datetime.utcnow()
    diff = now - created_at

    if diff.days > 0:
        return f"{diff.days} days ago"
    elif diff.seconds // 3600 > 0:
        return f"{diff.seconds // 3600} hours ago"
    elif diff.seconds // 60 > 0:
        return f"{diff.seconds // 60} minutes ago"
    else:
        return "Just now"


@router.get("/notifications")
async def get_notifications(
    current_user: str = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    try:
        username = current_user  # get_current_user returns username string

        # Check if user has notifications, if not create default ones
        user_notifications = get_user_notifications(db, username)
        if not user_notifications:
            create_default_notifications(db, username)
            user_notifications = get_user_notifications(db, username)

        # Convert to response format
        notifications = []
        for notif in user_notifications:
            # Calculate time_ago from created_at if available, otherwise use stored time_ago
            if notif.created_at:
                time_display = format_time_ago(notif.created_at)
            else:
                time_display = notif.time_ago or "Recently"
            
            notifications.append({
                "id": notif.id,
                "type": notif.type,
                "title": notif.title,
                "message": notif.message,
                "time": time_display,
                "unread": notif.unread,
                "icon": notif.icon,
                "course_slug": notif.course_slug
            })

        unread_count = len([n for n in notifications if n['unread']])

        return {
            "notifications": notifications,
            "unread_count": unread_count,
            "total_count": len(notifications)
        }
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error in get_notifications: {str(e)}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail="An error occurred while fetching notifications")

@router.post("/notifications/{notification_id}/mark-read")
async def mark_notification_read(
    notification_id: str,
    current_user: str = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    try:
        username = current_user

        # Find notification by ID and username (security: user can only mark their own notifications)
        notification = db.query(models.Notification).filter(
            and_(
                models.Notification.id == notification_id,
                models.Notification.username == username
            )
        ).first()
        
        if not notification:
            raise HTTPException(status_code=404, detail="Notification not found")

        # Mark as read
        notification.unread = False
        notification.updated_at = datetime.utcnow()
        db.commit()

        return {"success": True, "message": f"Notification {notification_id} marked as read"}
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error in mark_notification_read: {str(e)}")
        db.rollback()
        raise HTTPException(status_code=500, detail="An error occurred while marking notification as read")

@router.post("/notifications/mark-all-read")
async def mark_all_notifications_read(
    current_user: str = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    try:
        username = current_user

        # Mark all notifications as read for this user
        db.query(models.Notification).filter(
            models.Notification.username == username
        ).update({"unread": False, "updated_at": datetime.utcnow()})

        db.commit()

        return {"success": True, "message": "All notifications marked as read"}
    except Exception as e:
        print(f"Error in mark_all_notifications_read: {str(e)}")
        db.rollback()
        raise HTTPException(status_code=500, detail="An error occurred while marking all notifications as read")


@router.get("/settings")
async def get_notification_settings(
    current_user: str = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    try:
        username = current_user

        settings = db.query(models.NotificationSettings).filter(
            models.NotificationSettings.username == username
        ).first()

        if not settings:
            settings = models.NotificationSettings(username=username)
            db.add(settings)
            db.commit()
            db.refresh(settings)

        return {
            "enable_course_reminders": settings.enable_course_reminders,
            "enable_quiz_reminders": settings.enable_quiz_reminders,
            "enable_achievement_notifications": settings.enable_achievement_notifications,
            "enable_system_updates": settings.enable_system_updates,
            "course_reminder_frequency": settings.course_reminder_frequency,
            "quiz_reminder_frequency": settings.quiz_reminder_frequency,
            "max_daily_notifications": settings.max_daily_notifications
        }
    except Exception as e:
        print(f"Error in get_notification_settings: {str(e)}")
        raise HTTPException(status_code=500, detail="An error occurred while fetching settings")

@router.put("/settings")
async def update_notification_settings(
    settings_update: schemas.NotificationSettingsUpdate,
    current_user: str = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    try:
        username = current_user

        settings = db.query(models.NotificationSettings).filter(
            models.NotificationSettings.username == username
        ).first()

        if not settings:
            settings = models.NotificationSettings(username=username)
            db.add(settings)

        # Update settings
        for field, value in settings_update.dict(exclude_unset=True).items():
            setattr(settings, field, value)

        settings.updated_at = datetime.utcnow()
        db.commit()
        db.refresh(settings)

        return {"success": True, "settings": settings}
    except Exception as e:
        print(f"Error in update_notification_settings: {str(e)}")
        db.rollback()
        raise HTTPException(status_code=500, detail="An error occurred while updating settings")
