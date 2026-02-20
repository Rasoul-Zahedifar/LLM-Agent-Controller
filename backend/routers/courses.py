# backend/routers/courses.py
import json

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import common.utils.auth as auth
from common.utils.database import Base, engine, get_db
import models.models as models
import models.schemas as schemas

router = APIRouter()
Base.metadata.create_all(bind=engine)


def _normalize_string_list(value) -> tuple[list[str], bool]:
    """
    Normalize legacy JSON/list/null values into a clean list[str].
    Returns (normalized, changed_flag).
    """
    if isinstance(value, list):
        normalized = [str(item).strip() for item in value if str(item).strip()]
        return normalized, normalized != value

    if value is None:
        return [], value is not None

    if isinstance(value, str):
        raw = value.strip()
        if not raw:
            return [], True
        try:
            parsed = json.loads(raw)
        except Exception:
            return [], True
        if isinstance(parsed, list):
            normalized = [str(item).strip() for item in parsed if str(item).strip()]
            return normalized, True
        return [], True

    return [], True

def _ensure_list(value):
    return value if isinstance(value, list) else []


def _upsert_my_course(
    db: Session,
    username: str,
    course_slug: str,
    course_name: str,
    join_code: str | None,
):
    row = (
        db.query(models.MyCourse)
        .filter(models.MyCourse.username == username, models.MyCourse.course_slug == course_slug)
        .first()
    )
    if row:
        row.course_name = course_name
        row.join_code = join_code
        return row

    row = models.MyCourse(
        username=username,
        course_slug=course_slug,
        course_name=course_name,
        join_code=join_code,
    )
    db.add(row)
    return row

def _ensure_my_course_row_exists(
    db: Session,
    username: str,
    course_slug: str,
    course_name: str,
    join_code: str | None,
):
    row = (
        db.query(models.MyCourse)
        .filter(models.MyCourse.username == username, models.MyCourse.course_slug == course_slug)
        .first()
    )
    if row:
        return row
    row = models.MyCourse(
        username=username,
        course_slug=course_slug,
        course_name=course_name,
        join_code=join_code,
    )
    db.add(row)
    return row


@router.get("/courses/my", response_model=list[schemas.MyCourseOut])
def get_my_courses(
    db: Session = Depends(get_db),
    current_user: str = Depends(auth.get_current_active_user),
):
    existing_my_rows = (
        db.query(models.MyCourse)
        .filter(models.MyCourse.username == current_user)
        .all()
    )
    existing_my_by_slug = {row.course_slug: row for row in existing_my_rows if row.course_slug}

    # Query A: courses created by current user.
    created_courses = (
        db.query(models.TeacherCourse)
        .filter(models.TeacherCourse.creator_username == current_user)
        .order_by(models.TeacherCourse.created_at.desc())
        .all()
    )
    # Query B: courses where current user is in members.
    all_courses = db.query(models.TeacherCourse).order_by(models.TeacherCourse.created_at.desc()).all()

    db_user = db.query(models.User).filter(models.User.username == current_user).first()
    user_courses, user_courses_changed = _normalize_string_list(db_user.courses if db_user else [])

    changed = bool(user_courses_changed)
    joined_courses_by_slug: dict[str, models.TeacherCourse] = {}

    for course in all_courses:
        members, members_changed = _normalize_string_list(course.members)
        if members_changed:
            course.members = members
            changed = True

        if current_user in members:
            joined_courses_by_slug[course.course_slug] = course

    # Union by course_slug: created + joined + slugs from users.courses + existing my_courses.
    union_by_slug: dict[str, models.TeacherCourse] = {}
    for course in created_courses:
        union_by_slug[course.course_slug] = course
    for slug, course in joined_courses_by_slug.items():
        union_by_slug[slug] = course
    for slug in user_courses:
        if slug and slug not in union_by_slug:
            course = db.query(models.TeacherCourse).filter(models.TeacherCourse.course_slug == slug).first()
            if course:
                union_by_slug[slug] = course
    for slug in existing_my_by_slug.keys():
        if slug and slug not in union_by_slug:
            course = db.query(models.TeacherCourse).filter(models.TeacherCourse.course_slug == slug).first()
            if course:
                union_by_slug[slug] = course

    for course in union_by_slug.values():
        _upsert_my_course(
            db=db,
            username=current_user,
            course_slug=course.course_slug,
            course_name=course.name,
            join_code=course.join_code,
        )
        changed = True
        if db_user and course.course_slug not in user_courses:
            user_courses.append(course.course_slug)
            changed = True

    if db_user:
        db_user.courses = user_courses

    if changed:
        db.commit()

    rows = (
        db.query(models.MyCourse)
        .filter(models.MyCourse.username == current_user)
        .order_by(models.MyCourse.created_at.desc())
        .all()
    )
    return rows


@router.post("/courses/join", response_model=schemas.CourseJoinResult)
def join_course(
    payload: schemas.CourseJoinRequest,
    db: Session = Depends(get_db),
    current_user: str = Depends(auth.get_current_active_user),
):
    code = payload.join_code.strip()
    password = payload.password.strip()
    if not code or not password:
        raise HTTPException(status_code=400, detail="Course code and password are required")

    course = db.query(models.TeacherCourse).filter(models.TeacherCourse.join_code == code).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course with this code does not exist")

    if not auth.verify_password(password, course.password_hash):
        raise HTTPException(status_code=400, detail="Incorrect course password")

    members, members_changed = _normalize_string_list(course.members)
    if members_changed:
        course.members = members
    if current_user not in members:
        course.members = [*members, current_user]

    _upsert_my_course(
        db=db,
        username=current_user,
        course_slug=course.course_slug,
        course_name=course.name,
        join_code=course.join_code,
    )

    db_user = db.query(models.User).filter(models.User.username == current_user).first()
    if db_user:
        current_courses = _ensure_list(db_user.courses)
        if course.course_slug not in current_courses:
            db_user.courses = [*current_courses, course.course_slug]

    db.commit()
    _ensure_my_course_row_exists(
        db=db,
        username=current_user,
        course_slug=course.course_slug,
        course_name=course.name,
        join_code=course.join_code,
    )
    db.commit()

    return {
        "course_slug": course.course_slug,
        "course_name": course.name,
        "join_code": course.join_code,
    }
