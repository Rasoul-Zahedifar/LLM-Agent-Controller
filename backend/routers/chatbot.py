# backend/routers/chatbot.py

import asyncio
import json
import logging
import re

from fastapi import APIRouter, HTTPException, Depends
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from fastapi.responses import StreamingResponse
from openai import APIConnectionError, APITimeoutError
from models.schemas import ChatQuery
from backend.parser._SubtitleParser import parse_vtt
from common.prompts.prompt import CHATBOT_SYSTEM_PROMPT, CHATBOT_INSTRUCT_CONCISE
from common.config.constants import (
    CHATBOT_PAGE_DESCRIPTIONS,
    CHATBOT_UNKNOWN_PAGE_DESCRIPTION,
    CHATBOT_COMMON_PAGE_SUFFIX,
)

from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

router = APIRouter()

from common.utils.make_llm import llm

from sqlalchemy.orm import Session
import common.utils.auth as auth
from common.utils.database import get_db
import models.models as models

MAX_CONTEXT_TEXT = 2500
logger = logging.getLogger(__name__)


def _stream_error_text(exc: Exception) -> str:
    if isinstance(exc, APIConnectionError):
        return (
            "The AI service is temporarily unreachable (network/connectivity issue). "
            "Please retry in a few moments."
        )
    if isinstance(exc, APITimeoutError):
        return (
            "The AI service timed out while generating a response. "
            "Please retry."
        )
    return "The AI service is temporarily unavailable. Please try again."


def _as_text(value, limit: int = MAX_CONTEXT_TEXT) -> str:
    if value is None:
        return ""
    if isinstance(value, str):
        text = value
    else:
        try:
            text = json.dumps(value, ensure_ascii=False, default=str)
        except Exception:
            text = str(value)
    return text[:limit]


def _normalize_page_key(pathname: str) -> str:
    page = str(pathname or "/").strip() or "/"
    page = page.split("?")[0].split("#")[0] or "/"

    if page in CHATBOT_PAGE_DESCRIPTIONS:
        return page

    if re.match(r"^/education/course/[^/]+$", page):
        return "/education/course/:slug"

    course_sub_match = re.match(
        r"^/education/course/[^/]+/(question-bank|notes|quiz|video|comprehensive)$",
        page,
    )
    if course_sub_match:
        return f"/education/course/:slug/{course_sub_match.group(1)}"

    if page.startswith("/forum/"):
        return "/forum"
    if page.startswith("/teacher-courses/"):
        return "/teacher-courses"
    if page.startswith("/courses/"):
        return "/courses"
    if page.startswith("/content-creation/"):
        return "/content-creation"

    return page


def get_page_description(pathname: str) -> tuple[str, str]:
    normalized_page = _normalize_page_key(pathname)
    desc = CHATBOT_PAGE_DESCRIPTIONS.get(normalized_page, CHATBOT_UNKNOWN_PAGE_DESCRIPTION)
    return normalized_page, desc + CHATBOT_COMMON_PAGE_SUFFIX

def get_page_data(pagedata: dict) -> str:
    if not isinstance(pagedata, dict):
        return ""

    data = pagedata.get("data")
    answers = pagedata.get("answers")
    page_type = str(pagedata.get("page", ""))

    if answers is not None:
        data_str = _as_text(data)
        answers_str = _as_text(answers)
        return (
            f"The following is the questions: {data_str}\n"
            f"and the following is the answer of the user which the keys are the id of the questions and the values are the index of the options: {answers_str}\n"
        )
    elif "video" in page_type:
        if not isinstance(data, dict):
            return ""
        slug = data.get("slug")
        current_time = data.get("currentTime")
        try:
            parsed_text = parse_vtt(slug, current_time)
        except Exception:
            parsed_text = ""
        return f"The following is the text of the video up to the current time: {parsed_text}\n"
    elif page_type == "/learning":
        if not isinstance(data, dict):
            return _as_text(data)
        journey_runtime = data.get("journey_runtime") if isinstance(data.get("journey_runtime"), dict) else {}
        if not journey_runtime:
            return _as_text(data)
        lesson = journey_runtime.get("lesson") if isinstance(journey_runtime.get("lesson"), dict) else {}
        section = str(journey_runtime.get("section", "")).strip()
        blocks = journey_runtime.get("content_blocks") if isinstance(journey_runtime.get("content_blocks"), list) else []
        focus_targets = journey_runtime.get("focus_targets") if isinstance(journey_runtime.get("focus_targets"), list) else []
        recent_actions = journey_runtime.get("recent_actions") if isinstance(journey_runtime.get("recent_actions"), list) else []
        condensed_blocks = []
        for item in blocks[:8]:
            if not isinstance(item, dict):
                continue
            block_id = str(item.get("id", "")).strip()
            title = str(item.get("title", "")).strip()
            text = _as_text(item.get("text", ""), limit=1200)
            if block_id and text:
                condensed_blocks.append(
                    {
                        "id": block_id,
                        "title": title or block_id,
                        "text": text,
                    }
                )
        summary = {
            "journey_scope": "delta-learning",
            "lesson": {
                "id": lesson.get("id"),
                "title": lesson.get("title"),
                "topic": lesson.get("topic"),
            },
            "active_section": section,
            "active_anchor_id": str(journey_runtime.get("active_anchor_id", "")).strip(),
            "video_time_seconds": journey_runtime.get("currentTime"),
            "focus_targets": focus_targets[:12],
            "content_blocks": condensed_blocks,
            "recent_actions": recent_actions[-8:],
        }
        return _as_text(summary, limit=9000)
    else:
        return _as_text(data)


def _limited_join(values, max_items: int = 6) -> list[str]:
    items = values if isinstance(values, list) else []
    normalized = [str(item).strip() for item in items if str(item).strip()]
    return normalized[:max_items]


def build_user_context(db_user, db: Session) -> dict:
    if not db_user:
        return {"username": "unknown"}

    grade_level = db_user.grade_level or {}
    if isinstance(grade_level, dict):
        level_str = f"{grade_level.get('label', 'Unknown')} year {grade_level.get('year', 'N/A')}"
    else:
        level_str = str(grade_level)

    unread_notifications = (
        db.query(models.Notification)
        .filter(
            models.Notification.username == db_user.username,
            models.Notification.unread.is_(True),
        )
        .count()
    )
    quiz_answered_count = (
        db.query(models.QuizAnswer)
        .filter(models.QuizAnswer.username == db_user.username)
        .count()
    )
    my_courses = (
        db.query(models.MyCourse)
        .filter(models.MyCourse.username == db_user.username)
        .order_by(models.MyCourse.created_at.desc())
        .limit(20)
        .all()
    )
    teacher_courses_created = (
        db.query(models.TeacherCourse)
        .filter(models.TeacherCourse.creator_username == db_user.username)
        .order_by(models.TeacherCourse.created_at.desc())
        .limit(20)
        .all()
    )
    recent_contents = (
        db.query(models.Content)
        .filter(models.Content.author == db_user.username)
        .order_by(models.Content.created_at.desc())
        .limit(20)
        .all()
    )
    forum_count = (
        db.query(models.Forum)
        .filter(models.Forum.author == db_user.username)
        .count()
    )
    content_count = (
        db.query(models.Content)
        .filter(models.Content.author == db_user.username)
        .count()
    )

    pref = db_user.preferences
    ui_settings = db_user.ui_settings
    current_score = int(db_user.score or 0)
    total_active_users = (
        db.query(models.User)
        .filter(models.User.is_active.is_(True))
        .count()
    )
    users_with_higher_score = (
        db.query(models.User)
        .filter(
            models.User.is_active.is_(True),
            models.User.score > current_score,
        )
        .count()
    )
    current_rank = users_with_higher_score + 1 if total_active_users > 0 else None
    percentile = (
        round(((total_active_users - users_with_higher_score) / max(total_active_users, 1)) * 100, 2)
        if total_active_users > 0
        else None
    )

    return {
        "username": db_user.username,
        "role": "teacher" if db_user.is_teacher else "student",
        "score": current_score,
        "rank": {
            "current": current_rank,
            "total_active_users": total_active_users,
            "percentile": percentile,
        },
        "streak": db_user.current_streak or 0,
        "grade_level": level_str,
        "is_teacher": bool(db_user.is_teacher),
        "courses": _limited_join(db_user.courses),
        "interests": _limited_join(db_user.interests),
        "pinned_courses": _limited_join(db_user.pinned_courses),
        "pinned_forums": _limited_join(db_user.pinned_forums),
        "unread_notifications": unread_notifications,
        "quiz_answered_count": quiz_answered_count,
        "my_courses": _limited_join([course.course_name for course in my_courses]),
        "my_courses_details": [
            {"name": course.course_name, "slug": course.course_slug}
            for course in my_courses[:10]
        ],
        "teacher_courses_created": _limited_join(
            [course.name for course in teacher_courses_created]
        ),
        "teacher_courses_created_details": [
            {"name": course.name, "slug": course.course_slug}
            for course in teacher_courses_created[:10]
        ],
        "forum_threads_created": forum_count,
        "contents_created": content_count,
        "recent_contents": [
            {
                "id": content.id,
                "title": content.title,
                "type": content.type,
                "status": content.status,
            }
            for content in recent_contents[:12]
        ],
        "answering_mode": pref.answering_mode if pref else "result-only",
        "notification_preferences": {
            "enable_quiz_reminders": bool(pref.enable_quiz_reminders) if pref else True,
            "quiz_reminder_frequency": pref.quiz_reminder_frequency if pref else 7,
            "enable_course_reminders": bool(pref.enable_course_reminders) if pref else True,
            "course_reminder_frequency": pref.course_reminder_frequency if pref else 3,
            "enable_community_notifications": bool(pref.enable_community_notifications) if pref else True,
        },
        "ui_theme": ui_settings.theme_mode if ui_settings else "light",
    }


def build_platform_context() -> dict:
    return {
        "major_sections": [
            "home",
            "learning journey",
            "education courses",
            "teacher courses",
            "content creation",
            "forum",
            "notifications",
            "floating chatbot",
        ],
        "assistant_behavior": [
            "Give page-specific guidance in numbered steps.",
            "Personalize answers using user profile and active context.",
            "If context is missing, ask one short clarification first.",
            "Do not claim actions were executed unless explicitly confirmed.",
        ],
    }

@router.post("/chat")
async def chat(query: ChatQuery, current_user: str = Depends(auth.get_current_active_user), db: Session = Depends(get_db)):
    try:
        db_user = db.query(models.User).filter(models.User.username == current_user).first()
        user_context = build_user_context(db_user, db)
        platform_context = build_platform_context()

        normalized_page, page_desc = get_page_description(query.current_page)
        page_data = get_page_data(query.page_data)
        client_context = query.client_context if isinstance(query.client_context, dict) else {}
        request_context = query.request_context if isinstance(query.request_context, dict) else {}

        runtime_context = {
            "user_context": user_context,
            "platform_context": platform_context,
            "current_page": {
                "raw": query.current_page,
                "normalized": normalized_page,
                "description": page_desc,
            },
            "client_context": {
                "route": client_context.get("route", {}),
                "document_title": client_context.get("document_title", ""),
                "viewport": client_context.get("viewport", {}),
                "locale": client_context.get("locale", ""),
                "timezone": client_context.get("timezone", ""),
                "request_source": client_context.get("request_source", "floating-bot"),
                "request_origin_page": client_context.get("request_origin_page", query.current_page),
            },
            "request_context": request_context,
            "page_data": _as_text(page_data),
        }

        full_system_prompt = (
            f"{CHATBOT_SYSTEM_PROMPT}\n\n"
            "You are the in-app assistant for this specific authenticated user. "
            "Use the runtime context below to give personalized, page-aware guidance.\n\n"
            "Runtime Context (JSON):\n"
            f"{_as_text(runtime_context, limit=10000)}\n\n"
            "Instructions:\n"
            "1) If user asks about navigation or platform actions, respond with clear in-app steps.\n"
            "2) Prioritize the current page and user role when deciding recommendations.\n"
            "3) If essential context is missing, ask one concise clarifying question.\n"
            "4) Never claim that you completed an action in UI or database.\n"
            "5) If this is a /learning request and `focus_targets` are present, you may append one final line in this exact format:\n"
            "   [[FOCUS:target_id|short reason]]\n"
            "   - Use only one target_id that exists in `focus_targets`.\n"
            "   - Only include this marker when it helps user navigate to the exact content.\n"
            "   - Keep the normal answer text before this marker.\n"
            f"{CHATBOT_INSTRUCT_CONCISE}"
        )

        history_messages = []
        for msg in query.history:
            sender = str(msg.get("sender", ""))
            text = _as_text(msg.get("text", ""), limit=1500)
            if not text:
                continue
            if sender == "user":
                history_messages.append(HumanMessage(content=text))
            elif sender == "bot":
                history_messages.append(AIMessage(content=text))

        prompt = ChatPromptTemplate.from_messages([
            SystemMessage(content=full_system_prompt),
            MessagesPlaceholder(variable_name="history"),
            HumanMessage(content=query.query)
        ])

        chain = prompt | llm

        async def stream_response():
            try:
                async for chunk in chain.astream({"history": history_messages}):
                    if chunk.content:
                        yield chunk.content.encode("utf-8")
            except asyncio.CancelledError:
                # Client disconnected; let ASGI cancel cleanly.
                raise
            except Exception as exc:
                logger.exception("Chat stream failed: %s", exc)
                yield _stream_error_text(exc).encode("utf-8")

        return StreamingResponse(stream_response(), media_type="text/event-stream")
    except Exception:
        logger.exception("Chat route failed before streaming started.")
        raise HTTPException(status_code=500, detail="An error occurred in chat processing")
