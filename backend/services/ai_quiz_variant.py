# backend/services/ai_quiz_variant.py
"""LLM helper: create a verified MCQ variant from a seed quiz problem (Delta Learning)."""
from __future__ import annotations

import re
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field, field_validator

from common.utils.make_llm import get_llm


class _LlmQuizVariant(BaseModel):
    question: str = Field(..., description="HTML stem similar in tone to the seed; different numbers/structure.")
    options: List[str] = Field(..., min_length=4, max_length=4)
    correct_option: int = Field(..., ge=0, le=3)
    solution: str = Field(..., description="HTML worked solution matching the correct option.")
    self_verified: bool = Field(
        ...,
        description="True only if stem, all distractors, and correct index were double-checked for consistency.",
    )
    verification_notes: str = Field(default="", description="One short sentence on what was checked.")

    @field_validator("options")
    @classmethod
    def _strip_opts(cls, v: List[str]) -> List[str]:
        out = [str(x).strip() for x in v]
        if any(len(x) < 1 for x in out):
            raise ValueError("empty option")
        return out


def _strip_html(s: str, max_len: int = 12000) -> str:
    t = re.sub(r"<script[^>]*>[\s\S]*?</script>", " ", s or "", flags=re.I)
    t = re.sub(r"<[^>]+>", " ", t)
    t = re.sub(r"\s+", " ", t).strip()
    return t[:max_len]


def _sanitize_html_fragment(s: str) -> str:
    t = re.sub(r"<script[^>]*>[\s\S]*?</script>", "", s or "", flags=re.I)
    t = re.sub(r"on\w+\s*=", "data-removed=", t, flags=re.I)
    return t.strip()


def generate_quiz_variant(*, lesson_slug: str, seed: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """
    Returns dict: question, options, correct_option, solution — or None if LLM could not produce a valid variant.
    """
    seed_q = str(seed.get("question") or "")
    if re.search(r"<img\b", seed_q, re.I):
        return None

    seed_plain = _strip_html(seed_q)
    seed_opts = seed.get("options") or []
    seed_sol = _strip_html(str(seed.get("solution") or ""), 8000)
    seed_correct = int(seed.get("correct_option", 0))
    seed_lines = " | ".join(f"{chr(65 + i)}. {_strip_html(str(o), 400)}" for i, o in enumerate(seed_opts[:8]))

    base_prompt = "\n".join(
        [
            "You write control-systems / signals & systems multiple-choice questions.",
            f"Lesson slug: {lesson_slug}.",
            "",
            "SEED (reference — do NOT copy verbatim; change numerical values, matrices, pole locations, transfer functions, or scenario details while preserving the same learning objective and difficulty):",
            seed_plain,
            "",
            f"Seed labelled options: {seed_lines}",
            f"Seed correct index (0-based): {seed_correct}.",
            "",
            "Seed solution excerpt (for consistency checks only):",
            seed_sol[:6000] if seed_sol else "(none)",
            "",
            "TASK:",
            "1) Produce ONE new variant: same topic and difficulty, but clearly different numbers/structure from the seed.",
            "2) Exactly 4 options as plain text or light inline TeX in strings (no HTML tags inside option strings).",
            "3) Exactly one correct option; distractors must be plausible wrong engineering results.",
            "4) Provide an HTML solution (sections, headings allowed) that proves the correct option and rules out distractors.",
            "5) Self-verify: set self_verified=true ONLY if the stem, every option, correct_option index, and solution are mutually consistent. If unsure, set self_verified=false.",
            "",
            "Output: structured object only (no markdown fences).",
        ]
    )

    llm = get_llm(temperature=0.05)
    structured = llm.with_structured_output(_LlmQuizVariant)

    last_err: Optional[str] = None
    for attempt in range(2):
        extra = "" if attempt == 0 else "\nPrevious attempt failed validation. Fix inconsistencies or set self_verified=false with a corrected version."
        try:
            out: _LlmQuizVariant = structured.invoke(base_prompt + extra)  # type: ignore[assignment]
        except Exception as e:  # noqa: BLE001
            last_err = str(e)
            continue

        if not out.self_verified:
            last_err = "model_not_confident"
            continue
        opts = [_sanitize_html_fragment(o) for o in out.options]
        if len(opts) != 4 or any(len(x) < 1 for x in opts):
            last_err = "bad_options"
            continue
        ci = int(out.correct_option)
        if ci < 0 or ci > 3:
            last_err = "bad_index"
            continue
        q_html = _sanitize_html_fragment(out.question)
        sol_html = _sanitize_html_fragment(out.solution)
        if len(q_html) < 20 or len(sol_html) < 40:
            last_err = "too_short"
            continue

        return {
            "question": q_html,
            "options": opts,
            "correct_option": ci,
            "solution": sol_html,
        }

    print(f"[ai_quiz_variant] give up: {last_err}")
    return None
