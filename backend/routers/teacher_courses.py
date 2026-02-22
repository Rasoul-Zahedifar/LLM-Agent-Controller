# backend/routers/teacher_courses.py
from datetime import datetime, timezone
import json
import secrets
import uuid
from urllib.parse import quote

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, Response, UploadFile, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload

import common.utils.auth as auth
from common.utils.database import Base, engine, get_db
import models.models as models
import models.schemas as schemas

router = APIRouter()
Base.metadata.create_all(bind=engine)

ALLOWED_COMPONENT_TYPES = {
    "lesson",
    "assignment",
    "quiz",
    "exam",
    "video",
    "pdf",
}
SUBMITTABLE_COMPONENT_TYPES = {
    "lesson",
    "assignment",
    "quiz",
    "exam",
}

VIDEO_ALLOWED_EXTENSIONS = (".mp4", ".webm", ".mov", ".mkv", ".avi", ".m4v")
PDF_ALLOWED_EXTENSIONS = (".pdf",)
MAX_VIDEO_FILE_SIZE_BYTES = 200 * 1024 * 1024
MAX_PDF_FILE_SIZE_BYTES = 20 * 1024 * 1024
MAX_COMPONENT_DOC_FILE_SIZE_BYTES = 20 * 1024 * 1024
MAX_COMPONENT_FILES_PER_ITEM = 5
MAX_PDF_FILES_PER_COURSE = 5
MAX_SUBMISSION_FILE_SIZE_BYTES = 50 * 1024 * 1024
MAX_SUBMISSION_FILES_PER_SUBMISSION = 10
DOC_ALLOWED_EXTENSIONS = (
    ".txt", ".md", ".markdown", ".csv", ".json", ".log",
    ".pdf", ".doc", ".docx", ".ppt", ".pptx", ".rtf", ".odt", ".odp",
)
DOC_ALLOWED_MIME_TYPES = {
    "text/plain",
    "text/markdown",
    "text/csv",
    "application/json",
    "application/csv",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/rtf",
    "application/vnd.oasis.opendocument.text",
    "application/vnd.oasis.opendocument.presentation",
}
COMPONENT_TYPES_WITH_UPLOAD = {"video", "pdf", "quiz", "exam"}
DEFAULT_SECTION_TITLE = "General"
SECTION_MARKER_START = "[[TC2_SECTION:"
SECTION_MARKER_END = "]]"
RESPONSES_MARKER_START = "[[TC2_RESPONSES:"
RESPONSES_MARKER_END = "]]"
AUTO_ZERO_FEEDBACK = "No response submitted before deadline."
ADMIN_TEACHER_QUERY_PARAM = "teacher_username"
teacher_courses_security = HTTPBearer()


def get_current_teacher_courses_user(
    request: Request,
    db: Session = Depends(get_db),
    credentials: HTTPAuthorizationCredentials = Depends(teacher_courses_security),
) -> str:
    token = (credentials.credentials if credentials else "").strip()
    try:
        return auth.get_current_active_user(token)
    except HTTPException as exc:
        if exc.status_code != status.HTTP_401_UNAUTHORIZED:
            raise
        # If the token looks like a JWT, keep regular user-token behavior.
        if token.count(".") == 2:
            raise

    if not token or len(token) < 10:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    teacher_username = str(request.query_params.get(ADMIN_TEACHER_QUERY_PARAM) or "").strip()
    if not teacher_username:
        raise HTTPException(
            status_code=400,
            detail=f"{ADMIN_TEACHER_QUERY_PARAM} query parameter is required for admin access",
        )

    teacher_user = db.query(models.User).filter(models.User.username == teacher_username).first()
    if not teacher_user:
        raise HTTPException(status_code=404, detail="Teacher user not found")
    if not bool(teacher_user.is_teacher):
        raise HTTPException(status_code=403, detail="Selected user does not have teacher access")
    if not bool(teacher_user.is_active):
        raise HTTPException(status_code=403, detail="Selected teacher account is deactivated")

    return teacher_user.username


def _normalize_slug(value: str) -> str:
    slug = "".join(ch.lower() if ch.isalnum() else "-" for ch in value.strip())
    while "--" in slug:
        slug = slug.replace("--", "-")
    return slug.strip("-")


def _ensure_list(value):
    return value if isinstance(value, list) else []

def _normalize_string_list(value) -> list[str]:
    if isinstance(value, list):
        normalized: list[str] = []
        seen: set[str] = set()
        for item in value:
            text = str(item or "").strip()
            if not text:
                continue
            key = text.lower()
            if key in seen:
                continue
            seen.add(key)
            normalized.append(text)
        return normalized

    if isinstance(value, str):
        raw = value.strip()
        if not raw:
            return []
        try:
            parsed = json.loads(raw)
        except Exception:
            return []
        if isinstance(parsed, list):
            return _normalize_string_list(parsed)
        return []

    return []

def _normalize_members_list(value) -> list[str]:
    if not isinstance(value, list):
        return []
    normalized: list[str] = []
    seen: set[str] = set()
    for item in value:
        username = str(item or "").strip()
        if not username:
            continue
        key = username.lower()
        if key in seen:
            continue
        seen.add(key)
        normalized.append(username)
    return normalized

def _normalize_course_members(course: models.TeacherCourse) -> tuple[list[str], bool]:
    normalized = _normalize_members_list(course.members)
    creator_exists = any(item.lower() == course.creator_username.lower() for item in normalized)
    changed = normalized != (course.members if isinstance(course.members, list) else [])
    if not creator_exists:
        normalized.insert(0, course.creator_username)
        changed = True
    return normalized, changed

def _username_in_members(username: str, members: list[str]) -> bool:
    target = str(username or "").strip().lower()
    return bool(target) and any(str(item or "").strip().lower() == target for item in members)

def _resolve_chat_peer_or_400(
    peer_username: str,
    current_user: str,
    members: list[str],
) -> str:
    peer = str(peer_username or "").strip()
    if not peer:
        raise HTTPException(status_code=400, detail="Peer username is required")
    if peer.lower() == current_user.lower():
        raise HTTPException(status_code=400, detail="Cannot start a chat with yourself")
    if not _username_in_members(peer, members):
        raise HTTPException(status_code=404, detail="Peer is not a member of this course")
    return peer

def _serialize_direct_message(row: models.TeacherCourseDirectMessage) -> dict:
    return {
        "id": row.id,
        "course_id": row.course_id,
        "sender_username": row.sender_username,
        "recipient_username": row.recipient_username,
        "message": row.message,
        "is_read": bool(row.is_read),
        "created_at": row.created_at,
        "updated_at": row.updated_at,
    }

def _normalize_component_type(value: str) -> str:
    normalized = str(value or "").strip().lower().replace("_", "-").replace(" ", "-")
    while "--" in normalized:
        normalized = normalized.replace("--", "-")
    return normalized

def _normalize_section_title(value: str) -> str:
    cleaned = " ".join(str(value or "").split()).strip()
    return cleaned or DEFAULT_SECTION_TITLE

def _decode_section_and_description(raw_description: str | None) -> tuple[str, str]:
    section_title, description, _ = _decode_component_description(raw_description)
    return section_title, description

def _decode_component_description(raw_description: str | None) -> tuple[str, str, bool | None]:
    text = str(raw_description or "")
    if not text.startswith(SECTION_MARKER_START):
        return DEFAULT_SECTION_TITLE, text, None

    marker_end_index = text.find(SECTION_MARKER_END)
    if marker_end_index <= len(SECTION_MARKER_START):
        return DEFAULT_SECTION_TITLE, text, None

    section_raw = text[len(SECTION_MARKER_START):marker_end_index]
    body = text[marker_end_index + len(SECTION_MARKER_END):]
    responses_enabled: bool | None = None

    if body.startswith(RESPONSES_MARKER_START):
        responses_end_index = body.find(RESPONSES_MARKER_END)
        if responses_end_index > len(RESPONSES_MARKER_START):
            raw_flag = body[len(RESPONSES_MARKER_START):responses_end_index].strip().lower()
            responses_enabled = raw_flag not in {"0", "false", "no", "off"}
            body = body[responses_end_index + len(RESPONSES_MARKER_END):]

    if body.startswith("\n"):
        body = body[1:]

    return _normalize_section_title(section_raw), body, responses_enabled

def _default_responses_enabled_for_type(item_type: str) -> bool:
    return item_type in SUBMITTABLE_COMPONENT_TYPES

def _resolve_responses_enabled(item_type: str, embedded_value: bool | None) -> bool:
    if embedded_value is None:
        return _default_responses_enabled_for_type(item_type)
    return bool(embedded_value)

def _normalize_utc_naive(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    if value.tzinfo is None:
        return value
    return value.astimezone(timezone.utc).replace(tzinfo=None)

def _is_deadline_closed(due_at: datetime | None) -> bool:
    normalized_due_at = _normalize_utc_naive(due_at)
    return bool(normalized_due_at and datetime.utcnow() > normalized_due_at)

def _should_auto_zero_component(component: models.TeacherCourseComponent) -> bool:
    _, _, embedded_responses_enabled = _decode_component_description(component.description)
    responses_enabled = _resolve_responses_enabled(component.item_type, embedded_responses_enabled)
    return bool(responses_enabled and _is_deadline_closed(component.due_at))

def _ensure_auto_zero_submission_for_user(
    db: Session,
    *,
    course: models.TeacherCourse,
    component: models.TeacherCourseComponent,
    username: str,
) -> tuple[models.TeacherCourseComponentSubmission | None, bool]:
    target_username = str(username or "").strip()
    if not target_username:
        return None, False
    if not _should_auto_zero_component(component):
        return None, False

    existing = (
        db.query(models.TeacherCourseComponentSubmission)
        .options(
            joinedload(models.TeacherCourseComponentSubmission.files),
            joinedload(models.TeacherCourseComponentSubmission.review),
        )
        .filter(
            models.TeacherCourseComponentSubmission.component_id == component.id,
            models.TeacherCourseComponentSubmission.submitted_by == target_username,
        )
        .first()
    )
    if existing is not None:
        return existing, False

    submission = models.TeacherCourseComponentSubmission(
        component_id=component.id,
        submitted_by=target_username,
        answer_text="",
        file_name=None,
        file_mime_type=None,
        file_size=None,
        file_data=None,
    )
    db.add(submission)
    db.flush()

    db.add(
        models.TeacherCourseSubmissionReview(
            submission_id=submission.id,
            score=0,
            feedback=AUTO_ZERO_FEEDBACK,
            graded_by=course.creator_username,
            graded_at=datetime.utcnow(),
            appeal_status="none",
        )
    )
    return submission, True

def _encode_section_and_description(
    section_title: str,
    description: str,
    responses_enabled: bool | None = None,
) -> str:
    normalized_section = _normalize_section_title(section_title)
    normalized_description = str(description or "").strip()
    if responses_enabled is None:
        return f"{SECTION_MARKER_START}{normalized_section}{SECTION_MARKER_END}\n{normalized_description}"
    encoded_responses = "1" if responses_enabled else "0"
    return f"{SECTION_MARKER_START}{normalized_section}{SECTION_MARKER_END}{RESPONSES_MARKER_START}{encoded_responses}{RESPONSES_MARKER_END}\n{normalized_description}"

def _download_path(course_id: int, component_id: int) -> str:
    return f"/api/teacher-courses/{course_id}/components/{component_id}/file"

def _download_path_for_component_file(course_id: int, component_id: int, file_id: int) -> str:
    return f"/api/teacher-courses/{course_id}/components/{component_id}/files/{file_id}"

def _submission_download_path(course_id: int, component_id: int) -> str:
    return f"/api/teacher-courses/{course_id}/components/{component_id}/my-submission/file"

def _submission_download_path_for_teacher(course_id: int, component_id: int, submission_id: int) -> str:
    return f"/api/teacher-courses/{course_id}/components/{component_id}/submissions/{submission_id}/file"

def _submission_file_download_path(course_id: int, component_id: int, file_id: int) -> str:
    return f"/api/teacher-courses/{course_id}/components/{component_id}/my-submission/files/{file_id}"

def _submission_file_download_path_for_teacher(course_id: int, component_id: int, submission_id: int, file_id: int) -> str:
    return f"/api/teacher-courses/{course_id}/components/{component_id}/submissions/{submission_id}/files/{file_id}"

def _serialize_component(component: models.TeacherCourseComponent) -> dict:
    files_payload: list[dict] = []
    file_row = component.file
    if file_row:
        files_payload.append(
            {
                "id": 0,
                "file_name": file_row.filename,
                "file_download_path": _download_path(component.course_id, component.id),
                "file_size": file_row.file_size,
                "created_at": file_row.created_at,
            }
        )

    ordered_extra_files = sorted(
        list(component.extra_files or []),
        key=lambda row: (row.created_at or datetime.min, row.id or 0),
    )
    for extra in ordered_extra_files:
        files_payload.append(
            {
                "id": extra.id,
                "file_name": extra.filename,
                "file_download_path": _download_path_for_component_file(component.course_id, component.id, extra.id),
                "file_size": extra.file_size,
                "created_at": extra.created_at,
            }
        )

    first_file = files_payload[0] if files_payload else None
    _, _, embedded_responses_enabled = _decode_component_description(component.description)
    responses_enabled = _resolve_responses_enabled(component.item_type, embedded_responses_enabled)
    return {
        "id": component.id,
        "course_id": component.course_id,
        "item_type": component.item_type,
        "title": component.title,
        "description": component.description,
        "responses_enabled": responses_enabled,
        "resource_url": component.resource_url,
        "due_at": component.due_at,
        "display_order": component.display_order,
        "created_by": component.created_by,
        "has_file": bool(files_payload),
        "file_name": first_file["file_name"] if first_file else None,
        "file_download_path": first_file["file_download_path"] if first_file else None,
        "files": files_payload,
        "created_at": component.created_at,
        "updated_at": component.updated_at,
    }

def _serialize_submission(
    submission: models.TeacherCourseComponentSubmission,
    course_id: int,
    *,
    teacher_view: bool = False,
) -> dict:
    files_payload: list[dict] = []
    ordered_files = sorted(
        list(submission.files or []),
        key=lambda row: (row.created_at or datetime.min, row.id or 0),
    )
    for row in ordered_files:
        if teacher_view:
            download_path = _submission_file_download_path_for_teacher(
                course_id,
                submission.component_id,
                submission.id,
                row.id,
            )
        else:
            download_path = _submission_file_download_path(
                course_id,
                submission.component_id,
                row.id,
            )
        files_payload.append(
            {
                "id": row.id,
                "file_name": row.filename,
                "file_download_path": download_path,
                "file_size": row.file_size,
                "created_at": row.created_at,
            }
        )

    # Backward compatibility for legacy single-file submissions.
    if submission.file_data:
        legacy_path = (
            _submission_download_path_for_teacher(course_id, submission.component_id, submission.id)
            if teacher_view
            else _submission_download_path(course_id, submission.component_id)
        )
        files_payload.append(
            {
                "id": 0,
                "file_name": submission.file_name or "submission-file",
                "file_download_path": legacy_path,
                "file_size": submission.file_size,
                "created_at": submission.updated_at or submission.created_at,
            }
        )

    first_file = files_payload[0] if files_payload else None
    review = submission.review
    appeal_status = _normalize_appeal_status(review.appeal_status if review else None, default="none")

    return {
        "id": submission.id,
        "component_id": submission.component_id,
        "submitted_by": submission.submitted_by,
        "answer_text": submission.answer_text or "",
        "has_file": bool(files_payload),
        "file_name": first_file["file_name"] if first_file else None,
        "file_download_path": first_file["file_download_path"] if first_file else None,
        "files": files_payload,
        "grade_score": review.score if review else None,
        "grade_feedback": review.feedback if review else None,
        "graded_by": review.graded_by if review else None,
        "graded_at": review.graded_at if review else None,
        "appeal_text": review.appeal_text if review else None,
        "appeal_status": appeal_status,
        "appeal_response": review.appeal_response if review else None,
        "appeal_updated_at": review.appeal_updated_at if review else None,
        "created_at": submission.created_at,
        "updated_at": submission.updated_at,
    }

def _validate_component_file(item_type: str, upload_file: UploadFile | None, require_upload: bool = False):
    if require_upload and item_type in {"video", "pdf"} and upload_file is None:
        raise HTTPException(status_code=400, detail=f"{item_type.upper()} component requires an uploaded file")

    if upload_file is None:
        return

    filename_lower = (upload_file.filename or "").strip().lower()
    content_type = (upload_file.content_type or "").strip().lower()

    if item_type == "video":
        is_video_by_mime = content_type.startswith("video/")
        is_video_by_ext = filename_lower.endswith(VIDEO_ALLOWED_EXTENSIONS)
        if not (is_video_by_mime or is_video_by_ext):
            raise HTTPException(status_code=400, detail="Video component only accepts video files")
        return

    if item_type == "pdf":
        is_pdf_by_mime = content_type in {"application/pdf", "application/x-pdf"}
        is_pdf_by_ext = filename_lower.endswith(PDF_ALLOWED_EXTENSIONS)
        if not (is_pdf_by_mime or is_pdf_by_ext):
            raise HTTPException(status_code=400, detail="PDF component only accepts PDF files")
        return

    if item_type in {"quiz", "exam"}:
        is_doc_by_mime = content_type.startswith("text/") or content_type in DOC_ALLOWED_MIME_TYPES
        is_doc_by_ext = filename_lower.endswith(DOC_ALLOWED_EXTENSIONS)
        if not (is_doc_by_mime or is_doc_by_ext):
            raise HTTPException(status_code=400, detail=f"{item_type.title()} supports txt/pdf/word/powerpoint and similar document files")
        return

    raise HTTPException(status_code=400, detail="File upload is supported only for video, pdf, quiz, and exam components")

def _parse_form_bool(value: str | None, default: bool = False) -> bool:
    if value is None:
        return default
    normalized = str(value).strip().lower()
    return normalized in {"1", "true", "yes", "on"}

def _parse_form_int_list(value: str | None) -> list[int]:
    if value is None:
        return []
    raw = str(value).strip()
    if not raw:
        return []

    parsed_values: list[int] = []
    try:
        maybe_json = json.loads(raw)
        if isinstance(maybe_json, list):
            for item in maybe_json:
                try:
                    parsed_values.append(int(item))
                except Exception:
                    continue
    except Exception:
        for chunk in raw.split(","):
            chunk = chunk.strip()
            if not chunk:
                continue
            try:
                parsed_values.append(int(chunk))
            except Exception:
                continue

    unique_values: list[int] = []
    seen: set[int] = set()
    for value_int in parsed_values:
        if value_int < 0:
            continue
        if value_int in seen:
            continue
        seen.add(value_int)
        unique_values.append(value_int)
    return unique_values

def _build_content_disposition(filename: str, fallback: str = "download-file") -> str:
    raw = str(filename or "").strip() or fallback
    ascii_fallback = raw.encode("ascii", "ignore").decode("ascii").strip()
    ascii_fallback = ascii_fallback or fallback
    safe_ascii = ascii_fallback.replace('"', "'")
    encoded_utf8 = quote(raw, safe="")
    return f"attachment; filename=\"{safe_ascii}\"; filename*=UTF-8''{encoded_utf8}"

def _normalize_appeal_status(value: str | None, default: str = "none") -> str:
    normalized = str(value or "").strip().lower()
    allowed = {"none", "pending", "resolved", "rejected"}
    if normalized in allowed:
        return normalized
    return default

def _delete_submission_dependencies(db: Session, submission_ids: list[int]):
    if not submission_ids:
        return
    (
        db.query(models.TeacherCourseSubmissionFile)
        .filter(models.TeacherCourseSubmissionFile.submission_id.in_(submission_ids))
        .delete(synchronize_session=False)
    )
    (
        db.query(models.TeacherCourseSubmissionReview)
        .filter(models.TeacherCourseSubmissionReview.submission_id.in_(submission_ids))
        .delete(synchronize_session=False)
    )

def _validate_component_file_size(item_type: str, file_size: int):
    if item_type == "video" and file_size > MAX_VIDEO_FILE_SIZE_BYTES:
        raise HTTPException(status_code=400, detail="Video file must be <= 200MB")
    if item_type == "pdf" and file_size > MAX_PDF_FILE_SIZE_BYTES:
        raise HTTPException(status_code=400, detail="PDF file must be <= 20MB")
    if item_type in {"quiz", "exam"} and file_size > MAX_COMPONENT_DOC_FILE_SIZE_BYTES:
        raise HTTPException(status_code=400, detail="Each document file must be <= 20MB")

def _clear_component_uploaded_files(db: Session, component: models.TeacherCourseComponent):
    if component.file is not None:
        db.delete(component.file)
        db.flush()
    for row in list(component.extra_files or []):
        db.delete(row)
    db.flush()

async def _read_component_uploads(
    item_type: str,
    file: UploadFile | None,
    files: list[UploadFile] | None,
) -> list[tuple[str, str, int, bytes]]:
    uploads: list[UploadFile] = []
    if file is not None:
        uploads.append(file)
    uploads.extend(list(files or []))
    uploads = [upload for upload in uploads if upload is not None]

    if item_type in {"video", "pdf"} and len(uploads) > 1:
        raise HTTPException(status_code=400, detail=f"{item_type.upper()} component accepts only one file")

    if item_type in {"quiz", "exam"} and len(uploads) > MAX_COMPONENT_FILES_PER_ITEM:
        raise HTTPException(
            status_code=400,
            detail=f"Maximum {MAX_COMPONENT_FILES_PER_ITEM} files are allowed for {item_type}",
        )

    payloads: list[tuple[str, str, int, bytes]] = []
    for upload in uploads:
        _validate_component_file(item_type, upload, require_upload=False)
        file_bytes = await upload.read()
        if not file_bytes:
            raise HTTPException(status_code=400, detail="Uploaded file is empty")
        _validate_component_file_size(item_type, len(file_bytes))
        payloads.append(
            (
                (upload.filename or f"{item_type}-file").strip()[:255] or f"{item_type}-file",
                (upload.content_type or "application/octet-stream")[:100],
                len(file_bytes),
                file_bytes,
            )
        )
    return payloads

def _enforce_pdf_files_limit(db: Session, course_id: int, exclude_component_id: int | None = None):
    query = db.query(func.count(models.TeacherCourseComponent.id)).filter(
        models.TeacherCourseComponent.course_id == course_id,
        models.TeacherCourseComponent.item_type == "pdf",
    )
    if exclude_component_id is not None:
        query = query.filter(models.TeacherCourseComponent.id != exclude_component_id)

    count_value = query.scalar() or 0
    if count_value >= MAX_PDF_FILES_PER_COURSE:
        raise HTTPException(
            status_code=400,
            detail=f"Only {MAX_PDF_FILES_PER_COURSE} PDF files are allowed per course",
        )

def _get_owned_course_or_404(db: Session, course_id: int, username: str) -> models.TeacherCourse:
    _require_teacher_access_or_403(db, username)
    course = db.query(models.TeacherCourse).filter(models.TeacherCourse.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    if course.creator_username != username:
        raise HTTPException(status_code=403, detail="Only the course creator can manage this course")
    return course

def _require_teacher_access_or_403(db: Session, username: str):
    user = db.query(models.User).filter(models.User.username == username).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if not bool(user.is_teacher):
        raise HTTPException(status_code=403, detail="Teacher access is required")

def _get_course_for_member_or_404(db: Session, course_id: int, username: str) -> models.TeacherCourse:
    course = db.query(models.TeacherCourse).filter(models.TeacherCourse.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")

    members, changed = _normalize_course_members(course)
    if changed:
        course.members = members
        db.commit()

    member_keys = {item.lower() for item in members}
    if username.lower() not in member_keys:
        raise HTTPException(status_code=403, detail="You are not a member of this course")
    return course

def _load_sections_for_course(db: Session, course_id: int) -> list[models.TeacherCourseSection]:
    return (
        db.query(models.TeacherCourseSection)
        .filter(models.TeacherCourseSection.course_id == course_id)
        .order_by(models.TeacherCourseSection.display_order.asc(), models.TeacherCourseSection.id.asc())
        .all()
    )

def _normalize_section_orders(rows: list[models.TeacherCourseSection]):
    for index, row in enumerate(rows, start=1):
        row.display_order = index

def _normalize_component_orders(rows: list[models.TeacherCourseComponent]):
    for index, row in enumerate(rows, start=1):
        row.display_order = index

def _materialize_missing_sections_for_course(
    db: Session,
    course_id: int,
    fallback_creator: str,
) -> tuple[list[models.TeacherCourseSection], bool]:
    sections = _load_sections_for_course(db, course_id)
    existing_titles = {row.title.lower(): row for row in sections}
    max_order = sections[-1].display_order if sections else 0

    component_rows = (
        db.query(models.TeacherCourseComponent)
        .filter(models.TeacherCourseComponent.course_id == course_id)
        .order_by(models.TeacherCourseComponent.display_order.asc(), models.TeacherCourseComponent.created_at.asc())
        .all()
    )

    changed = False
    for component in component_rows:
        section_title, _ = _decode_section_and_description(component.description)
        normalized = _normalize_section_title(section_title)
        key = normalized.lower()
        if key in existing_titles:
            continue
        max_order += 1
        row = models.TeacherCourseSection(
            course_id=course_id,
            title=normalized,
            display_order=max_order,
            created_by=component.created_by or fallback_creator,
        )
        db.add(row)
        db.flush()
        sections.append(row)
        existing_titles[key] = row
        changed = True

    if changed:
        sections.sort(key=lambda row: (row.display_order, row.id))
        _normalize_section_orders(sections)

    return sections, changed

def _component_count_by_section_title(
    db: Session,
    course_id: int,
) -> dict[str, int]:
    rows = (
        db.query(models.TeacherCourseComponent.description)
        .filter(models.TeacherCourseComponent.course_id == course_id)
        .all()
    )
    counts: dict[str, int] = {}
    for (description,) in rows:
        section_title, _ = _decode_section_and_description(description)
        normalized = _normalize_section_title(section_title)
        counts[normalized] = counts.get(normalized, 0) + 1
    return counts

def _serialize_section(
    section: models.TeacherCourseSection,
    component_count: int,
) -> dict:
    return {
        "id": section.id,
        "course_id": section.course_id,
        "title": section.title,
        "display_order": section.display_order,
        "created_by": section.created_by,
        "component_count": component_count,
        "created_at": section.created_at,
        "updated_at": section.updated_at,
    }

def _serialize_sections_for_course(
    db: Session,
    course_id: int,
    fallback_creator: str,
) -> list[dict]:
    sections, changed = _materialize_missing_sections_for_course(db, course_id, fallback_creator)
    component_counts = _component_count_by_section_title(db, course_id)
    payload = [
        _serialize_section(section, component_counts.get(section.title, 0))
        for section in sorted(sections, key=lambda row: (row.display_order, row.id))
    ]
    if changed:
        db.commit()
    return payload

def _ensure_section_exists_for_course(
    db: Session,
    course_id: int,
    section_title: str,
    created_by: str,
) -> models.TeacherCourseSection:
    normalized_title = _normalize_section_title(section_title)
    sections, _ = _materialize_missing_sections_for_course(db, course_id, created_by)
    for row in sections:
        if row.title.lower() == normalized_title.lower():
            return row

    max_order = sections[-1].display_order if sections else 0
    section = models.TeacherCourseSection(
        course_id=course_id,
        title=normalized_title,
        display_order=max_order + 1,
        created_by=created_by,
    )
    db.add(section)
    db.flush()
    return section


def _generate_unique_join_code(db: Session) -> str:
    for _ in range(25000):
        code = str(secrets.randbelow(90000) + 10000)
        exists = db.query(models.TeacherCourse).filter(models.TeacherCourse.join_code == code).first()
        if not exists:
            return code
    return str(int(datetime.utcnow().timestamp()))[-5:]


def _generate_unique_slug(db: Session, course_name: str) -> str:
    base_slug = _normalize_slug(course_name) or "teacher-course"
    for _ in range(50):
        candidate = f"{base_slug}-{secrets.token_hex(2)}"
        exists = db.query(models.TeacherCourse).filter(models.TeacherCourse.course_slug == candidate).first()
        if not exists:
            return candidate
    return f"{base_slug}-{secrets.token_hex(4)}"

def _upsert_my_course(db: Session, username: str, course: models.TeacherCourse):
    row = (
        db.query(models.MyCourse)
        .filter(models.MyCourse.username == username, models.MyCourse.course_slug == course.course_slug)
        .first()
    )
    if row:
        row.course_name = course.name
        row.join_code = course.join_code
        return
    db.add(
        models.MyCourse(
            username=username,
            course_slug=course.course_slug,
            course_name=course.name,
            join_code=course.join_code,
        )
    )

def _record_created_course_for_teacher(db: Session, teacher_username: str, course: models.TeacherCourse):
    # Explicitly persist teacher-created course in my_courses.
    _upsert_my_course(db, teacher_username, course)

def _ensure_teacher_course_in_my_courses(db: Session, teacher_username: str, course: models.TeacherCourse):
    exists = (
        db.query(models.MyCourse)
        .filter(models.MyCourse.username == teacher_username, models.MyCourse.course_slug == course.course_slug)
        .first()
    )
    if exists:
        return
    _upsert_my_course(db, teacher_username, course)
    db.commit()


@router.get("/teacher-courses/mine", response_model=list[schemas.TeacherCourseOut])
def get_my_teacher_courses(
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    _require_teacher_access_or_403(db, current_user)
    courses = (
        db.query(models.TeacherCourse)
        .filter(models.TeacherCourse.creator_username == current_user)
        .order_by(models.TeacherCourse.created_at.desc())
        .all()
    )
    # Ensure creator courses are always reflected in my_courses.
    for course in courses:
        _upsert_my_course(db, current_user, course)
    db.commit()
    return courses

@router.get("/teacher-courses/joined", response_model=list[schemas.TeacherCourseJoinedOut])
def get_joined_teacher_courses(
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    current_user_row = db.query(models.User).filter(models.User.username == current_user).first()
    pinned_slugs = set(_normalize_string_list(current_user_row.pinned_courses if current_user_row else []))

    rows = (
        db.query(models.TeacherCourse)
        .order_by(models.TeacherCourse.created_at.desc())
        .all()
    )

    changed = False
    payload: list[dict] = []
    for row in rows:
        members, members_changed = _normalize_course_members(row)
        if members_changed:
            row.members = members
            changed = True

        if current_user.lower() not in {item.lower() for item in members}:
            continue

        payload.append(
            {
                "id": row.id,
                "name": row.name,
                "description": row.description,
                "course_slug": row.course_slug,
                "creator_username": row.creator_username,
                "members_count": len(members),
                "is_pinned": row.course_slug in pinned_slugs,
                "created_at": row.created_at,
            }
        )

    if changed:
        db.commit()
    return payload


@router.post("/teacher-courses", response_model=schemas.TeacherCourseOut, status_code=status.HTTP_201_CREATED)
def create_teacher_course(
    payload: schemas.TeacherCourseCreate,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    _require_teacher_access_or_403(db, current_user)
    name = payload.name.strip()
    description = payload.description.strip()
    password = payload.password.strip()

    if not name or not description or not password:
        raise HTTPException(status_code=400, detail="Course name, description, and password are required")

    course = models.TeacherCourse(
        name=name,
        description=description,
        course_slug=_generate_unique_slug(db, name),
        join_code=_generate_unique_join_code(db),
        password_hash=auth.get_password_hash(password),
        creator_username=current_user,
        members=[current_user],
    )

    db.add(course)
    db.flush()

    db_user = db.query(models.User).filter(models.User.username == current_user).first()
    if db_user:
        current_courses = _ensure_list(db_user.courses)
        if course.course_slug not in current_courses:
            db_user.courses = [*current_courses, course.course_slug]

    # Required behavior: every teacher-created course must be in my_courses for that teacher.
    _record_created_course_for_teacher(db, current_user, course)

    db.commit()
    db.refresh(course)

    # Hard guarantee against edge cases: verify persistence in my_courses.
    _ensure_teacher_course_in_my_courses(db, current_user, course)
    return course

@router.put("/teacher-courses/{course_id}/pin")
def set_teacher_course_pin(
    course_id: int,
    payload: schemas.TeacherCoursePinUpdate,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_course_for_member_or_404(db, course_id, current_user)
    user_row = db.query(models.User).filter(models.User.username == current_user).first()
    if not user_row:
        raise HTTPException(status_code=404, detail="User not found")

    pinned_slugs = _normalize_string_list(user_row.pinned_courses)
    next_is_pinned = bool(payload.is_pinned)
    if next_is_pinned:
        if course.course_slug not in pinned_slugs:
            pinned_slugs.append(course.course_slug)
    else:
        pinned_slugs = [slug for slug in pinned_slugs if slug != course.course_slug]

    user_row.pinned_courses = pinned_slugs
    db.commit()
    return {
        "success": True,
        "course_id": course.id,
        "course_slug": course.course_slug,
        "is_pinned": next_is_pinned,
    }

@router.delete("/teacher-courses/{course_id}/leave")
def leave_teacher_course(
    course_id: int,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_course_for_member_or_404(db, course_id, current_user)
    if course.creator_username.lower() == current_user.lower():
        raise HTTPException(status_code=400, detail="Course creator cannot leave their own course")

    members = _normalize_members_list(course.members)
    if not _username_in_members(current_user, members):
        raise HTTPException(status_code=404, detail="You are not a member of this course")
    course.members = [item for item in members if item.lower() != current_user.lower()]

    (
        db.query(models.MyCourse)
        .filter(
            models.MyCourse.username == current_user,
            models.MyCourse.course_slug == course.course_slug,
        )
        .delete(synchronize_session=False)
    )

    user_row = db.query(models.User).filter(models.User.username == current_user).first()
    if user_row:
        current_courses = _normalize_string_list(user_row.courses)
        if course.course_slug in current_courses:
            user_row.courses = [slug for slug in current_courses if slug != course.course_slug]
        pinned_slugs = _normalize_string_list(user_row.pinned_courses)
        if course.course_slug in pinned_slugs:
            user_row.pinned_courses = [slug for slug in pinned_slugs if slug != course.course_slug]

    component_ids = [
        row.id
        for row in db.query(models.TeacherCourseComponent.id)
        .filter(models.TeacherCourseComponent.course_id == course.id)
        .all()
    ]
    if component_ids:
        submission_ids = [
            row.id
            for row in db.query(models.TeacherCourseComponentSubmission.id)
            .filter(
                models.TeacherCourseComponentSubmission.component_id.in_(component_ids),
                models.TeacherCourseComponentSubmission.submitted_by == current_user,
            )
            .all()
        ]
        _delete_submission_dependencies(db, submission_ids)
        (
            db.query(models.TeacherCourseComponentSubmission)
            .filter(
                models.TeacherCourseComponentSubmission.component_id.in_(component_ids),
                models.TeacherCourseComponentSubmission.submitted_by == current_user,
            )
            .delete(synchronize_session=False)
        )
    (
        db.query(models.TeacherCourseDirectMessage)
        .filter(
            models.TeacherCourseDirectMessage.course_id == course.id,
            or_(
                models.TeacherCourseDirectMessage.sender_username == current_user,
                models.TeacherCourseDirectMessage.recipient_username == current_user,
            ),
        )
        .delete(synchronize_session=False)
    )

    db.commit()
    return {
        "success": True,
        "course_id": course.id,
        "course_slug": course.course_slug,
        "left_username": current_user,
    }

@router.put("/teacher-courses/{course_id}", response_model=schemas.TeacherCourseOut)
def update_teacher_course(
    course_id: int,
    payload: schemas.TeacherCourseUpdate,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_owned_course_or_404(db, course_id, current_user)
    name = payload.name.strip()
    description = payload.description.strip()

    if not name or not description:
        raise HTTPException(status_code=400, detail="Course name and description are required")

    course.name = name
    course.description = description

    my_course_rows = (
        db.query(models.MyCourse)
        .filter(models.MyCourse.course_slug == course.course_slug)
        .all()
    )
    for row in my_course_rows:
        row.course_name = name

    db.commit()
    db.refresh(course)
    return course

@router.put("/teacher-courses/{course_id}/password")
def update_teacher_course_password(
    course_id: int,
    payload: schemas.TeacherCoursePasswordUpdate,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_owned_course_or_404(db, course_id, current_user)
    old_password = payload.old_password.strip()
    new_password = payload.new_password.strip()

    if not old_password or not new_password:
        raise HTTPException(status_code=400, detail="Old password and new password are required")
    if len(new_password) < 4:
        raise HTTPException(status_code=400, detail="New password must be at least 4 characters")
    if not auth.verify_password(old_password, course.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect")

    course.password_hash = auth.get_password_hash(new_password)
    db.commit()
    return {"success": True}

@router.get("/teacher-courses/{course_id}/members", response_model=list[schemas.TeacherCourseMemberOut])
def get_teacher_course_members(
    course_id: int,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_course_for_member_or_404(db, course_id, current_user)
    members, changed = _normalize_course_members(course)
    creator_key = course.creator_username.lower()
    if changed:
        course.members = members
        db.commit()

    user_rows = (
        db.query(models.User.username, models.User.score, models.User.is_teacher, models.User.avatar_mime_type, models.User.avatar_crop)
        .filter(models.User.username.in_(members))
        .all()
    )
    user_meta = {row.username: row for row in user_rows}

    ordered_members = sorted(members, key=lambda item: item.lower())
    payload = []
    for username in ordered_members:
        row = user_meta.get(username)
        crop = row.avatar_crop if row and isinstance(row.avatar_crop, dict) else {}
        scale = float(crop.get("scale", 1.0)) if crop else 1.0
        offset_x = float(crop.get("offsetX", 0.0)) if crop else 0.0
        offset_y = float(crop.get("offsetY", 0.0)) if crop else 0.0
        payload.append(
            {
                "username": username,
                "is_creator": username.lower() == creator_key,
                "is_teacher": bool(row.is_teacher) if row else False,
                "score": int(row.score) if row and row.score is not None else 0,
                "avatar_url": f"/api/users/{username}/avatar" if row and row.avatar_mime_type else None,
                "avatar_scale": scale,
                "avatar_offset_x": offset_x,
                "avatar_offset_y": offset_y,
            }
        )
    return payload

@router.get(
    "/teacher-courses/{course_id}/messages",
    response_model=list[schemas.TeacherCourseMessageOut],
)
def get_my_teacher_course_messages(
    course_id: int,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_course_for_member_or_404(db, course_id, current_user)
    rows = (
        db.query(models.Notification)
        .filter(
            models.Notification.username == current_user,
            models.Notification.type == "course_message",
            models.Notification.course_slug == course.course_slug,
        )
        .order_by(models.Notification.created_at.desc())
        .all()
    )
    return rows

@router.post(
    "/teacher-courses/{course_id}/messages",
    response_model=schemas.TeacherCourseMessageOut,
    status_code=status.HTTP_201_CREATED,
)
def send_teacher_course_message(
    course_id: int,
    payload: schemas.TeacherCourseMessageCreate,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_course_for_member_or_404(db, course_id, current_user)
    members, changed = _normalize_course_members(course)
    if changed:
        course.members = members
        db.commit()

    recipient_username = payload.recipient_username.strip()
    text = payload.message.strip()
    if not recipient_username:
        raise HTTPException(status_code=400, detail="Recipient username is required")
    if not text:
        raise HTTPException(status_code=400, detail="Message cannot be empty")
    if not _username_in_members(recipient_username, members):
        raise HTTPException(status_code=404, detail="Recipient is not a member of this course")
    if recipient_username.lower() == current_user.lower():
        raise HTTPException(status_code=400, detail="You cannot send a message to yourself")

    recipient_user = db.query(models.User.username).filter(models.User.username == recipient_username).first()
    if not recipient_user:
        raise HTTPException(status_code=404, detail="Recipient user not found")

    sender_copy = models.Notification(
        id=str(uuid.uuid4()),
        username=current_user,
        type="course_message",
        title=f"You to {recipient_username}",
        message=text,
        time_ago="Just now",
        unread=False,
        icon="MSG",
        course_slug=course.course_slug,
    )
    recipient_copy = models.Notification(
        id=str(uuid.uuid4()),
        username=recipient_username,
        type="course_message",
        title=f"Message from {current_user}",
        message=text,
        time_ago="Just now",
        unread=True,
        icon="MSG",
        course_slug=course.course_slug,
    )
    db.add(sender_copy)
    db.add(recipient_copy)
    db.commit()
    db.refresh(sender_copy)
    return sender_copy

@router.get(
    "/teacher-courses/{course_id}/chat/threads",
    response_model=list[schemas.TeacherCourseChatThreadOut],
)
def get_teacher_course_chat_threads(
    course_id: int,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_course_for_member_or_404(db, course_id, current_user)
    members, changed = _normalize_course_members(course)
    if changed:
        course.members = members
        db.commit()

    rows = (
        db.query(models.TeacherCourseDirectMessage)
        .filter(
            models.TeacherCourseDirectMessage.course_id == course.id,
            or_(
                models.TeacherCourseDirectMessage.sender_username == current_user,
                models.TeacherCourseDirectMessage.recipient_username == current_user,
            ),
        )
        .order_by(models.TeacherCourseDirectMessage.created_at.desc(), models.TeacherCourseDirectMessage.id.desc())
        .all()
    )

    by_peer: dict[str, dict] = {}
    for row in rows:
        is_sent = row.sender_username.lower() == current_user.lower()
        peer_username = row.recipient_username if is_sent else row.sender_username
        key = peer_username.lower()
        if key not in by_peer:
            by_peer[key] = {
                "peer_username": peer_username,
                "last_message": row.message,
                "last_message_at": row.created_at,
                "last_sender_username": row.sender_username,
                "unread_count": 0,
            }
        if row.recipient_username.lower() == current_user.lower() and not row.is_read:
            by_peer[key]["unread_count"] += 1

    payload = list(by_peer.values())
    payload.sort(key=lambda item: item["last_message_at"] or datetime.min, reverse=True)
    return payload

@router.get(
    "/teacher-courses/{course_id}/chat/{peer_username}",
    response_model=list[schemas.TeacherCourseChatMessageOut],
)
def get_teacher_course_chat_messages(
    course_id: int,
    peer_username: str,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_course_for_member_or_404(db, course_id, current_user)
    members, changed = _normalize_course_members(course)
    if changed:
        course.members = members
        db.commit()

    peer = _resolve_chat_peer_or_400(peer_username, current_user, members)
    rows = (
        db.query(models.TeacherCourseDirectMessage)
        .filter(
            models.TeacherCourseDirectMessage.course_id == course.id,
            or_(
                (
                    (models.TeacherCourseDirectMessage.sender_username == current_user) &
                    (models.TeacherCourseDirectMessage.recipient_username == peer)
                ),
                (
                    (models.TeacherCourseDirectMessage.sender_username == peer) &
                    (models.TeacherCourseDirectMessage.recipient_username == current_user)
                ),
            ),
        )
        .order_by(models.TeacherCourseDirectMessage.created_at.asc(), models.TeacherCourseDirectMessage.id.asc())
        .all()
    )

    marked = False
    for row in rows:
        if row.recipient_username.lower() == current_user.lower() and row.sender_username.lower() == peer.lower() and not row.is_read:
            row.is_read = True
            marked = True
    if marked:
        db.commit()
        rows = (
            db.query(models.TeacherCourseDirectMessage)
            .filter(
                models.TeacherCourseDirectMessage.course_id == course.id,
                or_(
                    (
                        (models.TeacherCourseDirectMessage.sender_username == current_user) &
                        (models.TeacherCourseDirectMessage.recipient_username == peer)
                    ),
                    (
                        (models.TeacherCourseDirectMessage.sender_username == peer) &
                        (models.TeacherCourseDirectMessage.recipient_username == current_user)
                    ),
                ),
            )
            .order_by(models.TeacherCourseDirectMessage.created_at.asc(), models.TeacherCourseDirectMessage.id.asc())
            .all()
        )

    return [_serialize_direct_message(row) for row in rows]

@router.post(
    "/teacher-courses/{course_id}/chat/{peer_username}",
    response_model=schemas.TeacherCourseChatMessageOut,
    status_code=status.HTTP_201_CREATED,
)
def send_teacher_course_chat_message(
    course_id: int,
    peer_username: str,
    payload: schemas.TeacherCourseChatMessageCreate,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_course_for_member_or_404(db, course_id, current_user)
    members, changed = _normalize_course_members(course)
    if changed:
        course.members = members
        db.commit()

    peer = _resolve_chat_peer_or_400(peer_username, current_user, members)
    text = payload.message.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    row = models.TeacherCourseDirectMessage(
        course_id=course.id,
        sender_username=current_user,
        recipient_username=peer,
        message=text,
        is_read=False,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _serialize_direct_message(row)

@router.delete("/teacher-courses/{course_id}/members/{member_username}")
def remove_teacher_course_member(
    course_id: int,
    member_username: str,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_owned_course_or_404(db, course_id, current_user)
    target_username = member_username.strip()
    if not target_username:
        raise HTTPException(status_code=400, detail="Member username is required")
    if target_username.lower() == course.creator_username.lower():
        raise HTTPException(status_code=400, detail="Course creator cannot be removed")

    members = _normalize_members_list(course.members)
    existing_keys = {item.lower() for item in members}
    if target_username.lower() not in existing_keys:
        raise HTTPException(status_code=404, detail="Member not found in this course")

    next_members = [item for item in members if item.lower() != target_username.lower()]
    course.members = next_members

    (
        db.query(models.MyCourse)
        .filter(
            models.MyCourse.username == target_username,
            models.MyCourse.course_slug == course.course_slug,
        )
        .delete(synchronize_session=False)
    )

    user_row = db.query(models.User).filter(models.User.username == target_username).first()
    if user_row:
        current_courses = _normalize_string_list(user_row.courses)
        if course.course_slug in current_courses:
            user_row.courses = [slug for slug in current_courses if slug != course.course_slug]
        pinned_slugs = _normalize_string_list(user_row.pinned_courses)
        if course.course_slug in pinned_slugs:
            user_row.pinned_courses = [slug for slug in pinned_slugs if slug != course.course_slug]

    component_ids = [
        row.id
        for row in db.query(models.TeacherCourseComponent.id)
        .filter(models.TeacherCourseComponent.course_id == course.id)
        .all()
    ]
    if component_ids:
        submission_ids = [
            row.id
            for row in db.query(models.TeacherCourseComponentSubmission.id)
            .filter(
                models.TeacherCourseComponentSubmission.component_id.in_(component_ids),
                models.TeacherCourseComponentSubmission.submitted_by == target_username,
            )
            .all()
        ]
        _delete_submission_dependencies(db, submission_ids)
        (
            db.query(models.TeacherCourseComponentSubmission)
            .filter(
                models.TeacherCourseComponentSubmission.component_id.in_(component_ids),
                models.TeacherCourseComponentSubmission.submitted_by == target_username,
            )
            .delete(synchronize_session=False)
        )
    (
        db.query(models.TeacherCourseDirectMessage)
        .filter(
            models.TeacherCourseDirectMessage.course_id == course.id,
            or_(
                models.TeacherCourseDirectMessage.sender_username == target_username,
                models.TeacherCourseDirectMessage.recipient_username == target_username,
            ),
        )
        .delete(synchronize_session=False)
    )

    db.commit()
    return {"success": True, "removed_member": target_username, "remaining_members": len(next_members)}

@router.get("/teacher-courses/{course_id}/sections", response_model=list[schemas.TeacherCourseSectionOut])
def get_teacher_course_sections(
    course_id: int,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_course_for_member_or_404(db, course_id, current_user)
    return _serialize_sections_for_course(db, course.id, course.creator_username)

@router.post(
    "/teacher-courses/{course_id}/sections",
    response_model=list[schemas.TeacherCourseSectionOut],
    status_code=status.HTTP_201_CREATED,
)
def create_teacher_course_section(
    course_id: int,
    payload: schemas.TeacherCourseSectionCreate,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_owned_course_or_404(db, course_id, current_user)
    title = _normalize_section_title(payload.title)
    sections, _ = _materialize_missing_sections_for_course(db, course.id, current_user)

    if any(row.title.lower() == title.lower() for row in sections):
        raise HTTPException(status_code=400, detail="A section with this title already exists")

    ordered_sections = sorted(sections, key=lambda row: (row.display_order, row.id))
    insert_index = payload.insert_index if payload.insert_index is not None else len(ordered_sections)
    insert_index = max(0, min(insert_index, len(ordered_sections)))

    section = models.TeacherCourseSection(
        course_id=course.id,
        title=title,
        created_by=current_user,
        display_order=len(ordered_sections) + 1,
    )
    db.add(section)
    db.flush()

    ordered_sections.insert(insert_index, section)
    _normalize_section_orders(ordered_sections)
    db.commit()
    return _serialize_sections_for_course(db, course.id, current_user)

@router.put(
    "/teacher-courses/{course_id}/sections/reorder",
    response_model=list[schemas.TeacherCourseSectionOut],
)
def reorder_teacher_course_sections(
    course_id: int,
    payload: schemas.TeacherCourseSectionReorder,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_owned_course_or_404(db, course_id, current_user)
    sections, _ = _materialize_missing_sections_for_course(db, course.id, current_user)
    section_by_id = {row.id: row for row in sections}
    existing_ids = sorted(section_by_id.keys())
    ordered_ids = list(payload.ordered_section_ids or [])

    if sorted(ordered_ids) != existing_ids:
        raise HTTPException(status_code=400, detail="ordered_section_ids must include all section ids exactly once")

    ordered_sections = [section_by_id[section_id] for section_id in ordered_ids]
    for row in ordered_sections:
        if row.created_by != current_user:
            raise HTTPException(status_code=403, detail="Only the section creator can reorder this section")
    _normalize_section_orders(ordered_sections)
    db.commit()
    return _serialize_sections_for_course(db, course.id, current_user)

@router.put(
    "/teacher-courses/{course_id}/sections/{section_id}",
    response_model=schemas.TeacherCourseSectionOut,
)
def update_teacher_course_section(
    course_id: int,
    section_id: int,
    payload: schemas.TeacherCourseSectionUpdate,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_owned_course_or_404(db, course_id, current_user)
    sections, _ = _materialize_missing_sections_for_course(db, course.id, current_user)
    section = next((row for row in sections if row.id == section_id), None)
    if not section:
        raise HTTPException(status_code=404, detail="Section not found")
    if section.created_by != current_user:
        raise HTTPException(status_code=403, detail="Only the section creator can edit this section")

    next_title = _normalize_section_title(payload.title)
    for row in sections:
        if row.id != section.id and row.title.lower() == next_title.lower():
            raise HTTPException(status_code=400, detail="A section with this title already exists")

    old_title = section.title
    section.title = next_title

    if old_title.lower() != next_title.lower():
        component_rows = (
            db.query(models.TeacherCourseComponent)
            .filter(models.TeacherCourseComponent.course_id == course.id)
            .all()
        )
        for component in component_rows:
            section_title, plain_description, responses_enabled = _decode_component_description(component.description)
            if section_title.lower() != old_title.lower():
                continue
            component.description = _encode_section_and_description(next_title, plain_description, responses_enabled)

    db.commit()
    db.refresh(section)
    component_counts = _component_count_by_section_title(db, course.id)
    return _serialize_section(section, component_counts.get(section.title, 0))

@router.delete("/teacher-courses/{course_id}/sections/{section_id}")
def delete_teacher_course_section(
    course_id: int,
    section_id: int,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_owned_course_or_404(db, course_id, current_user)
    sections, _ = _materialize_missing_sections_for_course(db, course.id, current_user)
    section = next((row for row in sections if row.id == section_id), None)
    if not section:
        raise HTTPException(status_code=404, detail="Section not found")
    if section.created_by != current_user:
        raise HTTPException(status_code=403, detail="Only the section creator can delete this section")

    component_rows = (
        db.query(models.TeacherCourseComponent)
        .filter(models.TeacherCourseComponent.course_id == course.id)
        .all()
    )
    deleted_component_ids: list[int] = []
    for component in component_rows:
        section_title, _ = _decode_section_and_description(component.description)
        if section_title.lower() != section.title.lower():
            continue
        deleted_component_ids.append(component.id)
        db.delete(component)

    db.delete(section)
    remaining_sections = [row for row in sections if row.id != section.id]
    _normalize_section_orders(sorted(remaining_sections, key=lambda row: (row.display_order, row.id)))
    db.commit()
    return {
        "success": True,
        "deleted_section_id": section_id,
        "deleted_component_ids": deleted_component_ids,
    }

@router.get("/teacher-courses/{course_id}/components", response_model=list[schemas.TeacherCourseComponentOut])
def get_teacher_course_components(
    course_id: int,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_course_for_member_or_404(db, course_id, current_user)
    rows = (
        db.query(models.TeacherCourseComponent)
        .options(
            joinedload(models.TeacherCourseComponent.file),
            joinedload(models.TeacherCourseComponent.extra_files),
        )
        .filter(models.TeacherCourseComponent.course_id == course.id)
        .order_by(models.TeacherCourseComponent.display_order.asc(), models.TeacherCourseComponent.created_at.asc())
        .all()
    )
    return [_serialize_component(row) for row in rows]

@router.put(
    "/teacher-courses/{course_id}/components/reorder",
    response_model=list[schemas.TeacherCourseComponentOut],
)
def reorder_teacher_course_components(
    course_id: int,
    payload: schemas.TeacherCourseComponentReorder,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_owned_course_or_404(db, course_id, current_user)
    current_rows = (
        db.query(models.TeacherCourseComponent)
        .options(
            joinedload(models.TeacherCourseComponent.file),
            joinedload(models.TeacherCourseComponent.extra_files),
        )
        .filter(models.TeacherCourseComponent.course_id == course.id)
        .order_by(
            models.TeacherCourseComponent.display_order.asc(),
            models.TeacherCourseComponent.created_at.asc(),
            models.TeacherCourseComponent.id.asc(),
        )
        .all()
    )
    component_by_id = {row.id: row for row in current_rows}
    existing_ids = sorted(component_by_id.keys())
    ordered_ids = list(payload.ordered_component_ids or [])

    if sorted(ordered_ids) != existing_ids:
        raise HTTPException(status_code=400, detail="ordered_component_ids must include all component ids exactly once")

    current_ids = [row.id for row in current_rows]
    moved_ids = {ordered_id for index, ordered_id in enumerate(ordered_ids) if ordered_id != current_ids[index]}
    for component_id in moved_ids:
        row = component_by_id.get(component_id)
        if row and row.created_by != current_user:
            raise HTTPException(status_code=403, detail="Only the component creator can reorder this item")

    ordered_rows = [component_by_id[component_id] for component_id in ordered_ids]
    _normalize_component_orders(ordered_rows)
    db.commit()

    refreshed_rows = (
        db.query(models.TeacherCourseComponent)
        .options(
            joinedload(models.TeacherCourseComponent.file),
            joinedload(models.TeacherCourseComponent.extra_files),
        )
        .filter(models.TeacherCourseComponent.course_id == course.id)
        .order_by(
            models.TeacherCourseComponent.display_order.asc(),
            models.TeacherCourseComponent.created_at.asc(),
            models.TeacherCourseComponent.id.asc(),
        )
        .all()
    )
    return [_serialize_component(row) for row in refreshed_rows]

@router.post(
    "/teacher-courses/{course_id}/components",
    response_model=schemas.TeacherCourseComponentOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_teacher_course_component(
    course_id: int,
    item_type: str = Form(...),
    title: str = Form(...),
    description: str = Form(""),
    responses_enabled: str | None = Form(None),
    resource_url: str | None = Form(None),
    due_at: datetime | None = Form(None),
    file: UploadFile | None = File(None),
    files: list[UploadFile] | None = File(None),
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_owned_course_or_404(db, course_id, current_user)
    item_type = _normalize_component_type(item_type)
    title = title.strip()
    section_title, plain_description, embedded_responses_enabled = _decode_component_description(description)
    normalized_section_title = _normalize_section_title(section_title)
    resource_url = (resource_url or "").strip() or None

    if item_type not in ALLOWED_COMPONENT_TYPES:
        allowed = ", ".join(sorted(ALLOWED_COMPONENT_TYPES))
        raise HTTPException(status_code=400, detail=f"Invalid component type. Allowed: {allowed}")

    if not title:
        raise HTTPException(status_code=400, detail="Component title is required")

    if item_type in {"assignment", "quiz", "exam"} and due_at is None:
        raise HTTPException(status_code=400, detail=f"{item_type.title()} requires a deadline")

    if item_type in {"lesson", "video", "pdf"}:
        due_at = None

    parsed_responses_enabled = _parse_form_bool(
        responses_enabled,
        default=_resolve_responses_enabled(item_type, embedded_responses_enabled),
    )
    description = _encode_section_and_description(
        normalized_section_title,
        plain_description,
        parsed_responses_enabled,
    )

    uploaded_files = await _read_component_uploads(item_type, file, files)
    if item_type in {"video", "pdf"} and len(uploaded_files) == 0:
        raise HTTPException(status_code=400, detail=f"{item_type.upper()} component requires an uploaded file")

    if item_type in COMPONENT_TYPES_WITH_UPLOAD:
        resource_url = None
    if item_type == "pdf":
        _enforce_pdf_files_limit(db, course.id)

    _ensure_section_exists_for_course(db, course.id, normalized_section_title, current_user)

    max_order = (
        db.query(func.max(models.TeacherCourseComponent.display_order))
        .filter(models.TeacherCourseComponent.course_id == course.id)
        .scalar()
    )
    next_order = (max_order or 0) + 1

    component = models.TeacherCourseComponent(
        course_id=course.id,
        item_type=item_type,
        title=title,
        description=description,
        resource_url=resource_url,
        due_at=due_at,
        display_order=next_order,
        created_by=current_user,
    )

    db.add(component)
    db.flush()

    if uploaded_files:
        first_filename, first_mime, first_size, first_bytes = uploaded_files[0]
        db.add(
            models.TeacherCourseComponentFile(
                component_id=component.id,
                filename=first_filename,
                mime_type=first_mime,
                file_size=first_size,
                file_data=first_bytes,
            )
        )
        for filename, mime_type, file_size, file_bytes in uploaded_files[1:]:
            db.add(
                models.TeacherCourseComponentExtraFile(
                    component_id=component.id,
                    filename=filename,
                    mime_type=mime_type,
                    file_size=file_size,
                    file_data=file_bytes,
                )
            )

    db.commit()
    component = (
        db.query(models.TeacherCourseComponent)
        .options(
            joinedload(models.TeacherCourseComponent.file),
            joinedload(models.TeacherCourseComponent.extra_files),
        )
        .filter(models.TeacherCourseComponent.id == component.id)
        .first()
    )
    return _serialize_component(component)

@router.put(
    "/teacher-courses/{course_id}/components/{component_id}",
    response_model=schemas.TeacherCourseComponentOut,
)
async def update_teacher_course_component(
    course_id: int,
    component_id: int,
    item_type: str = Form(...),
    title: str = Form(...),
    description: str = Form(""),
    responses_enabled: str | None = Form(None),
    resource_url: str | None = Form(None),
    due_at: datetime | None = Form(None),
    remove_file: str | None = Form(None),
    remove_file_ids: str | None = Form(None),
    file: UploadFile | None = File(None),
    files: list[UploadFile] | None = File(None),
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_owned_course_or_404(db, course_id, current_user)
    component = (
        db.query(models.TeacherCourseComponent)
        .options(
            joinedload(models.TeacherCourseComponent.file),
            joinedload(models.TeacherCourseComponent.extra_files),
        )
        .filter(
            models.TeacherCourseComponent.id == component_id,
            models.TeacherCourseComponent.course_id == course.id,
        )
        .first()
    )
    if not component:
        raise HTTPException(status_code=404, detail="Component not found")
    if component.created_by != current_user:
        raise HTTPException(status_code=403, detail="Only the component creator can edit this item")

    item_type = _normalize_component_type(item_type)
    title = title.strip()
    section_title, plain_description, embedded_responses_enabled = _decode_component_description(description)
    normalized_section_title = _normalize_section_title(section_title)
    _, _, existing_embedded_responses_enabled = _decode_component_description(component.description)
    resource_url = (resource_url or "").strip() or None
    should_remove_file = _parse_form_bool(remove_file, default=False)
    remove_file_ids_list = _parse_form_int_list(remove_file_ids)

    if item_type not in ALLOWED_COMPONENT_TYPES:
        allowed = ", ".join(sorted(ALLOWED_COMPONENT_TYPES))
        raise HTTPException(status_code=400, detail=f"Invalid component type. Allowed: {allowed}")

    if not title:
        raise HTTPException(status_code=400, detail="Component title is required")

    if item_type in {"assignment", "quiz", "exam"} and due_at is None:
        raise HTTPException(status_code=400, detail=f"{item_type.title()} requires a deadline")

    if item_type in {"lesson", "video", "pdf"}:
        due_at = None

    parsed_responses_enabled = _parse_form_bool(
        responses_enabled,
        default=_resolve_responses_enabled(
            item_type,
            embedded_responses_enabled if embedded_responses_enabled is not None else existing_embedded_responses_enabled,
        ),
    )
    description = _encode_section_and_description(
        normalized_section_title,
        plain_description,
        parsed_responses_enabled,
    )

    uploaded_files = await _read_component_uploads(item_type, file, files)

    # Keep files only for component types that support attachments.
    if item_type not in COMPONENT_TYPES_WITH_UPLOAD:
        should_remove_file = True
    if item_type in COMPONENT_TYPES_WITH_UPLOAD:
        resource_url = None
    if item_type == "pdf":
        _enforce_pdf_files_limit(db, course.id, exclude_component_id=component.id)

    _ensure_section_exists_for_course(db, course.id, normalized_section_title, current_user)

    existing_file_count = (1 if component.file is not None else 0) + len(component.extra_files or [])
    if should_remove_file:
        _clear_component_uploaded_files(db, component)
        existing_file_count = 0
    elif remove_file_ids_list:
        remove_ids = set(remove_file_ids_list)
        if 0 in remove_ids and component.file is not None:
            db.delete(component.file)
            db.flush()
        for row in list(component.extra_files or []):
            if row.id in remove_ids:
                db.delete(row)
        db.flush()
        existing_file_count = (1 if component.file is not None else 0) + len(component.extra_files or [])

    if uploaded_files:
        if item_type in {"video", "pdf"}:
            _clear_component_uploaded_files(db, component)
            first_filename, first_mime, first_size, first_bytes = uploaded_files[0]
            db.add(
                models.TeacherCourseComponentFile(
                    component_id=component.id,
                    filename=first_filename,
                    mime_type=first_mime,
                    file_size=first_size,
                    file_data=first_bytes,
                )
            )
            existing_file_count = 1
        else:
            for filename, mime_type, file_size, file_bytes in uploaded_files:
                if component.file is None:
                    db.add(
                        models.TeacherCourseComponentFile(
                            component_id=component.id,
                            filename=filename,
                            mime_type=mime_type,
                            file_size=file_size,
                            file_data=file_bytes,
                        )
                    )
                else:
                    db.add(
                        models.TeacherCourseComponentExtraFile(
                            component_id=component.id,
                            filename=filename,
                            mime_type=mime_type,
                            file_size=file_size,
                            file_data=file_bytes,
                        )
                    )
            db.flush()
            existing_file_count = (1 if component.file is not None else 0) + len(component.extra_files or [])
            if existing_file_count > MAX_COMPONENT_FILES_PER_ITEM:
                raise HTTPException(
                    status_code=400,
                    detail=f"Maximum {MAX_COMPONENT_FILES_PER_ITEM} files are allowed for {item_type}",
                )

    if item_type in {"video", "pdf"} and existing_file_count == 0:
        raise HTTPException(status_code=400, detail=f"{item_type.upper()} component requires an uploaded file")

    component.item_type = item_type
    component.title = title
    component.description = description
    component.resource_url = resource_url
    component.due_at = due_at

    db.commit()
    component = (
        db.query(models.TeacherCourseComponent)
        .options(
            joinedload(models.TeacherCourseComponent.file),
            joinedload(models.TeacherCourseComponent.extra_files),
        )
        .filter(models.TeacherCourseComponent.id == component.id)
        .first()
    )
    return _serialize_component(component)

@router.delete("/teacher-courses/{course_id}/components/{component_id}")
def delete_teacher_course_component(
    course_id: int,
    component_id: int,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_owned_course_or_404(db, course_id, current_user)
    component = (
        db.query(models.TeacherCourseComponent)
        .filter(
            models.TeacherCourseComponent.id == component_id,
            models.TeacherCourseComponent.course_id == course.id,
        )
        .first()
    )
    if not component:
        raise HTTPException(status_code=404, detail="Component not found")
    if component.created_by != current_user:
        raise HTTPException(status_code=403, detail="Only the component creator can delete this item")

    db.delete(component)
    db.commit()
    return {"success": True, "deleted_component_id": component_id, "course_id": course_id}

@router.get("/teacher-courses/{course_id}/components/{component_id}/file")
def download_teacher_course_component_file(
    course_id: int,
    component_id: int,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_course_for_member_or_404(db, course_id, current_user)
    component = (
        db.query(models.TeacherCourseComponent)
        .options(
            joinedload(models.TeacherCourseComponent.file),
            joinedload(models.TeacherCourseComponent.extra_files),
        )
        .filter(
            models.TeacherCourseComponent.id == component_id,
            models.TeacherCourseComponent.course_id == course.id,
        )
        .first()
    )
    if not component:
        raise HTTPException(status_code=404, detail="Component not found")

    file_row = component.file
    if file_row:
        return Response(
            content=file_row.file_data,
            media_type=file_row.mime_type or "application/octet-stream",
            headers={"Content-Disposition": _build_content_disposition(file_row.filename or "component-file", "component-file")},
        )

    first_extra = sorted(
        list(component.extra_files or []),
        key=lambda row: (row.created_at or datetime.min, row.id or 0),
    )
    if not first_extra:
        raise HTTPException(status_code=404, detail="No file found for this component")

    fallback_file = first_extra[0]
    return Response(
        content=fallback_file.file_data,
        media_type=fallback_file.mime_type or "application/octet-stream",
        headers={"Content-Disposition": _build_content_disposition(fallback_file.filename or "component-file", "component-file")},
    )

@router.get("/teacher-courses/{course_id}/components/{component_id}/files/{file_id}")
def download_teacher_course_component_extra_file(
    course_id: int,
    component_id: int,
    file_id: int,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_course_for_member_or_404(db, course_id, current_user)
    component_exists = (
        db.query(models.TeacherCourseComponent.id)
        .filter(
            models.TeacherCourseComponent.id == component_id,
            models.TeacherCourseComponent.course_id == course.id,
        )
        .first()
    )
    if not component_exists:
        raise HTTPException(status_code=404, detail="Component not found")

    file_row = (
        db.query(models.TeacherCourseComponentExtraFile)
        .filter(
            models.TeacherCourseComponentExtraFile.id == file_id,
            models.TeacherCourseComponentExtraFile.component_id == component_id,
        )
        .first()
    )
    if not file_row:
        raise HTTPException(status_code=404, detail="File not found")

    return Response(
        content=file_row.file_data,
        media_type=file_row.mime_type or "application/octet-stream",
        headers={"Content-Disposition": _build_content_disposition(file_row.filename or "component-file", "component-file")},
    )

@router.get(
    "/teacher-courses/{course_id}/my-submissions",
    response_model=list[schemas.TeacherCourseComponentSubmissionOut],
)
def get_my_course_submissions(
    course_id: int,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_course_for_member_or_404(db, course_id, current_user)
    current_user_row = db.query(models.User).filter(models.User.username == current_user).first()
    if not (current_user_row and bool(current_user_row.is_teacher)):
        candidate_components = (
            db.query(models.TeacherCourseComponent)
            .filter(models.TeacherCourseComponent.course_id == course.id)
            .all()
        )
        changed = False
        for component in candidate_components:
            _, created = _ensure_auto_zero_submission_for_user(
                db,
                course=course,
                component=component,
                username=current_user,
            )
            changed = changed or created
        if changed:
            db.commit()

    rows = (
        db.query(models.TeacherCourseComponentSubmission)
        .options(
            joinedload(models.TeacherCourseComponentSubmission.files),
            joinedload(models.TeacherCourseComponentSubmission.review),
        )
        .join(
            models.TeacherCourseComponent,
            models.TeacherCourseComponent.id == models.TeacherCourseComponentSubmission.component_id,
        )
        .filter(
            models.TeacherCourseComponent.course_id == course.id,
            models.TeacherCourseComponentSubmission.submitted_by == current_user,
        )
        .order_by(models.TeacherCourseComponentSubmission.updated_at.desc())
        .all()
    )
    return [_serialize_submission(row, course.id) for row in rows]

@router.get(
    "/teacher-courses/{course_id}/components/{component_id}/submissions",
    response_model=list[schemas.TeacherCourseComponentSubmissionOut],
)
def get_teacher_course_component_submissions(
    course_id: int,
    component_id: int,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_owned_course_or_404(db, course_id, current_user)
    component = (
        db.query(models.TeacherCourseComponent)
        .filter(
            models.TeacherCourseComponent.id == component_id,
            models.TeacherCourseComponent.course_id == course.id,
        )
        .first()
    )
    if not component:
        raise HTTPException(status_code=404, detail="Component not found")

    members, members_changed = _normalize_course_members(course)
    if members_changed:
        course.members = members
    member_user_rows = (
        db.query(models.User.username, models.User.is_teacher)
        .filter(models.User.username.in_(members))
        .all()
    )
    teacher_by_username = {str(row.username or "").lower(): bool(row.is_teacher) for row in member_user_rows}
    eligible_usernames = [
        member for member in members
        if not teacher_by_username.get(str(member or "").lower(), False)
    ]
    changed = False
    for username in eligible_usernames:
        _, created = _ensure_auto_zero_submission_for_user(
            db,
            course=course,
            component=component,
            username=username,
        )
        changed = changed or created
    if changed or members_changed:
        db.commit()

    rows = (
        db.query(models.TeacherCourseComponentSubmission)
        .options(
            joinedload(models.TeacherCourseComponentSubmission.files),
            joinedload(models.TeacherCourseComponentSubmission.review),
        )
        .filter(models.TeacherCourseComponentSubmission.component_id == component_id)
        .order_by(
            models.TeacherCourseComponentSubmission.updated_at.desc(),
            models.TeacherCourseComponentSubmission.created_at.desc(),
        )
        .all()
    )
    return [_serialize_submission(row, course.id, teacher_view=True) for row in rows]

@router.put(
    "/teacher-courses/{course_id}/components/{component_id}/my-submission",
    response_model=schemas.TeacherCourseComponentSubmissionOut,
)
async def upsert_my_course_component_submission(
    course_id: int,
    component_id: int,
    answer_text: str = Form(""),
    remove_file: str | None = Form(None),
    remove_file_ids: str | None = Form(None),
    file: UploadFile | None = File(None),
    files: list[UploadFile] | None = File(None),
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_course_for_member_or_404(db, course_id, current_user)
    component = (
        db.query(models.TeacherCourseComponent)
        .filter(
            models.TeacherCourseComponent.id == component_id,
            models.TeacherCourseComponent.course_id == course.id,
        )
        .first()
    )
    if not component:
        raise HTTPException(status_code=404, detail="Component not found")

    _, _, embedded_responses_enabled = _decode_component_description(component.description)
    if not _resolve_responses_enabled(component.item_type, embedded_responses_enabled):
        raise HTTPException(status_code=400, detail="Responses are disabled for this component")
    if _is_deadline_closed(component.due_at):
        raise HTTPException(status_code=400, detail="Closed. Deadline passed.")

    submission = (
        db.query(models.TeacherCourseComponentSubmission)
        .options(
            joinedload(models.TeacherCourseComponentSubmission.files),
            joinedload(models.TeacherCourseComponentSubmission.review),
        )
        .filter(
            models.TeacherCourseComponentSubmission.component_id == component.id,
            models.TeacherCourseComponentSubmission.submitted_by == current_user,
        )
        .first()
    )

    next_answer = (answer_text or "").strip()
    should_remove_all_files = _parse_form_bool(remove_file, default=False)
    selected_remove_file_ids = set(_parse_form_int_list(remove_file_ids))
    incoming_files: list[UploadFile] = []
    if file is not None:
        incoming_files.append(file)
    if files:
        incoming_files.extend([row for row in files if row is not None])

    remaining_legacy_file = bool(submission and submission.file_data)
    existing_file_rows = list(submission.files or []) if submission else []

    if should_remove_all_files:
        selected_remove_file_ids.update([row.id for row in existing_file_rows])
        selected_remove_file_ids.add(0)

    if submission:
        for row in existing_file_rows:
            if row.id in selected_remove_file_ids:
                db.delete(row)

    if 0 in selected_remove_file_ids and submission:
        submission.file_name = None
        submission.file_mime_type = None
        submission.file_size = None
        submission.file_data = None
        remaining_legacy_file = False

    keep_existing_count = sum(1 for row in existing_file_rows if row.id not in selected_remove_file_ids)
    if keep_existing_count + len(incoming_files) > MAX_SUBMISSION_FILES_PER_SUBMISSION:
        raise HTTPException(
            status_code=400,
            detail=f"Maximum {MAX_SUBMISSION_FILES_PER_SUBMISSION} files are allowed per submission",
        )

    pending_uploads: list[tuple[str, str, int, bytes]] = []
    for upload in incoming_files:
        upload_bytes = await upload.read()
        if not upload_bytes:
            raise HTTPException(status_code=400, detail="Uploaded file is empty")
        if len(upload_bytes) > MAX_SUBMISSION_FILE_SIZE_BYTES:
            raise HTTPException(status_code=400, detail="Each submission file must be <= 50MB")
        pending_uploads.append(
            (
                (upload.filename or "submission-file").strip()[:255] or "submission-file",
                (upload.content_type or "application/octet-stream")[:100],
                len(upload_bytes),
                upload_bytes,
            )
        )

    if submission is None:
        submission = models.TeacherCourseComponentSubmission(
            component_id=component.id,
            submitted_by=current_user,
            answer_text=next_answer,
            file_name=None,
            file_mime_type=None,
            file_size=None,
            file_data=None,
        )
        db.add(submission)
        db.flush()
    else:
        submission.answer_text = next_answer

    for filename, mime_type, file_size, file_bytes in pending_uploads:
        db.add(
            models.TeacherCourseSubmissionFile(
                submission_id=submission.id,
                filename=filename,
                mime_type=mime_type,
                file_size=file_size,
                file_data=file_bytes,
            )
        )

    has_any_files = bool(remaining_legacy_file) or keep_existing_count > 0 or len(pending_uploads) > 0
    if not next_answer and not has_any_files:
        raise HTTPException(status_code=400, detail="Please provide an answer text or at least one file")

    db.commit()
    submission = (
        db.query(models.TeacherCourseComponentSubmission)
        .options(
            joinedload(models.TeacherCourseComponentSubmission.files),
            joinedload(models.TeacherCourseComponentSubmission.review),
        )
        .filter(models.TeacherCourseComponentSubmission.id == submission.id)
        .first()
    )
    return _serialize_submission(submission, course.id)

@router.put(
    "/teacher-courses/{course_id}/components/{component_id}/submissions/{submission_id}/grade",
    response_model=schemas.TeacherCourseComponentSubmissionOut,
)
def grade_teacher_course_component_submission(
    course_id: int,
    component_id: int,
    submission_id: int,
    payload: schemas.TeacherCourseSubmissionGradeUpdate,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_owned_course_or_404(db, course_id, current_user)
    submission = (
        db.query(models.TeacherCourseComponentSubmission)
        .options(
            joinedload(models.TeacherCourseComponentSubmission.files),
            joinedload(models.TeacherCourseComponentSubmission.review),
        )
        .join(
            models.TeacherCourseComponent,
            models.TeacherCourseComponent.id == models.TeacherCourseComponentSubmission.component_id,
        )
        .filter(
            models.TeacherCourseComponent.course_id == course.id,
            models.TeacherCourseComponent.id == component_id,
            models.TeacherCourseComponentSubmission.id == submission_id,
            models.TeacherCourseComponentSubmission.component_id == component_id,
        )
        .first()
    )
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found")

    review = submission.review
    if review is None:
        review = models.TeacherCourseSubmissionReview(submission_id=submission.id)
        db.add(review)
    review.score = int(payload.score)
    review.feedback = (payload.feedback or "").strip() or None
    review.graded_by = current_user
    review.graded_at = datetime.utcnow()

    db.commit()
    submission = (
        db.query(models.TeacherCourseComponentSubmission)
        .options(
            joinedload(models.TeacherCourseComponentSubmission.files),
            joinedload(models.TeacherCourseComponentSubmission.review),
        )
        .filter(models.TeacherCourseComponentSubmission.id == submission.id)
        .first()
    )
    return _serialize_submission(submission, course.id, teacher_view=True)

@router.put(
    "/teacher-courses/{course_id}/components/{component_id}/my-submission/appeal",
    response_model=schemas.TeacherCourseComponentSubmissionOut,
)
def create_or_update_my_submission_appeal(
    course_id: int,
    component_id: int,
    payload: schemas.TeacherCourseSubmissionAppealCreate,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_course_for_member_or_404(db, course_id, current_user)
    submission = (
        db.query(models.TeacherCourseComponentSubmission)
        .options(
            joinedload(models.TeacherCourseComponentSubmission.files),
            joinedload(models.TeacherCourseComponentSubmission.review),
        )
        .join(
            models.TeacherCourseComponent,
            models.TeacherCourseComponent.id == models.TeacherCourseComponentSubmission.component_id,
        )
        .filter(
            models.TeacherCourseComponent.course_id == course.id,
            models.TeacherCourseComponent.id == component_id,
            models.TeacherCourseComponentSubmission.component_id == component_id,
            models.TeacherCourseComponentSubmission.submitted_by == current_user,
        )
        .first()
    )
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found")

    review = submission.review
    if review is None or review.score is None:
        raise HTTPException(status_code=400, detail="Your submission has not been graded yet")
    review.appeal_text = payload.message.strip()
    review.appeal_status = "pending"
    review.appeal_response = None
    review.appeal_updated_at = datetime.utcnow()

    db.commit()
    submission = (
        db.query(models.TeacherCourseComponentSubmission)
        .options(
            joinedload(models.TeacherCourseComponentSubmission.files),
            joinedload(models.TeacherCourseComponentSubmission.review),
        )
        .filter(models.TeacherCourseComponentSubmission.id == submission.id)
        .first()
    )
    return _serialize_submission(submission, course.id)

@router.put(
    "/teacher-courses/{course_id}/components/{component_id}/submissions/{submission_id}/appeal-response",
    response_model=schemas.TeacherCourseComponentSubmissionOut,
)
def respond_to_submission_appeal(
    course_id: int,
    component_id: int,
    submission_id: int,
    payload: schemas.TeacherCourseSubmissionAppealResponseUpdate,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_owned_course_or_404(db, course_id, current_user)
    submission = (
        db.query(models.TeacherCourseComponentSubmission)
        .options(
            joinedload(models.TeacherCourseComponentSubmission.files),
            joinedload(models.TeacherCourseComponentSubmission.review),
        )
        .join(
            models.TeacherCourseComponent,
            models.TeacherCourseComponent.id == models.TeacherCourseComponentSubmission.component_id,
        )
        .filter(
            models.TeacherCourseComponent.course_id == course.id,
            models.TeacherCourseComponent.id == component_id,
            models.TeacherCourseComponentSubmission.id == submission_id,
            models.TeacherCourseComponentSubmission.component_id == component_id,
        )
        .first()
    )
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found")

    review = submission.review
    if review is None or not (review.appeal_text or "").strip():
        raise HTTPException(status_code=400, detail="No appeal found for this submission")

    review.appeal_response = payload.response.strip()
    review.appeal_status = _normalize_appeal_status(payload.status, default="resolved")
    review.appeal_updated_at = datetime.utcnow()

    db.commit()
    submission = (
        db.query(models.TeacherCourseComponentSubmission)
        .options(
            joinedload(models.TeacherCourseComponentSubmission.files),
            joinedload(models.TeacherCourseComponentSubmission.review),
        )
        .filter(models.TeacherCourseComponentSubmission.id == submission.id)
        .first()
    )
    return _serialize_submission(submission, course.id, teacher_view=True)

@router.get("/teacher-courses/{course_id}/components/{component_id}/submissions/{submission_id}/files/{file_id}")
def download_teacher_course_component_submission_file(
    course_id: int,
    component_id: int,
    submission_id: int,
    file_id: int,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_owned_course_or_404(db, course_id, current_user)
    submission = (
        db.query(models.TeacherCourseComponentSubmission)
        .join(
            models.TeacherCourseComponent,
            models.TeacherCourseComponent.id == models.TeacherCourseComponentSubmission.component_id,
        )
        .filter(
            models.TeacherCourseComponent.course_id == course.id,
            models.TeacherCourseComponent.id == component_id,
            models.TeacherCourseComponentSubmission.id == submission_id,
            models.TeacherCourseComponentSubmission.component_id == component_id,
        )
        .first()
    )
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found")

    if file_id == 0:
        if not submission.file_data:
            raise HTTPException(status_code=404, detail="Submission file not found")
        return Response(
            content=submission.file_data,
            media_type=submission.file_mime_type or "application/octet-stream",
            headers={"Content-Disposition": _build_content_disposition(submission.file_name or "submission-file", "submission-file")},
        )

    file_row = (
        db.query(models.TeacherCourseSubmissionFile)
        .filter(
            models.TeacherCourseSubmissionFile.id == file_id,
            models.TeacherCourseSubmissionFile.submission_id == submission.id,
        )
        .first()
    )
    if not file_row:
        raise HTTPException(status_code=404, detail="Submission file not found")

    return Response(
        content=file_row.file_data,
        media_type=file_row.mime_type or "application/octet-stream",
        headers={"Content-Disposition": _build_content_disposition(file_row.filename or "submission-file", "submission-file")},
    )

@router.get("/teacher-courses/{course_id}/components/{component_id}/submissions/{submission_id}/file")
def download_teacher_course_component_submission_first_file(
    course_id: int,
    component_id: int,
    submission_id: int,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_owned_course_or_404(db, course_id, current_user)
    submission = (
        db.query(models.TeacherCourseComponentSubmission)
        .options(joinedload(models.TeacherCourseComponentSubmission.files))
        .join(
            models.TeacherCourseComponent,
            models.TeacherCourseComponent.id == models.TeacherCourseComponentSubmission.component_id,
        )
        .filter(
            models.TeacherCourseComponent.course_id == course.id,
            models.TeacherCourseComponent.id == component_id,
            models.TeacherCourseComponentSubmission.id == submission_id,
            models.TeacherCourseComponentSubmission.component_id == component_id,
        )
        .first()
    )
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found")

    first_file = sorted(
        list(submission.files or []),
        key=lambda row: (row.created_at or datetime.min, row.id or 0),
    )
    if first_file:
        return download_teacher_course_component_submission_file(
            course_id,
            component_id,
            submission_id,
            first_file[0].id,
            db,
            current_user,
        )
    if submission.file_data:
        return download_teacher_course_component_submission_file(
            course_id,
            component_id,
            submission_id,
            0,
            db,
            current_user,
        )
    raise HTTPException(status_code=404, detail="Submission file not found")

@router.get("/teacher-courses/{course_id}/components/{component_id}/my-submission/files/{file_id}")
def download_my_course_component_submission_file(
    course_id: int,
    component_id: int,
    file_id: int,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_course_for_member_or_404(db, course_id, current_user)
    component = (
        db.query(models.TeacherCourseComponent.id)
        .filter(
            models.TeacherCourseComponent.id == component_id,
            models.TeacherCourseComponent.course_id == course.id,
        )
        .first()
    )
    if not component:
        raise HTTPException(status_code=404, detail="Component not found")

    submission = (
        db.query(models.TeacherCourseComponentSubmission)
        .options(joinedload(models.TeacherCourseComponentSubmission.files))
        .filter(
            models.TeacherCourseComponentSubmission.component_id == component_id,
            models.TeacherCourseComponentSubmission.submitted_by == current_user,
        )
        .first()
    )
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found")

    if file_id == 0:
        if not submission.file_data:
            raise HTTPException(status_code=404, detail="No submission file found")
        return Response(
            content=submission.file_data,
            media_type=submission.file_mime_type or "application/octet-stream",
            headers={"Content-Disposition": _build_content_disposition(submission.file_name or "submission-file", "submission-file")},
        )

    file_row = (
        db.query(models.TeacherCourseSubmissionFile)
        .filter(
            models.TeacherCourseSubmissionFile.id == file_id,
            models.TeacherCourseSubmissionFile.submission_id == submission.id,
        )
        .first()
    )
    if not file_row:
        raise HTTPException(status_code=404, detail="No submission file found")

    return Response(
        content=file_row.file_data,
        media_type=file_row.mime_type or "application/octet-stream",
        headers={"Content-Disposition": _build_content_disposition(file_row.filename or "submission-file", "submission-file")},
    )

@router.get("/teacher-courses/{course_id}/components/{component_id}/my-submission/file")
def download_my_course_component_submission_first_file(
    course_id: int,
    component_id: int,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_course_for_member_or_404(db, course_id, current_user)
    submission = (
        db.query(models.TeacherCourseComponentSubmission)
        .options(joinedload(models.TeacherCourseComponentSubmission.files))
        .join(
            models.TeacherCourseComponent,
            models.TeacherCourseComponent.id == models.TeacherCourseComponentSubmission.component_id,
        )
        .filter(
            models.TeacherCourseComponent.course_id == course.id,
            models.TeacherCourseComponent.id == component_id,
            models.TeacherCourseComponentSubmission.component_id == component_id,
            models.TeacherCourseComponentSubmission.submitted_by == current_user,
        )
        .first()
    )
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found")

    first_file = sorted(
        list(submission.files or []),
        key=lambda row: (row.created_at or datetime.min, row.id or 0),
    )
    if first_file:
        return download_my_course_component_submission_file(
            course_id,
            component_id,
            first_file[0].id,
            db,
            current_user,
        )
    if submission.file_data:
        return download_my_course_component_submission_file(
            course_id,
            component_id,
            0,
            db,
            current_user,
        )
    raise HTTPException(status_code=404, detail="No submission file found")


@router.delete("/teacher-courses/{course_id}")
def delete_teacher_course(
    course_id: int,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_teacher_courses_user),
):
    course = _get_owned_course_or_404(db, course_id, current_user)

    course_slug = course.course_slug
    course_name = course.name

    component_ids = [
        row.id
        for row in db.query(models.TeacherCourseComponent.id)
        .filter(models.TeacherCourseComponent.course_id == course.id)
        .all()
    ]
    if component_ids:
        (
            db.query(models.TeacherCourseComponentExtraFile)
            .filter(models.TeacherCourseComponentExtraFile.component_id.in_(component_ids))
            .delete(synchronize_session=False)
        )
        (
            db.query(models.TeacherCourseComponentFile)
            .filter(models.TeacherCourseComponentFile.component_id.in_(component_ids))
            .delete(synchronize_session=False)
        )
        submission_ids = [
            row.id
            for row in db.query(models.TeacherCourseComponentSubmission.id)
            .filter(models.TeacherCourseComponentSubmission.component_id.in_(component_ids))
            .all()
        ]
        _delete_submission_dependencies(db, submission_ids)
        (
            db.query(models.TeacherCourseComponentSubmission)
            .filter(models.TeacherCourseComponentSubmission.component_id.in_(component_ids))
            .delete(synchronize_session=False)
        )
    (
        db.query(models.TeacherCourseDirectMessage)
        .filter(models.TeacherCourseDirectMessage.course_id == course.id)
        .delete(synchronize_session=False)
    )

    # Remove all course components.
    (
        db.query(models.TeacherCourseComponent)
        .filter(models.TeacherCourseComponent.course_id == course.id)
        .delete(synchronize_session=False)
    )
    (
        db.query(models.TeacherCourseSection)
        .filter(models.TeacherCourseSection.course_id == course.id)
        .delete(synchronize_session=False)
    )

    # Remove from global course table.
    db.delete(course)

    # Remove from all users' my_courses entries.
    (
        db.query(models.MyCourse)
        .filter(models.MyCourse.course_slug == course_slug)
        .delete(synchronize_session=False)
    )

    # Remove slug from all users profile courses list.
    all_users = db.query(models.User).all()
    for user in all_users:
        course_list = _normalize_string_list(user.courses)
        if course_slug in course_list:
            user.courses = [slug for slug in course_list if slug != course_slug]
        pinned_slugs = _normalize_string_list(user.pinned_courses)
        if course_slug in pinned_slugs:
            user.pinned_courses = [slug for slug in pinned_slugs if slug != course_slug]

    db.commit()
    return {
        "success": True,
        "deleted_course_id": course_id,
        "deleted_course_slug": course_slug,
        "deleted_course_name": course_name,
    }

