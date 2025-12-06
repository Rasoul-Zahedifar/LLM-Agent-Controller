# backend/models/models.py

from sqlalchemy import Column, Integer, String, JSON, Float, ForeignKey, Boolean, Text, DateTime, func
from sqlalchemy.orm import relationship
from common.utils.database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    grade_level = Column(JSON, nullable=True)
    courses = Column(JSON, nullable=True)
    interests = Column(JSON, nullable=True)
    sessions = Column(JSON, nullable=True)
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
