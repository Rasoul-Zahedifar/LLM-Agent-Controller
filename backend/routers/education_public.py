# backend/routers/education_public.py
"""Public read-only bundles for education UI (quiz, practice bank, daily MCQ)."""
import json

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

import models.models as models
from common import education_content
from common.education_content import CONTENT_DIR
from common.utils.database import get_db

router = APIRouter()


def _fallback_json(filename: str) -> dict:
    p = CONTENT_DIR / filename
    try:
        with open(p, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {"sections": []} if "quiz" in filename or "questionbank" in filename else {"questions": []}


def _try_seed(db: Session) -> None:
    try:
        education_content.seed_from_json_files(db)
    except Exception as e:
        db.rollback()
        print(f"[education_public] seed warning: {e}")


@router.get("/quiz")
def get_quiz_bundle(db: Session = Depends(get_db)):
    _try_seed(db)
    if db.query(models.EducationQuizProblem).first():
        return education_content.quiz_bundle(db)
    return _fallback_json("quiz.json")


@router.get("/questionbank")
def get_questionbank_bundle(db: Session = Depends(get_db)):
    _try_seed(db)
    if db.query(models.EducationPracticeProblem).first():
        return education_content.questionbank_bundle(db)
    return _fallback_json("questionbank.json")


@router.get("/daily-question-bank")
def get_daily_question_bank(db: Session = Depends(get_db)):
    _try_seed(db)
    if db.query(models.DailyMcqQuestion).first():
        return education_content.daily_question_bank_dict(db)
    return _fallback_json("question-bank.json")
