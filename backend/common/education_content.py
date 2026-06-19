# backend/common/education_content.py
"""Education quiz / practice / daily MCQ persistence and JSON seeding."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from sqlalchemy import func
from sqlalchemy.orm import Session

import models.models as models

# File lives in backend/common/ — project root is two levels up from backend/
_PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
CONTENT_DIR = _PROJECT_ROOT / "frontend" / "public" / "content"


def _content_path(name: str) -> Path:
    return CONTENT_DIR / name


def _load_json(path: Path, default: Any) -> Any:
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


def valid_lesson_slugs() -> List[str]:
    courses = _load_json(_content_path("courses.json"), [])
    out: List[str] = []
    if isinstance(courses, list):
        for c in courses:
            if isinstance(c, dict):
                s = str(c.get("slug") or "").strip()
                if s:
                    out.append(s)
    return out or ["ackermann", "pole-placement"]


def _quiz_section_order() -> List[str]:
    data = _load_json(_content_path("quiz.json"), {})
    secs = data.get("sections") if isinstance(data, dict) else None
    if not isinstance(secs, list):
        return []
    return [str(s.get("course") or "").strip() for s in secs if isinstance(s, dict) and s.get("course")]


def _questionbank_section_order() -> List[str]:
    data = _load_json(_content_path("questionbank.json"), {})
    secs = data.get("sections") if isinstance(data, dict) else None
    if not isinstance(secs, list):
        return []
    return [str(s.get("course") or "").strip() for s in secs if isinstance(s, dict) and s.get("course")]


def seed_from_json_files(db: Session) -> None:
    """One-time import per table when empty."""
    if not db.query(models.EducationQuizProblem).first():
        quiz = _load_json(_content_path("quiz.json"), {})
        for section in quiz.get("sections") or []:
            if not isinstance(section, dict):
                continue
            slug = str(section.get("course") or "").strip()
            if not slug:
                continue
            dlim = section.get("default_time_limit_seconds")
            try:
                dlim_i = int(dlim) if dlim is not None else None
            except (TypeError, ValueError):
                dlim_i = None
            meta = models.EducationQuizLessonMeta(
                lesson_slug=slug,
                default_time_limit_seconds=dlim_i,
            )
            db.merge(meta)
            for order, prob in enumerate(section.get("problems") or []):
                if not isinstance(prob, dict):
                    continue
                try:
                    disp = int(prob.get("id"))
                except (TypeError, ValueError):
                    continue
                opts = prob.get("options") or []
                if not isinstance(opts, list) or len(opts) < 2:
                    continue
                tl = prob.get("time_limit_seconds")
                try:
                    tl_i = int(tl) if tl is not None else None
                except (TypeError, ValueError):
                    tl_i = None
                db.add(
                    models.EducationQuizProblem(
                        lesson_slug=slug,
                        display_id=disp,
                        question_html=str(prob.get("question") or ""),
                        options_json=list(opts),
                        correct_option=int(prob.get("correct_option", 0)),
                        solution_html=str(prob.get("solution") or ""),
                        time_limit_seconds=tl_i,
                        sort_order=order,
                    )
                )
        db.commit()

    if not db.query(models.EducationPracticeProblem).first():
        qb = _load_json(_content_path("questionbank.json"), {})
        for section in qb.get("sections") or []:
            if not isinstance(section, dict):
                continue
            slug = str(section.get("course") or "").strip()
            if not slug:
                continue
            for order, prob in enumerate(section.get("problems") or []):
                if not isinstance(prob, dict):
                    continue
                try:
                    disp = int(prob.get("id"))
                except (TypeError, ValueError):
                    continue
                db.add(
                    models.EducationPracticeProblem(
                        lesson_slug=slug,
                        display_id=disp,
                        title=str(prob.get("title") or "")[:512] or None,
                        question_html=str(prob.get("question") or ""),
                        solution_html=str(prob.get("solution") or ""),
                        sort_order=order,
                    )
                )
        db.commit()

    if not db.query(models.DailyMcqQuestion).first():
        bank = _load_json(_content_path("question-bank.json"), {})
        for q in bank.get("questions") or []:
            if not isinstance(q, dict):
                continue
            opts = q.get("options") or []
            if not isinstance(opts, list) or len(opts) != 4:
                continue
            slug = str(q.get("category") or "").strip()
            if not slug:
                continue
            row = models.DailyMcqQuestion(
                lesson_slug=slug,
                question=str(q.get("question") or ""),
                options_json=opts,
                correct_answer=int(q.get("correct_answer", 0)),
                score=int(q.get("score", 10)),
            )
            db.add(row)
        db.commit()


def quiz_bundle(db: Session) -> Dict[str, Any]:
    order = _quiz_section_order()
    slugs = [r[0] for r in db.query(models.EducationQuizProblem.lesson_slug).distinct().all()]
    seen = set(slugs)
    # JSON is the source of truth for which lessons should appear in quiz UI.
    # If a slug is not in quiz.json, do not expose it from DB-only rows.
    ordered_slugs = list(order) if order else ([s for s in order if s in seen] + sorted(seen - set(order)))

    metas = {m.lesson_slug: m for m in db.query(models.EducationQuizLessonMeta).all()}
    quiz_json = _load_json(_content_path("quiz.json"), {})
    json_sections_by_slug: Dict[str, Dict[str, Any]] = {}
    if isinstance(quiz_json, dict):
        for sec in quiz_json.get("sections") or []:
            if not isinstance(sec, dict):
                continue
            sec_slug = str(sec.get("course") or "").strip()
            if sec_slug:
                json_sections_by_slug[sec_slug] = sec

    sections: List[Dict[str, Any]] = []
    for slug in ordered_slugs:
        if slug in json_sections_by_slug:
            sec = json_sections_by_slug[slug]
            probs = sec.get("problems") or []
            if not isinstance(probs, list):
                probs = []
            mapped_probs: List[Dict[str, Any]] = []
            for i, p in enumerate(probs):
                if not isinstance(p, dict):
                    continue
                try:
                    pid = int(p.get("id", i + 1))
                except (TypeError, ValueError):
                    pid = i + 1
                item: Dict[str, Any] = {
                    "id": pid,
                    "question": str(p.get("question") or ""),
                    "options": list(p.get("options") or []),
                    "correct_option": int(p.get("correct_option", 0)),
                    "solution": str(p.get("solution") or ""),
                }
                try:
                    tl = p.get("time_limit_seconds")
                    if tl is not None:
                        item["time_limit_seconds"] = int(tl)
                except (TypeError, ValueError):
                    pass
                mapped_probs.append(item)
            out_sec: Dict[str, Any] = {"course": slug, "problems": mapped_probs}
            fallback_default = sec.get("default_time_limit_seconds")
            try:
                if fallback_default is not None:
                    out_sec["default_time_limit_seconds"] = int(fallback_default)
            except (TypeError, ValueError):
                pass
            sections.append(out_sec)
            continue

        probs = (
            db.query(models.EducationQuizProblem)
            .filter(models.EducationQuizProblem.lesson_slug == slug)
            .order_by(models.EducationQuizProblem.sort_order, models.EducationQuizProblem.display_id)
            .all()
        )
        sec: Dict[str, Any] = {
            "course": slug,
            "problems": [
                {
                    "id": p.display_id,
                    "question": p.question_html,
                    "options": list(p.options_json or []),
                    "correct_option": p.correct_option,
                    "solution": p.solution_html,
                    **({"time_limit_seconds": p.time_limit_seconds} if p.time_limit_seconds is not None else {}),
                }
                for p in probs
            ],
        }
        m = metas.get(slug)
        if m and m.default_time_limit_seconds is not None:
            sec["default_time_limit_seconds"] = m.default_time_limit_seconds
        elif slug in json_sections_by_slug:
            fallback_default = json_sections_by_slug[slug].get("default_time_limit_seconds")
            try:
                if fallback_default is not None:
                    sec["default_time_limit_seconds"] = int(fallback_default)
            except (TypeError, ValueError):
                pass
        if not sec["problems"] and slug in json_sections_by_slug:
            fallback_probs = json_sections_by_slug[slug].get("problems") or []
            if isinstance(fallback_probs, list):
                mapped_probs: List[Dict[str, Any]] = []
                for i, p in enumerate(fallback_probs):
                    if not isinstance(p, dict):
                        continue
                    try:
                        pid = int(p.get("id", i + 1))
                    except (TypeError, ValueError):
                        pid = i + 1
                    item: Dict[str, Any] = {
                        "id": pid,
                        "question": str(p.get("question") or ""),
                        "options": list(p.get("options") or []),
                        "correct_option": int(p.get("correct_option", 0)),
                        "solution": str(p.get("solution") or ""),
                    }
                    try:
                        tl = p.get("time_limit_seconds")
                        if tl is not None:
                            item["time_limit_seconds"] = int(tl)
                    except (TypeError, ValueError):
                        pass
                    mapped_probs.append(item)
                sec["problems"] = mapped_probs
        sections.append(sec)

    return {"sections": sections}


def questionbank_bundle(db: Session) -> Dict[str, Any]:
    order = _questionbank_section_order()
    slugs = [r[0] for r in db.query(models.EducationPracticeProblem.lesson_slug).distinct().all()]
    ai_slugs = [
        r[0]
        for r in (
            db.query(models.AiGeneratedPracticeQuestion.lesson_slug)
            .filter(models.AiGeneratedPracticeQuestion.status == "accepted")
            .distinct()
            .all()
        )
    ]
    slugs.extend(ai_slugs)
    seen = set(slugs)
    ordered_slugs = [s for s in order if s in seen] + sorted(seen - set(order))

    # Keep static JSON as a fallback source for newly added lessons that may not
    # exist in DB yet (DB seeding is currently one-time when table is empty).
    qb_json = _load_json(_content_path("questionbank.json"), {})
    json_sections_by_slug: Dict[str, Dict[str, Any]] = {}
    if isinstance(qb_json, dict):
        for sec in qb_json.get("sections") or []:
            if not isinstance(sec, dict):
                continue
            sec_slug = str(sec.get("course") or "").strip()
            if sec_slug:
                json_sections_by_slug[sec_slug] = sec

    sections: List[Dict[str, Any]] = []
    for slug in ordered_slugs:
        probs = (
            db.query(models.EducationPracticeProblem)
            .filter(models.EducationPracticeProblem.lesson_slug == slug)
            .order_by(models.EducationPracticeProblem.sort_order, models.EducationPracticeProblem.display_id)
            .all()
        )
        accepted_ai = (
            db.query(models.AiGeneratedPracticeQuestion)
            .filter(
                models.AiGeneratedPracticeQuestion.lesson_slug == slug,
                models.AiGeneratedPracticeQuestion.status == "accepted",
            )
            .order_by(models.AiGeneratedPracticeQuestion.created_at.asc(), models.AiGeneratedPracticeQuestion.id.asc())
            .all()
        )
        if slug in json_sections_by_slug:
            base_probs = json_sections_by_slug[slug].get("problems") or []
            if not isinstance(base_probs, list):
                base_probs = []
            merged = [
                {
                    "id": int(p.get("id", i + 1)) if isinstance(p, dict) else i + 1,
                    "title": (p.get("title") if isinstance(p, dict) else None) or f"Question {i + 1}",
                    "question": str(p.get("question") or "") if isinstance(p, dict) else "",
                    "solution": str(p.get("solution") or "") if isinstance(p, dict) else "",
                }
                for i, p in enumerate(base_probs)
            ]
        else:
            merged = [
                {
                    "id": p.display_id,
                    "title": p.title or f"Question {p.display_id}",
                    "question": p.question_html,
                    "solution": p.solution_html,
                }
                for p in probs
            ]
        next_id = len(merged) + 1
        for ai in accepted_ai:
            merged.append(
                {
                    "id": next_id,
                    "title": ai.title or f"Question {next_id}",
                    "question": ai.question_html,
                    "solution": ai.solution_html,
                }
            )
            next_id += 1
        if not merged and slug in json_sections_by_slug:
            fallback_probs = json_sections_by_slug[slug].get("problems") or []
            if isinstance(fallback_probs, list):
                merged = [
                    {
                        "id": int(p.get("id", i + 1)) if isinstance(p, dict) else i + 1,
                        "title": (p.get("title") if isinstance(p, dict) else None) or f"Question {i + 1}",
                        "question": str(p.get("question") or "") if isinstance(p, dict) else "",
                        "solution": str(p.get("solution") or "") if isinstance(p, dict) else "",
                    }
                    for i, p in enumerate(fallback_probs)
                ]
        sections.append(
            {
                "course": slug,
                "problems": merged,
            }
        )

    # Include brand-new JSON-only sections that are not in DB yet.
    existing_section_slugs = {s.get("course") for s in sections if isinstance(s, dict)}
    for slug in order:
        if slug in existing_section_slugs:
            continue
        sec = json_sections_by_slug.get(slug)
        if not sec:
            continue
        probs = sec.get("problems") or []
        if not isinstance(probs, list):
            probs = []
        sections.append(
            {
                "course": slug,
                "problems": [
                    {
                        "id": int(p.get("id", i + 1)) if isinstance(p, dict) else i + 1,
                        "title": (p.get("title") if isinstance(p, dict) else None) or f"Question {i + 1}",
                        "question": str(p.get("question") or "") if isinstance(p, dict) else "",
                        "solution": str(p.get("solution") or "") if isinstance(p, dict) else "",
                    }
                    for i, p in enumerate(probs)
                ],
            }
        )
    return {"sections": sections}


def daily_question_bank_dict(db: Session) -> Dict[str, Any]:
    rows = db.query(models.DailyMcqQuestion).order_by(models.DailyMcqQuestion.id).all()
    questions = []
    for r in rows:
        questions.append(
            {
                "id": r.id,
                "question": r.question,
                "options": list(r.options_json or []),
                "correct_answer": r.correct_answer,
                "score": r.score,
                "category": r.lesson_slug,
                "created_at": r.created_at.isoformat() if r.created_at else None,
                "updated_at": r.updated_at.isoformat() if r.updated_at else None,
            }
        )
    return {"questions": questions}


# --- Admin: quiz problems ---
def admin_list_quiz_problems(db: Session, lesson_slug: str) -> List[Dict[str, Any]]:
    rows = (
        db.query(models.EducationQuizProblem)
        .filter(models.EducationQuizProblem.lesson_slug == lesson_slug)
        .order_by(models.EducationQuizProblem.sort_order, models.EducationQuizProblem.display_id)
        .all()
    )
    meta = db.query(models.EducationQuizLessonMeta).filter_by(lesson_slug=lesson_slug).first()
    return [
        {
            "lesson_slug": r.lesson_slug,
            "display_id": r.display_id,
            "question": r.question_html,
            "options": list(r.options_json or []),
            "correct_option": r.correct_option,
            "solution": r.solution_html,
            "time_limit_seconds": r.time_limit_seconds,
            "sort_order": r.sort_order,
            "default_time_limit_seconds": meta.default_time_limit_seconds if meta else None,
        }
        for r in rows
    ]


def admin_upsert_quiz_lesson_meta(db: Session, lesson_slug: str, default_time_limit_seconds: Optional[int]) -> None:
    row = db.query(models.EducationQuizLessonMeta).filter_by(lesson_slug=lesson_slug).first()
    if row:
        row.default_time_limit_seconds = default_time_limit_seconds
    else:
        db.add(
            models.EducationQuizLessonMeta(
                lesson_slug=lesson_slug,
                default_time_limit_seconds=default_time_limit_seconds,
            )
        )


def admin_create_quiz_problem(db: Session, lesson_slug: str, body: Dict[str, Any]) -> models.EducationQuizProblem:
    opts = body.get("options")
    if not isinstance(opts, list) or len(opts) < 2:
        raise ValueError("options must be a list with at least 2 entries")
    disp = body.get("display_id")
    if disp is None:
        mx = (
            db.query(func.max(models.EducationQuizProblem.display_id))
            .filter(models.EducationQuizProblem.lesson_slug == lesson_slug)
            .scalar()
        )
        disp = int(mx or 0) + 1
    else:
        disp = int(disp)
    mx_sort = (
        db.query(func.max(models.EducationQuizProblem.sort_order))
        .filter(models.EducationQuizProblem.lesson_slug == lesson_slug)
        .scalar()
    )
    sort_order = int(mx_sort if mx_sort is not None else -1) + 1
    row = models.EducationQuizProblem(
        lesson_slug=lesson_slug,
        display_id=disp,
        question_html=str(body.get("question") or ""),
        options_json=list(opts),
        correct_option=int(body.get("correct_option", 0)),
        solution_html=str(body.get("solution") or ""),
        time_limit_seconds=int(body["time_limit_seconds"]) if body.get("time_limit_seconds") is not None else None,
        sort_order=int(body.get("sort_order", sort_order)),
    )
    db.add(row)
    if "default_time_limit_seconds" in body:
        admin_upsert_quiz_lesson_meta(db, lesson_slug, body.get("default_time_limit_seconds"))
    db.commit()
    db.refresh(row)
    return row


def admin_update_quiz_problem(
    db: Session, lesson_slug: str, display_id: int, body: Dict[str, Any]
) -> models.EducationQuizProblem:
    row = (
        db.query(models.EducationQuizProblem)
        .filter(
            models.EducationQuizProblem.lesson_slug == lesson_slug,
            models.EducationQuizProblem.display_id == display_id,
        )
        .first()
    )
    if not row:
        raise LookupError("not_found")
    if "question" in body:
        row.question_html = str(body.get("question") or "")
    if "options" in body:
        opts = body.get("options")
        if not isinstance(opts, list) or len(opts) < 2:
            raise ValueError("invalid options")
        row.options_json = list(opts)
    if "correct_option" in body:
        row.correct_option = int(body["correct_option"])
    if "solution" in body:
        row.solution_html = str(body.get("solution") or "")
    if "time_limit_seconds" in body:
        v = body.get("time_limit_seconds")
        row.time_limit_seconds = int(v) if v is not None else None
    if "sort_order" in body:
        row.sort_order = int(body["sort_order"])
    if "default_time_limit_seconds" in body:
        admin_upsert_quiz_lesson_meta(db, lesson_slug, body.get("default_time_limit_seconds"))
    db.commit()
    db.refresh(row)
    return row


def admin_delete_quiz_problem(db: Session, lesson_slug: str, display_id: int) -> None:
    q = (
        db.query(models.EducationQuizProblem)
        .filter(
            models.EducationQuizProblem.lesson_slug == lesson_slug,
            models.EducationQuizProblem.display_id == display_id,
        )
    )
    if q.delete() == 0:
        raise LookupError("not_found")
    db.commit()


# --- Admin: practice ---
def admin_list_practice(db: Session, lesson_slug: str) -> List[Dict[str, Any]]:
    rows = (
        db.query(models.EducationPracticeProblem)
        .filter(models.EducationPracticeProblem.lesson_slug == lesson_slug)
        .order_by(models.EducationPracticeProblem.sort_order, models.EducationPracticeProblem.display_id)
        .all()
    )
    return [
        {
            "lesson_slug": r.lesson_slug,
            "display_id": r.display_id,
            "title": r.title,
            "question": r.question_html,
            "solution": r.solution_html,
            "sort_order": r.sort_order,
        }
        for r in rows
    ]


def admin_create_practice(db: Session, lesson_slug: str, body: Dict[str, Any]) -> models.EducationPracticeProblem:
    disp = body.get("display_id")
    if disp is None:
        mx = (
            db.query(func.max(models.EducationPracticeProblem.display_id))
            .filter(models.EducationPracticeProblem.lesson_slug == lesson_slug)
            .scalar()
        )
        disp = int(mx or 0) + 1
    else:
        disp = int(disp)
    mx_sort = (
        db.query(func.max(models.EducationPracticeProblem.sort_order))
        .filter(models.EducationPracticeProblem.lesson_slug == lesson_slug)
        .scalar()
    )
    sort_order = int(mx_sort if mx_sort is not None else -1) + 1
    row = models.EducationPracticeProblem(
        lesson_slug=lesson_slug,
        display_id=disp,
        title=(str(body.get("title") or "")[:512] or None),
        question_html=str(body.get("question") or ""),
        solution_html=str(body.get("solution") or ""),
        sort_order=int(body.get("sort_order", sort_order)),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def admin_update_practice(
    db: Session, lesson_slug: str, display_id: int, body: Dict[str, Any]
) -> models.EducationPracticeProblem:
    row = (
        db.query(models.EducationPracticeProblem)
        .filter(
            models.EducationPracticeProblem.lesson_slug == lesson_slug,
            models.EducationPracticeProblem.display_id == display_id,
        )
        .first()
    )
    if not row:
        raise LookupError("not_found")
    if "title" in body:
        row.title = str(body.get("title") or "")[:512] or None
    if "question" in body:
        row.question_html = str(body.get("question") or "")
    if "solution" in body:
        row.solution_html = str(body.get("solution") or "")
    if "sort_order" in body:
        row.sort_order = int(body["sort_order"])
    db.commit()
    db.refresh(row)
    return row


def admin_delete_practice(db: Session, lesson_slug: str, display_id: int) -> None:
    q = (
        db.query(models.EducationPracticeProblem)
        .filter(
            models.EducationPracticeProblem.lesson_slug == lesson_slug,
            models.EducationPracticeProblem.display_id == display_id,
        )
    )
    if q.delete() == 0:
        raise LookupError("not_found")
    db.commit()


# --- Admin: daily MCQ ---
def admin_list_daily(db: Session, lesson_slug: Optional[str] = None) -> List[Dict[str, Any]]:
    q = db.query(models.DailyMcqQuestion)
    if lesson_slug:
        q = q.filter(models.DailyMcqQuestion.lesson_slug == lesson_slug)
    rows = q.order_by(models.DailyMcqQuestion.id).all()
    return [
        {
            "id": r.id,
            "question": r.question,
            "options": list(r.options_json or []),
            "correct_answer": r.correct_answer,
            "score": r.score,
            "category": r.lesson_slug,
            "lesson_slug": r.lesson_slug,
        }
        for r in rows
    ]


def admin_create_daily(db: Session, body: Dict[str, Any]) -> models.DailyMcqQuestion:
    opts = body.get("options")
    if not isinstance(opts, list):
        opts = [body.get("optionA"), body.get("optionB"), body.get("optionC"), body.get("optionD")]
    if not isinstance(opts, list) or len(opts) != 4 or not all(str(x).strip() for x in opts):
        raise ValueError("four non-empty options required")
    slug = str(body.get("lesson_slug") or body.get("category") or "").strip()
    if not slug:
        raise ValueError("lesson_slug required")
    row = models.DailyMcqQuestion(
        lesson_slug=slug,
        question=str(body.get("question") or "").strip(),
        options_json=[str(x).strip() for x in opts],
        correct_answer=int(body.get("correct_answer", body.get("correctAnswer", 0))),
        score=int(body.get("score", 10)),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def admin_update_daily(db: Session, qid: int, body: Dict[str, Any]) -> models.DailyMcqQuestion:
    row = db.query(models.DailyMcqQuestion).filter(models.DailyMcqQuestion.id == qid).first()
    if not row:
        raise LookupError("not_found")
    if "question" in body:
        row.question = str(body.get("question") or "").strip()
    if "options" in body:
        opts = body["options"]
        if not isinstance(opts, list) or len(opts) != 4:
            raise ValueError("options must have length 4")
        row.options_json = [str(x).strip() for x in opts]
    elif all(k in body for k in ("optionA", "optionB", "optionC", "optionD")):
        row.options_json = [
            str(body["optionA"]).strip(),
            str(body["optionB"]).strip(),
            str(body["optionC"]).strip(),
            str(body["optionD"]).strip(),
        ]
    if "correct_answer" in body or "correctAnswer" in body:
        row.correct_answer = int(body.get("correct_answer", body.get("correctAnswer", 0)))
    if "score" in body:
        row.score = int(body["score"])
    if "lesson_slug" in body or "category" in body:
        slug = str(body.get("lesson_slug") or body.get("category") or "").strip()
        if slug:
            row.lesson_slug = slug
    db.commit()
    db.refresh(row)
    return row


def admin_delete_daily(db: Session, qid: int) -> None:
    if db.query(models.DailyMcqQuestion).filter(models.DailyMcqQuestion.id == qid).delete() == 0:
        raise LookupError("not_found")
    db.commit()


def quiz_correct_options_map(db: Session) -> Dict[str, Dict[int, int]]:
    """course_slug -> display_id -> correct_option (for monitoring)."""
    out: Dict[str, Dict[int, int]] = {}
    rows = db.query(models.EducationQuizProblem).all()
    for r in rows:
        out.setdefault(r.lesson_slug, {})[r.display_id] = r.correct_option
    return out


def quiz_question_counts(db: Session) -> Dict[str, int]:
    rows = (
        db.query(models.EducationQuizProblem.lesson_slug, func.count(models.EducationQuizProblem.id))
        .group_by(models.EducationQuizProblem.lesson_slug)
        .all()
    )
    return {str(s): int(c) for s, c in rows}
