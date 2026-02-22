# backend/models/plan.py
from typing import List
from pydantic import BaseModel, Field


class TeachingStep(BaseModel):
    title: str = Field(description="3-6 words, imperative, scoped")
    concept: str = Field(description="one-sentence concept focus for THIS step only")
    explainer_md: str = Field(description="2–4 sentences. Include exactly one concrete equation or tiny numeric example if applicable. Wrap ALL math/equations in \\( and \\) delimiters for inline LaTeX (e.g., \\(ω_n\\), \\(G(s)\\), \\(u(t) = K_P e(t) + K_I ∫e(t)dt\\)). No forward references.")
    check_question: str = Field(description="ONE Socratic question requiring a short derivation/computation tied to THIS step; use symbols from the user's question; wrap any math in \\( \\) delimiters; no multi-part; no hints.")
    expected_answer: str = Field(description="short exact answer that directly answers check_question (equation with \\( \\) delimiters, numeric value with units, or precise statement).")
    acceptance_criteria: List[str] = Field(description="3 measurable bullets: include specific variables/units/conditions with \\( \\) delimiters for any math; no vague words like 'clear' or 'reasonable'.")
    hint_md: str = Field(description="1–2 sentences. Non-spoiler, concrete nudge toward the check_question using the same variables/symbols wrapped in \\( \\) delimiters.")

class TeachingPlan(BaseModel):
    id: str
    topic: str = Field(description="one sentence about topic of the plan")
    steps: List[TeachingStep] = Field(description="List of 4-7 steps")
    current_step_index: int