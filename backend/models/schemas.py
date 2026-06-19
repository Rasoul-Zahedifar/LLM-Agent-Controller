# backend/models/schemas.py
from datetime import datetime
from langchain_openai import ChatOpenAI
from pydantic import BaseModel, Field, EmailStr, AfterValidator
from typing import Optional, List, Dict, Any, Annotated
from common.utils.password import assert_user_password, PASSWORD_MAX_LENGTH

UserAccountPassword = Annotated[
    str,
    Field(max_length=PASSWORD_MAX_LENGTH),
    AfterValidator(assert_user_password),
]
from typing_extensions import TypedDict

class ChatQuery(BaseModel):
    query: str
    history: list[dict]
    current_page: str
    page_data: dict
    client_context: Dict[str, Any] = Field(default_factory=dict)
    request_context: Dict[str, Any] = Field(default_factory=dict)

class CourseQuery(BaseModel):
    query: str

class UserBase(BaseModel):
    username: str

class UserCreate(UserBase):
    email: EmailStr
    password: UserAccountPassword

class RegisterSendCode(BaseModel):
    username: str
    email: EmailStr
    password: UserAccountPassword

class RegisterVerify(BaseModel):
    email: EmailStr
    code: str

class MessageResponse(BaseModel):
    message: str

class LoginRequest(BaseModel):
    identifier: str
    password: str

class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: UserAccountPassword

class PasswordResetValidationResponse(BaseModel):
    valid: bool
    message: str

class User(UserBase):
    id: int
    email: Optional[EmailStr] = None
    is_teacher: Optional[bool] = False
    pinned_courses: Optional[List[str]] = None
    grade_level: Optional[Dict[str, Any]] = None
    courses: Optional[List[str]] = None
    interests: Optional[List[str]] = None
    avatar_3d_male: Optional[str] = None
    avatar_3d_female: Optional[str] = None
    enable_quiz_reminders: Optional[bool] = True
    quiz_reminder_frequency: Optional[int] = 7
    enable_course_reminders: Optional[bool] = True
    course_reminder_frequency: Optional[int] = 3
    enable_community_notifications: Optional[bool] = True
    pinned_forums: Optional[List[str]] = None

    class Config:
        orm_mode = True

class UserProfileUpdate(BaseModel):
    grade_level: Optional[Dict[str, Any]] = None
    courses: Optional[List[str]] = None
    interests: Optional[List[str]] = None
    pinned_courses: Optional[List[str]] = None
    avatar_3d_male: Optional[str] = None
    avatar_3d_female: Optional[str] = None
    enable_quiz_reminders: Optional[bool] = None
    quiz_reminder_frequency: Optional[int] = None
    enable_course_reminders: Optional[bool] = None
    course_reminder_frequency: Optional[int] = None
    enable_community_notifications: Optional[bool] = None
    locked_lessons: Optional[Dict[str, bool]] = None
    quiz_scores: Optional[Dict[str, Any]] = None
    pinned_forums: Optional[List[str]] = None

class PasswordChangeRequest(BaseModel):
    current_password: str
    new_password: str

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
        orm_mode = True

class TeacherCourseCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    description: str = Field(min_length=1, max_length=2000)
    password: str = Field(min_length=4, max_length=128)

class TeacherCourseJoin(BaseModel):
    join_code: str = Field(min_length=1, max_length=20)
    password: str = Field(min_length=1, max_length=128)

class TeacherCourseOut(BaseModel):
    id: int
    name: str
    description: str
    course_slug: str
    join_code: str
    creator_username: str
    members: List[str]
    created_at: Any

    class Config:
        orm_mode = True

class TeacherCourseJoinedOut(BaseModel):
    id: int
    name: str
    description: str
    course_slug: str
    creator_username: str
    members_count: int = 0
    is_pinned: bool = False
    created_at: Any

    class Config:
        orm_mode = True

class TeacherCourseComponentCreate(BaseModel):
    item_type: str = Field(min_length=1, max_length=50)
    title: str = Field(min_length=1, max_length=255)
    description: Optional[str] = Field(default="", max_length=8000)
    resource_url: Optional[str] = Field(default=None, max_length=2000)
    due_at: Optional[datetime] = None

class TeacherCourseUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    description: str = Field(min_length=1, max_length=2000)

class TeacherCourseSectionCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    insert_index: Optional[int] = None

class TeacherCourseSectionUpdate(BaseModel):
    title: str = Field(min_length=1, max_length=255)

class TeacherCourseSectionReorder(BaseModel):
    ordered_section_ids: List[int]

class TeacherCourseComponentReorder(BaseModel):
    ordered_component_ids: List[int]

class TeacherCourseSectionOut(BaseModel):
    id: int
    course_id: int
    title: str
    display_order: int
    created_by: str
    component_count: int = 0
    created_at: Any
    updated_at: Any

    class Config:
        orm_mode = True

class TeacherCoursePasswordUpdate(BaseModel):
    old_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=4, max_length=128)

class TeacherCourseMemberOut(BaseModel):
    username: str
    is_creator: bool = False
    is_teacher: bool = False
    score: int = 0
    avatar_url: Optional[str] = None
    avatar_scale: float = 1.0
    avatar_offset_x: float = 0.0
    avatar_offset_y: float = 0.0

class TeacherCoursePinUpdate(BaseModel):
    is_pinned: bool

class TeacherCourseMessageCreate(BaseModel):
    recipient_username: str = Field(min_length=1, max_length=255)
    message: str = Field(min_length=1, max_length=3000)

class TeacherCourseMessageOut(BaseModel):
    id: str
    type: str
    title: str
    message: str
    unread: bool
    icon: Optional[str] = None
    course_slug: Optional[str] = None
    created_at: Any
    updated_at: Any

    class Config:
        orm_mode = True

class TeacherCourseChatMessageCreate(BaseModel):
    message: str = Field(min_length=1, max_length=3000)

class TeacherCourseChatMessageOut(BaseModel):
    id: int
    course_id: int
    sender_username: str
    recipient_username: str
    message: str
    is_read: bool = False
    created_at: Any
    updated_at: Any

    class Config:
        orm_mode = True

class TeacherCourseChatThreadOut(BaseModel):
    peer_username: str
    last_message: str
    last_message_at: Any
    last_sender_username: str
    unread_count: int = 0

class TeacherCourseComponentFileOut(BaseModel):
    id: int
    file_name: str
    file_download_path: Optional[str] = None
    file_size: Optional[int] = None
    created_at: Any

class TeacherCourseComponentOut(BaseModel):
    id: int
    course_id: int
    item_type: str
    title: str
    description: str
    responses_enabled: bool = True
    resource_url: Optional[str] = None
    due_at: Optional[datetime] = None
    display_order: int
    created_by: str
    has_file: bool = False
    file_name: Optional[str] = None
    file_download_path: Optional[str] = None
    files: List[TeacherCourseComponentFileOut] = []
    created_at: Any
    updated_at: Any

    class Config:
        orm_mode = True

class TeacherCourseSubmissionFileOut(BaseModel):
    id: int
    file_name: str
    file_download_path: Optional[str] = None
    file_size: Optional[int] = None
    created_at: Any

class TeacherCourseComponentSubmissionOut(BaseModel):
    id: int
    component_id: int
    submitted_by: str
    answer_text: Optional[str] = ""
    has_file: bool = False
    file_name: Optional[str] = None
    file_download_path: Optional[str] = None
    files: List[TeacherCourseSubmissionFileOut] = []
    grade_score: Optional[int] = None
    grade_feedback: Optional[str] = None
    graded_by: Optional[str] = None
    graded_at: Any = None
    appeal_text: Optional[str] = None
    appeal_status: str = "none"
    appeal_response: Optional[str] = None
    appeal_updated_at: Any = None
    created_at: Any
    updated_at: Any

    class Config:
        orm_mode = True

class TeacherCourseSubmissionGradeUpdate(BaseModel):
    score: int = Field(ge=0, le=100)
    feedback: Optional[str] = Field(default=None, max_length=4000)

class TeacherCourseSubmissionAppealCreate(BaseModel):
    message: str = Field(min_length=1, max_length=4000)

class TeacherCourseSubmissionAppealResponseUpdate(BaseModel):
    response: str = Field(min_length=1, max_length=4000)
    status: Optional[str] = Field(default="resolved", max_length=20)

class TeacherCourseJoinResult(BaseModel):
    course_slug: str
    course_name: str
    join_code: str

class CourseJoinRequest(BaseModel):
    join_code: str = Field(min_length=1, max_length=20)
    password: str = Field(min_length=1, max_length=128)

class MyCourseOut(BaseModel):
    course_slug: str
    course_name: str
    join_code: Optional[str] = None
    created_at: Any

    class Config:
        orm_mode = True

class CourseJoinResult(BaseModel):
    course_slug: str
    course_name: str
    join_code: str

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
        orm_mode = True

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
        orm_mode = True
