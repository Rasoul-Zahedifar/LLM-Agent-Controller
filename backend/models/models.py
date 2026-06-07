# backend/models/models.py

from sqlalchemy import Column, Integer, String, JSON, Float, ForeignKey, Boolean, Text, DateTime, func, LargeBinary, UniqueConstraint
from sqlalchemy.orm import relationship
from common.utils.database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    email = Column(String, unique=True, index=True, nullable=True)
    hashed_password = Column(String)
    is_active = Column(Boolean, default=True)
    is_teacher = Column(Boolean, default=False, nullable=False)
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
    avatar_3d_male = Column(String, nullable=True, default="male_avatar_num1")
    avatar_3d_female = Column(String, nullable=True, default="female_avatar_num1")
    pinned_forums = Column(JSON, nullable=True, default=list)
    pinned_courses = Column(JSON, nullable=True, default=list)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)
    preferences = relationship("UserPreference", back_populates="user", uselist=False)
    ui_settings = relationship("UISettings", back_populates="user", uselist=False)
    quiz_answers = relationship("QuizAnswer", back_populates="user")
    journey_quiz_attempts = relationship(
        "JourneyQuizAttempt",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    journey_ai_practice_sessions = relationship(
        "JourneyAiPracticeSession",
        back_populates="user",
        cascade="all, delete-orphan",
    )


class EmailVerification(Base):
    __tablename__ = "email_verifications"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    username = Column(String, nullable=False)
    hashed_password = Column(String, nullable=False)
    code = Column(String(6), nullable=False)
    expires_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, default=func.now(), nullable=False)


class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, index=True, nullable=False)
    token_hash = Column(String(64), unique=True, index=True, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    used_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=func.now(), nullable=False)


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


class JourneyQuizAttempt(Base):
    """
    Latest completed Delta Learning journey adaptive quiz per (user, lesson).
    Stores full review payload: answers, per-question AI feedback, and coach report.
    """

    __tablename__ = "journey_quiz_attempts"
    __table_args__ = (UniqueConstraint("username", "lesson_slug", name="uq_journey_quiz_attempt_user_lesson"),)

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, ForeignKey("users.username"), nullable=False, index=True)
    lesson_slug = Column(String, nullable=False, index=True)
    completed_at = Column(DateTime, default=func.now(), nullable=False)
    score = Column(Integer, nullable=False)
    total = Column(Integer, nullable=False)
    percentage = Column(Float, nullable=False)
    payload = Column(JSON, nullable=False)

    user = relationship("User", back_populates="journey_quiz_attempts")


class JourneyAiPracticeSession(Base):
    """
    Persisted solved-example session for Delta Learning journey examples (per user, per lesson).
    Stores added AI items, bookmarks, and local ratings so UI can restore exact user state.
    """

    __tablename__ = "journey_ai_practice_sessions"
    __table_args__ = (UniqueConstraint("username", "lesson_slug", name="uq_journey_ai_practice_user_lesson"),)

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, ForeignKey("users.username"), nullable=False, index=True)
    lesson_slug = Column(String, nullable=False, index=True)
    payload = Column(JSON, nullable=False, default=dict)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    user = relationship("User", back_populates="journey_ai_practice_sessions")


class JourneyAiQuizSession(Base):
    """
    Persisted adaptive AI-quiz pool per user and lesson.
    Keeps generated AI quiz items and local ratings so user-specific items survive retries/resets.
    """

    __tablename__ = "journey_ai_quiz_sessions"
    __table_args__ = (UniqueConstraint("username", "lesson_slug", name="uq_journey_ai_quiz_user_lesson"),)

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, ForeignKey("users.username"), nullable=False, index=True)
    lesson_slug = Column(String, nullable=False, index=True)
    payload = Column(JSON, nullable=False, default=dict)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    user = relationship("User")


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

class TeacherCourse(Base):
    __tablename__ = "teacher_courses"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    course_slug = Column(String(255), unique=True, index=True, nullable=False)
    join_code = Column(String(5), unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    creator_username = Column(String, ForeignKey("users.username"), nullable=False, index=True)
    members = Column(JSON, nullable=False, default=list)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    user = relationship("User")
    components = relationship("TeacherCourseComponent", back_populates="course", cascade="all, delete-orphan")
    sections = relationship("TeacherCourseSection", back_populates="course", cascade="all, delete-orphan")
    direct_messages = relationship("TeacherCourseDirectMessage", back_populates="course", cascade="all, delete-orphan")

class TeacherCourseSection(Base):
    __tablename__ = "teacher_course_sections"
    __table_args__ = (UniqueConstraint("course_id", "title", name="uq_teacher_course_sections_course_title"),)

    id = Column(Integer, primary_key=True, index=True)
    course_id = Column(Integer, ForeignKey("teacher_courses.id"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    display_order = Column(Integer, nullable=False, default=0)
    created_by = Column(String, ForeignKey("users.username"), nullable=False, index=True)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    course = relationship("TeacherCourse", back_populates="sections")
    user = relationship("User")

class TeacherCourseComponent(Base):
    __tablename__ = "teacher_course_components"

    id = Column(Integer, primary_key=True, index=True)
    course_id = Column(Integer, ForeignKey("teacher_courses.id"), nullable=False, index=True)
    item_type = Column(String(50), nullable=False, default="material")
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False, default="")
    resource_url = Column(String(2000), nullable=True)
    due_at = Column(DateTime, nullable=True)
    display_order = Column(Integer, nullable=False, default=0)
    created_by = Column(String, ForeignKey("users.username"), nullable=False, index=True)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    course = relationship("TeacherCourse", back_populates="components")
    user = relationship("User")
    file = relationship(
        "TeacherCourseComponentFile",
        back_populates="component",
        uselist=False,
        cascade="all, delete-orphan",
    )
    extra_files = relationship(
        "TeacherCourseComponentExtraFile",
        back_populates="component",
        cascade="all, delete-orphan",
    )
    submissions = relationship(
        "TeacherCourseComponentSubmission",
        back_populates="component",
        cascade="all, delete-orphan",
    )

class TeacherCourseComponentFile(Base):
    __tablename__ = "teacher_course_component_files"
    __table_args__ = (UniqueConstraint("component_id", name="uq_component_file_component_id"),)

    id = Column(Integer, primary_key=True, index=True)
    component_id = Column(Integer, ForeignKey("teacher_course_components.id"), nullable=False, index=True)
    filename = Column(String(255), nullable=False)
    mime_type = Column(String(100), nullable=False)
    file_size = Column(Integer, nullable=False)
    file_data = Column(LargeBinary, nullable=False)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    component = relationship("TeacherCourseComponent", back_populates="file")

class TeacherCourseComponentExtraFile(Base):
    __tablename__ = "teacher_course_component_extra_files"

    id = Column(Integer, primary_key=True, index=True)
    component_id = Column(Integer, ForeignKey("teacher_course_components.id"), nullable=False, index=True)
    filename = Column(String(255), nullable=False)
    mime_type = Column(String(100), nullable=False)
    file_size = Column(Integer, nullable=False)
    file_data = Column(LargeBinary, nullable=False)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    component = relationship("TeacherCourseComponent", back_populates="extra_files")

class TeacherCourseComponentSubmission(Base):
    __tablename__ = "teacher_course_component_submissions"
    __table_args__ = (UniqueConstraint("component_id", "submitted_by", name="uq_component_submission_user"),)

    id = Column(Integer, primary_key=True, index=True)
    component_id = Column(Integer, ForeignKey("teacher_course_components.id"), nullable=False, index=True)
    submitted_by = Column(String, ForeignKey("users.username"), nullable=False, index=True)
    answer_text = Column(Text, nullable=True, default="")
    file_name = Column(String(255), nullable=True)
    file_mime_type = Column(String(100), nullable=True)
    file_size = Column(Integer, nullable=True)
    file_data = Column(LargeBinary, nullable=True)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    component = relationship("TeacherCourseComponent", back_populates="submissions")
    user = relationship("User")
    files = relationship(
        "TeacherCourseSubmissionFile",
        back_populates="submission",
        cascade="all, delete-orphan",
    )
    review = relationship(
        "TeacherCourseSubmissionReview",
        back_populates="submission",
        uselist=False,
        cascade="all, delete-orphan",
    )

class TeacherCourseSubmissionFile(Base):
    __tablename__ = "teacher_course_submission_files"

    id = Column(Integer, primary_key=True, index=True)
    submission_id = Column(Integer, ForeignKey("teacher_course_component_submissions.id"), nullable=False, index=True)
    filename = Column(String(255), nullable=False)
    mime_type = Column(String(100), nullable=False)
    file_size = Column(Integer, nullable=False)
    file_data = Column(LargeBinary, nullable=False)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    submission = relationship("TeacherCourseComponentSubmission", back_populates="files")

class TeacherCourseSubmissionReview(Base):
    __tablename__ = "teacher_course_submission_reviews"
    __table_args__ = (UniqueConstraint("submission_id", name="uq_submission_review_submission_id"),)

    id = Column(Integer, primary_key=True, index=True)
    submission_id = Column(Integer, ForeignKey("teacher_course_component_submissions.id"), nullable=False, index=True)
    score = Column(Integer, nullable=True)
    feedback = Column(Text, nullable=True)
    graded_by = Column(String, ForeignKey("users.username"), nullable=True, index=True)
    graded_at = Column(DateTime, nullable=True)
    appeal_text = Column(Text, nullable=True)
    appeal_status = Column(String(20), nullable=False, default="none")
    appeal_response = Column(Text, nullable=True)
    appeal_updated_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    submission = relationship("TeacherCourseComponentSubmission", back_populates="review")
    grader = relationship("User")

class TeacherCourseDirectMessage(Base):
    __tablename__ = "teacher_course_direct_messages"

    id = Column(Integer, primary_key=True, index=True)
    course_id = Column(Integer, ForeignKey("teacher_courses.id"), nullable=False, index=True)
    sender_username = Column(String, ForeignKey("users.username"), nullable=False, index=True)
    recipient_username = Column(String, ForeignKey("users.username"), nullable=False, index=True)
    message = Column(Text, nullable=False)
    is_read = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    course = relationship("TeacherCourse", back_populates="direct_messages")
    sender = relationship("User", foreign_keys=[sender_username])
    recipient = relationship("User", foreign_keys=[recipient_username])

class MyCourse(Base):
    __tablename__ = "my_courses"
    __table_args__ = (UniqueConstraint("username", "course_slug", name="uq_my_courses_user_course"),)

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, ForeignKey("users.username"), nullable=False, index=True)
    course_slug = Column(String(255), nullable=False, index=True)
    course_name = Column(String(255), nullable=False)
    join_code = Column(String(5), nullable=True)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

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


class EducationQuizLessonMeta(Base):
    __tablename__ = "education_quiz_lesson_meta"

    lesson_slug = Column(String(128), primary_key=True)
    default_time_limit_seconds = Column(Integer, nullable=True)


class EducationQuizProblem(Base):
    __tablename__ = "education_quiz_problems"
    __table_args__ = (
        UniqueConstraint("lesson_slug", "display_id", name="uq_edu_quiz_lesson_display"),
    )

    id = Column(Integer, primary_key=True, index=True)
    lesson_slug = Column(String(128), nullable=False, index=True)
    display_id = Column(Integer, nullable=False)
    question_html = Column(Text, nullable=False)
    options_json = Column(JSON, nullable=False)
    correct_option = Column(Integer, nullable=False)
    solution_html = Column(Text, nullable=False)
    time_limit_seconds = Column(Integer, nullable=True)
    sort_order = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)


class EducationPracticeProblem(Base):
    __tablename__ = "education_practice_problems"
    __table_args__ = (
        UniqueConstraint("lesson_slug", "display_id", name="uq_edu_practice_lesson_display"),
    )

    id = Column(Integer, primary_key=True, index=True)
    lesson_slug = Column(String(128), nullable=False, index=True)
    display_id = Column(Integer, nullable=False)
    title = Column(String(512), nullable=True)
    question_html = Column(Text, nullable=False)
    solution_html = Column(Text, nullable=False)
    sort_order = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)


class DailyMcqQuestion(Base):
    __tablename__ = "daily_mcq_questions"

    id = Column(Integer, primary_key=True, index=True)
    lesson_slug = Column(String(128), nullable=False, index=True)
    question = Column(Text, nullable=False)
    options_json = Column(JSON, nullable=False)
    correct_answer = Column(Integer, nullable=False)
    score = Column(Integer, nullable=False, default=10)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)


class AiGeneratedQuizQuestion(Base):
    """
    LLM-generated quiz variants for Delta Learning Path.
    Rows start in ``trial``; after enough user votes, either ``accepted`` (reusable pool) or deleted if ratio is low.
    """

    __tablename__ = "ai_generated_quiz_questions"

    id = Column(String(48), primary_key=True, index=True)
    lesson_slug = Column(String(128), nullable=False, index=True)
    seed_question_id = Column(Integer, nullable=True)
    question_html = Column(Text, nullable=False)
    options_json = Column(JSON, nullable=False)
    correct_option = Column(Integer, nullable=False)
    solution_html = Column(Text, nullable=False)
    thumbs_up = Column(Integer, nullable=False, default=0)
    thumbs_down = Column(Integer, nullable=False, default=0)
    status = Column(String(20), nullable=False, default="trial")  # trial | accepted
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)


class AiGeneratedPracticeQuestion(Base):
    """
    LLM-generated solved-problem variants for Question Bank (practice).
    Stored as trial, promoted to accepted when average star rating is good enough.
    """

    __tablename__ = "ai_generated_practice_questions"

    id = Column(String(48), primary_key=True, index=True)
    lesson_slug = Column(String(128), nullable=False, index=True)
    seed_problem_id = Column(Integer, nullable=True)
    title = Column(String(512), nullable=True)
    question_html = Column(Text, nullable=False)
    solution_html = Column(Text, nullable=False)
    rating_sum = Column(Integer, nullable=False, default=0)
    rating_count = Column(Integer, nullable=False, default=0)
    status = Column(String(20), nullable=False, default="trial")  # trial | accepted
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)
