# backend/routers/notifications.py

from fastapi import APIRouter, HTTPException, Depends, status
import os
import json
import uuid
from datetime import datetime, date, timedelta
import random
from typing import Optional
from sqlalchemy.orm import Session
from sqlalchemy import and_
from common.utils.database import get_db
from models import models, schemas
import common.utils.auth as auth
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

router = APIRouter()
security = HTTPBearer()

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

def load_courses():
    courses_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'frontend/public/content/courses.json')
    if not os.path.exists(courses_path):
        raise FileNotFoundError(f"Courses file not found at {courses_path}")
    with open(courses_path, 'r') as f:
        courses = json.load(f)
    return courses


def ensure_study_and_quiz_reminders(db: Session, username: str):
    """
    Create dynamic study / quiz / journey reminders based on user activity.
    Called each time notifications are fetched.
    """
    today = date.today()
    today_start = datetime.combine(today, datetime.min.time())

    user = db.query(models.User).filter(models.User.username == username).first()
    if not user:
        return

    # Get user preferences for notification settings
    preferences = db.query(models.UserPreference).filter(
        models.UserPreference.username == username
    ).first()

    # If no preferences exist, create default ones
    if not preferences:
        preferences = models.UserPreference(username=username)
        db.add(preferences)
        db.commit()
        db.refresh(preferences)

    # --- Quiz reminder: based on last quiz answer ---
    if preferences.enable_quiz_reminders:
        last_quiz = db.query(models.QuizAnswer).filter(
            models.QuizAnswer.username == username
        ).order_by(models.QuizAnswer.created_at.desc()).first()

        days_since_quiz = None
        if last_quiz:
            days_since_quiz = (datetime.utcnow().date() - last_quiz.created_at.date()).days
        else:
            # Never taken a quiz → treat as "very long time"
            days_since_quiz = preferences.quiz_reminder_frequency

        if days_since_quiz >= preferences.quiz_reminder_frequency:
            # Check when the last quiz reminder was sent
            last_quiz_reminder = db.query(models.Notification).filter(
                models.Notification.username == username,
                models.Notification.type == "quiz_reminder"
            ).order_by(models.Notification.created_at.desc()).first()

            should_create_reminder = True
            if last_quiz_reminder:
                days_since_last_reminder = (datetime.utcnow().date() - last_quiz_reminder.created_at.date()).days
                # Only create if enough days have passed since last reminder
                should_create_reminder = days_since_last_reminder >= preferences.quiz_reminder_frequency

            if should_create_reminder:
                # Different message for new users vs returning users
                if last_quiz:
                    # User has taken quizzes before - regular reminder
                    quiz_message = (
                        "You haven't taken a quiz "
                        f"{'today' if days_since_quiz == 0 else f'in {days_since_quiz} days'}. "
                        "Jump back into practice and keep your streak alive!"
                    )
                else:
                    # New user - introduction message
                    quiz_message = (
                        "Discover our interactive quiz system! "
                        "Test your knowledge and unlock new lessons in your learning journey."
                    )
                quiz_notif = models.Notification(
                    id=str(uuid.uuid4()),
                    username=username,
                    type="quiz_reminder",
                    title="Quiz Reminder",
                    message=quiz_message,
                    time_ago="Just now",
                    unread=True,
                    icon="🧠",
                    course_slug="education"
                )
                db.add(quiz_notif)

    # --- Study / journey reminder: encourage continuing the guided path ---
    if preferences.enable_course_reminders:
        # Check when the last journey reminder was sent
        last_journey_reminder = db.query(models.Notification).filter(
            models.Notification.username == username,
            models.Notification.type == "journey_reminder"
        ).order_by(models.Notification.created_at.desc()).first()

        should_create_reminder = True
        if last_journey_reminder:
            days_since_last_reminder = (datetime.utcnow().date() - last_journey_reminder.created_at.date()).days
            # Only create if enough days have passed since last reminder
            should_create_reminder = days_since_last_reminder >= preferences.course_reminder_frequency
        # If no reminder sent before, send introduction for new users

        if should_create_reminder:
                # Different message for new users vs returning users
                if user.journey_show_count > 0:
                    # User has started journey before - regular reminder
                    journey_message = (
                        "Your guided learning journey has new content waiting. "
                        "Jump back in and continue with your next lesson!"
                    )
                else:
                    # New user - introduction message
                    journey_message = (
                        "Start your personalized learning journey! "
                        "Explore interactive lessons and unlock new knowledge step by step."
                    )
                journey_notif = models.Notification(
                    id=str(uuid.uuid4()),
                    username=username,
                    type="journey_reminder",
                    title="Study Reminder",
                    message=journey_message,
                    time_ago="Just now",
                    unread=True,
                    icon="📚",
                    course_slug="journey"
                )
                db.add(journey_notif)

    db.commit()

def get_user_notifications(db: Session, username: str):
    """Get all notifications for a user, ordered by created_at desc"""
    return db.query(models.Notification).filter(
        models.Notification.username == username
    ).order_by(models.Notification.created_at.desc()).all()

def update_user_streak(db: Session, username: str):
    """Update user streak and return earned points (0 if no streak earned)"""
    today = date.today()

    # Get user
    user = db.query(models.User).filter(models.User.username == username).first()
    if not user:
        return 0

    # Ensure streak fields are initialized
    if user.current_streak is None:
        user.current_streak = 0
    if user.total_streak_score is None:
        user.total_streak_score = 0

    # Check if user logged in today
    if user.last_login_date and user.last_login_date.date() == today:
        return 0  # Already logged in today

    # Check if streak continues or breaks
    if user.last_login_date and (today - user.last_login_date.date()).days == 1:
        # Consecutive day - increase streak
        user.current_streak += 1
        earned_points = user.current_streak * 5  # 5, 10, 15, ... points
    else:
        # Streak broken or first day - reset to 1
        user.current_streak = 1
        earned_points = 5

    # Cap streak at 10 days
    if user.current_streak > 10:
        user.current_streak = 10
        earned_points = 50  # Max 10 days = 50 points

    # Update records
    user.last_login_date = datetime.combine(today, datetime.min.time())
    user.total_streak_score += earned_points
    if user.score is None:
        user.score = 0
    user.score += earned_points
    user.updated_at = datetime.utcnow()

    # Calculate next day's reward
    next_day_streak = min(user.current_streak + 1, 10)
    next_day_points = next_day_streak * 5

    # Create notification with motivation for tomorrow
    notification = models.Notification(
        id=str(uuid.uuid4()),
        username=username,
        type="streak",
        title="🔥 Streak Bonus!",
        message=(
            f"You earned {earned_points} points for your {user.current_streak} day streak! "
            f"Come back tomorrow for {next_day_points} more points!"
        ),
        time_ago="Just now",
        unread=True,
        icon="🔥"
    )
    db.add(notification)
    print(f"Created streak notification for user {username}: {earned_points} points, {user.current_streak} day streak")

    db.commit()
    return earned_points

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

        # Update streak on login (this will create notifications if streak earned)
        update_user_streak(db, username)

        # Create dynamic study / quiz / journey reminders
        ensure_study_and_quiz_reminders(db, username)

        # Get user notifications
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


@router.post("/admin/send-update")
def send_update_to_all_users(
    request: schemas.AdminNotificationRequest,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Send update notification to all users"""
    try:
        users = db.query(models.User).all()
        created_count = 0

        for user in users:
            notification_id = str(uuid.uuid4())
            notification = models.Notification(
                id=notification_id,
                username=user.username,
                type="update",
                title=request.title,
                message=request.message,
                time_ago="Just now",
                unread=True,
                icon=request.icon,
                course_slug=request.course_slug
            )
            db.add(notification)
            created_count += 1

        db.commit()
        return {"success": True, "users_notified": len(users), "created": created_count}

    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error: {str(e)}")



