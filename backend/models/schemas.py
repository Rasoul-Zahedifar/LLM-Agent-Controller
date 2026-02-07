# backend/models/schemas.py

from langchain_openai import ChatOpenAI
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from typing_extensions import TypedDict

class ChatQuery(BaseModel):
    query: str
    history: list[dict]
    current_page: str
    page_data: dict

class CourseQuery(BaseModel):
    query: str

class UserBase(BaseModel):
    username: str

class UserCreate(UserBase):
    password: str

class User(UserBase):
    id: int
    grade_level: Optional[Dict[str, Any]] = None
    courses: Optional[List[str]] = None
    interests: Optional[List[str]] = None
    enable_quiz_reminders: Optional[bool] = True
    quiz_reminder_frequency: Optional[int] = 7
    enable_course_reminders: Optional[bool] = True
    course_reminder_frequency: Optional[int] = 3
    enable_community_notifications: Optional[bool] = True
    pinned_forums: Optional[List[str]] = None

    class Config:
        from_attributes = True

class UserProfileUpdate(BaseModel):
    grade_level: Optional[Dict[str, Any]] = None
    courses: Optional[List[str]] = None
    interests: Optional[List[str]] = None
    enable_quiz_reminders: Optional[bool] = None
    quiz_reminder_frequency: Optional[int] = None
    enable_course_reminders: Optional[bool] = None
    course_reminder_frequency: Optional[int] = None
    enable_community_notifications: Optional[bool] = None
    locked_lessons: Optional[Dict[str, bool]] = None
    quiz_scores: Optional[Dict[str, Any]] = None
    pinned_forums: Optional[List[str]] = None

class Token(BaseModel):
    access_token: str
    token_type: str

class GraphContext(TypedDict):
    username: str
    session_id: str
    llm_instance: ChatOpenAI

class UserPreferenceBase(BaseModel):
    llm_type: Optional[str] = "gpt-4o"
    llm_temperature: Optional[float] = 0.0
    answering_mode: Optional[str] = "result-only"
    enable_quiz_reminders: Optional[bool] = True
    quiz_reminder_frequency: Optional[int] = 7
    enable_course_reminders: Optional[bool] = True
    course_reminder_frequency: Optional[int] = 3
    enable_community_notifications: Optional[bool] = True

class UserPreferenceCreate(UserPreferenceBase):
    pass

class UserPreferenceUpdate(BaseModel):
    llm_type: Optional[str] = None
    llm_temperature: Optional[float] = None
    answering_mode: Optional[str] = None
    enable_quiz_reminders: Optional[bool] = None
    quiz_reminder_frequency: Optional[int] = None
    enable_course_reminders: Optional[bool] = None
    course_reminder_frequency: Optional[int] = None
    enable_community_notifications: Optional[bool] = None

class UserPreference(UserPreferenceBase):
    id: int
    username: str

    class Config:
        from_attributes = True

class UISettingsBase(BaseModel):
    theme_mode: Optional[str] = "light"
    system_theme_sync: Optional[bool] = False
    sound_enabled: Optional[bool] = True
    high_contrast_mode: Optional[bool] = False
    primary_color: Optional[str] = "#007bff"
    background_color: Optional[str] = "#ffffff"
    accent_color: Optional[str] = "#ff6b6b"
    font_style: Optional[str] = "sans-serif"
    font_size: Optional[float] = 1.0

class UISettingsCreate(UISettingsBase):
    pass

class UISettingsUpdate(BaseModel):
    theme_mode: Optional[str] = None
    system_theme_sync: Optional[bool] = None
    sound_enabled: Optional[bool] = None
    high_contrast_mode: Optional[bool] = None
    primary_color: Optional[str] = None
    background_color: Optional[str] = None
    accent_color: Optional[str] = None
    font_style: Optional[str] = None
    font_size: Optional[float] = None

class UISettings(UISettingsBase):
    id: int
    username: str

    class Config:
        from_attributes = True

class GradeAnswerData(BaseModel):
    course_slug: str
    question_id: int
    user_answer: int
    correct_answer: int
    score: int = 1

class GradeAnswersBatch(BaseModel):
    answers: List[GradeAnswerData]

class NotificationBase(BaseModel):
    type: str
    title: str
    message: str
    time_ago: str
    unread: bool = True
    icon: Optional[str] = None
    course_slug: Optional[str] = None

class NotificationCreate(NotificationBase):
    pass

class NotificationUpdate(BaseModel):
    unread: Optional[bool] = None

class AdminNotificationRequest(BaseModel):
    title: str
    message: str
    icon: Optional[str] = "📢"
    course_slug: Optional[str] = None

class Notification(NotificationBase):
    id: str
    username: str
    created_at: Any
    updated_at: Any

    class Config:
        from_attributes = True

class ForumBase(BaseModel):
    title: str
    content: str
    status: Optional[str] = "pending"  # 'pending', 'approved', 'rejected', 'closed'

class ForumCreate(ForumBase):
    pass

class ForumUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    status: Optional[str] = None

class Forum(ForumBase):
    id: str
    author: str
    created_at: Any
    updated_at: Any

    class Config:
        from_attributes = True

class ForumMessageBase(BaseModel):
    content: str

class ForumMessageCreate(ForumMessageBase):
    forum_id: str

class ForumMessageUpdate(BaseModel):
    content: Optional[str] = None

class ForumMessage(ForumMessageBase):
    id: str
    forum_id: str
    author: str
    edited: bool = False
    edited_at: Optional[Any] = None
    created_at: Any
    updated_at: Any

    class Config:
        from_attributes = True