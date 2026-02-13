# backend/models/models.py

from sqlalchemy import Column, Integer, String, JSON, Float, ForeignKey, Boolean, Text, DateTime, func, LargeBinary
from sqlalchemy.orm import relationship
from common.utils.database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    is_active = Column(Boolean, default=True)
    grade_level = Column(JSON, nullable=True)
    courses = Column(JSON, nullable=True)
    interests = Column(JSON, nullable=True)
    sessions = Column(JSON, nullable=True)
    current_streak = Column(Integer, default=0)
    last_login_date = Column(DateTime, nullable=True)
    total_streak_score = Column(Integer, default=0)
    journey_last_shown_at = Column(DateTime, nullable=True)
    journey_show_count = Column(Integer, default=0)
    score = Column(Integer, default=0)
    locked_lessons = Column(JSON, nullable=True)
    quiz_scores = Column(JSON, nullable=True)
    pinned_forums = Column(JSON, nullable=True, default=list)
    avatar_image = Column(LargeBinary, nullable=True)
    avatar_mime_type = Column(String, nullable=True)
    avatar_crop = Column(JSON, nullable=True)
    pinned_forums = Column(JSON, nullable=True, default=list)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)
    preferences = relationship("UserPreference", back_populates="user", uselist=False)
    ui_settings = relationship("UISettings", back_populates="user", uselist=False)
    quiz_answers = relationship("QuizAnswer", back_populates="user")

class UserPreference(Base):
    __tablename__ = "user_preference"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, ForeignKey("users.username"), unique=True, nullable=False, index=True)
    llm_type = Column(String, nullable=True, default="gpt-4o")
    llm_temperature = Column(Float, nullable=True, default=0.0)
    answering_mode = Column(String, nullable=True, default="result-only")

    # Notification preferences
    enable_quiz_reminders = Column(Boolean, default=True)
    quiz_reminder_frequency = Column(Integer, default=7)  # Days
    enable_course_reminders = Column(Boolean, default=True)
    course_reminder_frequency = Column(Integer, default=3)  # Days
    enable_community_notifications = Column(Boolean, default=True)

    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)
    
    user = relationship("User", back_populates="preferences")

class UISettings(Base):
    __tablename__ = "ui_settings"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, ForeignKey("users.username"), unique=True, nullable=False, index=True)
    theme_mode = Column(String, nullable=True, default="light")
    system_theme_sync = Column(Boolean, nullable=True, default=False)
    sound_enabled = Column(Boolean, nullable=True, default=True)
    high_contrast_mode = Column(Boolean, nullable=True, default=False)
    primary_color = Column(String, nullable=True, default="#007bff")
    background_color = Column(String, nullable=True, default="#ffffff")
    accent_color = Column(String, nullable=True, default="#ff6b6b")
    font_style = Column(String, nullable=True, default="sans-serif")
    font_size = Column(Float, nullable=True, default=1.0)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)
    
    user = relationship("User", back_populates="ui_settings")

class ChatMessage(Base):
    """
    Model for storing chat messages per user and session.
    Messages are organized by username, session_id, and mode.
    """
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, ForeignKey("users.username"), nullable=False, index=True)
    session_id = Column(String, nullable=False, index=True)
    mode = Column(String, nullable=False, index=True)
    message_type = Column(String, nullable=False)
    message_content = Column(Text, nullable=False)
    message_data = Column(JSON, nullable=True)
    llm_type = Column(String, nullable=True)
    llm_temperature = Column(Float, nullable=True)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=True)
    
    # Relationship to User
    user = relationship("User")

class QuizAnswer(Base):
    __tablename__ = "quiz_answers"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, ForeignKey("users.username"), nullable=False, index=True)
    course_slug = Column(String, nullable=False)
    question_id = Column(Integer, nullable=False)
    user_answer = Column(Integer, nullable=False)  # Index of selected option
    correct_answer = Column(Integer, nullable=False)  # Index of correct option
    score = Column(Integer, default=1)  # Score earned for this question (currently 1)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=True)

    user = relationship("User", back_populates="quiz_answers")

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String, primary_key=True, index=True)  # UUID or unique ID
    username = Column(String, ForeignKey("users.username"), nullable=False, index=True)
    type = Column(String, nullable=False)  # 'course', 'quiz', 'update', 'achievement', 'forum'
    title = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    time_ago = Column(String, nullable=False)  # e.g., "2 hours ago"
    unread = Column(Boolean, default=True)
    icon = Column(String, nullable=True)  # emoji icon
    course_slug = Column(String, nullable=True)  # for course-related notifications
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    # Relationship to User
    user = relationship("User")

class Forum(Base):
    __tablename__ = "forums"

    id = Column(String, primary_key=True, index=True)  # UUID or unique ID
    title = Column(String, nullable=False)
    content = Column(Text, nullable=False)
    author = Column(String, ForeignKey("users.username"), nullable=False, index=True)
    status = Column(String, nullable=False, default="pending")  # 'pending', 'approved', 'rejected', 'closed'
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    # Relationship to User
    user = relationship("User")

    # Relationship to Forum Messages
    messages = relationship("ForumMessage", back_populates="forum", cascade="all, delete-orphan")

class ForumMessage(Base):
    __tablename__ = "forum_messages"

    id = Column(String, primary_key=True, index=True)  # UUID or unique ID
    forum_id = Column(String, ForeignKey("forums.id"), nullable=False, index=True)
    author = Column(String, ForeignKey("users.username"), nullable=False, index=True)
    content = Column(Text, nullable=False)
    edited = Column(Boolean, default=False)
    edited_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    # Relationships
    user = relationship("User")
    forum = relationship("Forum", back_populates="messages")

class ContentFile(Base):
    __tablename__ = "content_files"

    id = Column(Integer, primary_key=True, index=True)
    content_id = Column(Integer, ForeignKey("contents.id"), nullable=False, index=True)
    filename = Column(String(255), nullable=False)
    file_data = Column(LargeBinary, nullable=False)  # Store file as binary data
    file_type = Column(String(50), nullable=False)  # 'image', 'video', 'document'
    file_size = Column(Integer, nullable=False)  # File size in bytes
    mime_type = Column(String(100), nullable=False)
    created_at = Column(DateTime, default=func.now(), nullable=False)

    # Relationships
    content = relationship("Content", back_populates="files")

class Content(Base):
    __tablename__ = "contents"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(100), nullable=False)  # Limited to 100 chars, but we'll enforce 50 in frontend
    content = Column(Text, nullable=False)
    type = Column(String(50), nullable=False)  # Content category/type
    author = Column(String, ForeignKey("users.username"), nullable=False, index=True)
    content_blocks = Column(Text, nullable=True)  # JSON string of content blocks
    status = Column(String(20), default="approved")  # pending, approved, rejected
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    # Relationships
    user = relationship("User")
    files = relationship("ContentFile", back_populates="content", cascade="all, delete-orphan")
    ratings = relationship("ContentRating", back_populates="content", cascade="all, delete-orphan")
    comments = relationship("ContentComment", back_populates="content", cascade="all, delete-orphan")

class ContentRating(Base):
    __tablename__ = "content_ratings"

    id = Column(Integer, primary_key=True, index=True)
    content_id = Column(Integer, ForeignKey("contents.id"), nullable=False, index=True)
    user_id = Column(String, ForeignKey("users.username"), nullable=False, index=True)
    rating = Column(Integer, nullable=False)  # 1-5 stars
    created_at = Column(DateTime, default=func.now(), nullable=False)

    # Relationships
    content = relationship("Content", back_populates="ratings")
    user = relationship("User")

class ContentComment(Base):
    __tablename__ = "content_comments"

    id = Column(Integer, primary_key=True, index=True)
    content_id = Column(Integer, ForeignKey("contents.id"), nullable=False, index=True)
    user_id = Column(String, ForeignKey("users.username"), nullable=False, index=True)
    comment = Column(Text, nullable=False)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    # Relationships
    content = relationship("Content", back_populates="comments")
    user = relationship("User")

