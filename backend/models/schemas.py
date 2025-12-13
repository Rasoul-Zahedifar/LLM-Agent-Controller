# backend/models/schemas.py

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

    class Config:
        orm_mode = True

class UserProfileUpdate(BaseModel):
    grade_level: Optional[Dict[str, Any]] = None
    courses: Optional[List[str]] = None
    interests: Optional[List[str]] = None

class Token(BaseModel):
    access_token: str
    token_type: str

class GraphContext(TypedDict):
    username: str
    session_id: str
    llm_model: str | None
    llm_temperature: float | None
    llm_provider: str | None

class UserPreferenceBase(BaseModel):
    llm_type: Optional[str] = "gpt-4o"
    llm_temperature: Optional[float] = 0.0
    answering_mode: Optional[str] = "result-only"

class UserPreferenceCreate(UserPreferenceBase):
    pass

class UserPreferenceUpdate(BaseModel):
    llm_type: Optional[str] = None
    llm_temperature: Optional[float] = None
    answering_mode: Optional[str] = None

class UserPreference(UserPreferenceBase):
    id: int
    username: str

    class Config:
        orm_mode = True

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
        orm_mode = True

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

class Notification(NotificationBase):
    id: str
    username: str
    created_at: Any
    updated_at: Any

    class Config:
        orm_mode = True

# Only used schemas
class NotificationSettingsUpdate(BaseModel):
    enable_course_reminders: Optional[bool] = None
    enable_quiz_reminders: Optional[bool] = None
    enable_achievement_notifications: Optional[bool] = None
    enable_system_updates: Optional[bool] = None
    course_reminder_frequency: Optional[int] = None
    quiz_reminder_frequency: Optional[int] = None
    max_daily_notifications: Optional[int] = None

class NotificationSettings(BaseModel):
    enable_course_reminders: bool
    enable_quiz_reminders: bool
    enable_achievement_notifications: bool
    enable_system_updates: bool
    course_reminder_frequency: int
    quiz_reminder_frequency: int
    max_daily_notifications: int

    class Config:
        orm_mode = True