"""LLM helper: create a verified solved-problem variant from a seed practice item."""
from __future__ import annotations

import re
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field

from common.utils.make_llm import get_llm


class _LlmPracticeVariant(BaseModel):
    title: str = Field(..., description="Short title for the generated solved problem.")
    question: str = Field(..., description="HTML question statement.")
    solution: str = Field(..., description="HTML worked solution.")
    self_verified: bool = Field(..., description="True when question/solution are consistent.")


def _strip_html(s: str, max_len: int = 12000) -> str:
    t = re.sub(r"<script[^>]*>[\s\S]*?</script>", " ", s or "", flags=re.I)
    t = re.sub(r"<[^>]+>", " ", t)
    t = re.sub(r"\s+", " ", t).strip()
    return t[:max_len]


def _sanitize_html_fragment(s: str) -> str:
    t = re.sub(r"<script[^>]*>[\s\S]*?</script>", "", s or "", flags=re.I)
    t = re.sub(r"on\w+\s*=", "data-removed=", t, flags=re.I)
    return t.strip()


def _preview(s: str, max_len: int = 320) -> str:
    return _strip_html(s, max_len=max_len)


def generate_practice_variant(
    *,
    lesson_slug: str,
    seed: Dict[str, Any],
    recent_variants: Optional[List[Dict[str, str]]] = None,
    diversity_nonce: Optional[str] = None,
) -> Optional[Dict[str, Any]]:
    seed_title = str(seed.get("title") or "").strip()
    seed_q = str(seed.get("question") or "")
    seed_sol = str(seed.get("solution") or "")
    if not seed_q.strip() or not seed_sol.strip():
        return None
    if re.search(r"<img\b", seed_q, re.I):
        return None

    recent_block: List[str] = []
    for idx, item in enumerate(recent_variants or []):
        t = _preview(item.get("title", ""), 140)
        q = _preview(item.get("question", ""), 220)
        recent_block.extend(
            [
                f"- Recent #{idx + 1} title: {t}",
                f"  Recent #{idx + 1} question gist: {q}",
            ]
        )

    prompt_lines = [
        "You write control-systems solved practice problems.",
        f"Lesson slug: {lesson_slug}.",
        "",
        "SEED (reference only; do NOT copy verbatim):",
        f"Title: {_strip_html(seed_title, 300)}",
        f"Question: {_strip_html(seed_q, 5000)}",
        f"Solution excerpt: {_strip_html(seed_sol, 5000)}",
        "",
        "TASK:",
        "1) Create ONE new solved-problem variant with same learning objective and difficulty.",
        "2) Change numerical values, scenario context, and reasoning flow so it is clearly different from seed and previous outputs.",
        "3) Do not reuse the same structure/order of sub-steps or final numeric answer pattern from previous outputs.",
        "4) Return concise title, HTML question, and HTML solution.",
        "5) Use proper engineering reasoning in the solution.",
        "6) Set self_verified=true only if question and solution are fully consistent.",
    ]
    if diversity_nonce:
        prompt_lines.extend(["", f"Diversity token: {diversity_nonce}"])
    if recent_block:
        prompt_lines.extend(
            [
                "",
                "Avoid generating anything too similar to these recent generated items:",
                *recent_block,
            ]
        )
    prompt_lines.extend(["", "Output: structured object only."])
    prompt = "\n".join(prompt_lines)

    llm = get_llm(temperature=0.35)
    structured = llm.with_structured_output(_LlmPracticeVariant)

    for _ in range(2):
        try:
            out: _LlmPracticeVariant = structured.invoke(prompt)  # type: ignore[assignment]
        except Exception:
            continue
        if not out.self_verified:
            continue
        title = _sanitize_html_fragment(out.title)
        q_html = _sanitize_html_fragment(out.question)
        s_html = _sanitize_html_fragment(out.solution)
        if len(q_html) < 20 or len(s_html) < 40:
            continue
        return {"title": title[:300], "question": q_html, "solution": s_html}
    return None
