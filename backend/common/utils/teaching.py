import db.sessions as db 
from common.prompts.prompt import (PLAN_CURRICULUM_PROMPT, EVALUATE_ANSWER_PROMPT)
from services.openai_client import parse_llm_response
from pydantic import BaseModel, Field
from common.config.constants import FALLBACK_CURRICULUM_STEPS
import random
import re
import json

class Step(BaseModel):
    title: str = Field(description="3-6 words, imperative, scoped")
    concept: str = Field(description="one-sentence concept focus for THIS step only")
    explainer_md: str = Field(description="2–4 sentences. Include exactly one concrete equation or tiny numeric example if applicable. Wrap ALL math/equations in \\( and \\) delimiters for inline LaTeX (e.g., \\(ω_n\\), \\(G(s)\\), \\(u(t) = K_P e(t) + K_I ∫e(t)dt\\)). No forward references.")
    check_question: str = Field(description="ONE Socratic question requiring a short derivation/computation tied to THIS step; use symbols from the user's question; wrap any math in \\( \\) delimiters; no multi-part; no hints.")
    expected_answer: str = Field(description="short exact answer that directly answers check_question (equation with \\( \\) delimiters, numeric value with units, or precise statement).")
    acceptance_criteria: list[str] = Field(description="3 measurable bullets: include specific variables/units/conditions with \\( \\) delimiters for any math; no vague words like 'clear' or 'reasonable'.")
    hint_md: str = Field(description="1–2 sentences. Non-spoiler, concrete nudge toward the check_question using the same variables/symbols wrapped in \\( \\) delimiters.")


class PlanCurriculumOutput(BaseModel):
    target_summary: str = Field(description="one sentence of the *final outcome* the student wants")
    steps: list[Step] = Field(description="List of 4-7 steps")

class EvaluateAnswerOutput(BaseModel):
    assessment: str = Field(description="correct | partially-correct | incorrect")
    feedback_md: str = Field(description="2–5 sentences: precise and supportive")
    move_next: bool = Field(description="true|false")
    revised_question: str = Field(description="single tightly-scoped question (1 sentence)")

def plan_curriculum(user_question: str):
    """
    Create 4–7 steps leading from fundamentals to answering the user's specific question.
    Each step includes: title, concept, explainer_md, check_question,
    expected_answer (short), acceptance_criteria (3 concise bullets).
    """
    
    prompt = PLAN_CURRICULUM_PROMPT.format(user_question=user_question)

    data = parse_llm_response(
        preprompt="",
        text_input=prompt,
        text_format=PlanCurriculumOutput
    )
    steps = data.get("steps") or []
    if not steps:
        # Fallback generic mini-plan
        steps = FALLBACK_CURRICULUM_STEPS
    return {"target_summary": data.get("target_summary", user_question), "steps": steps[:7]}

def evaluate_answer(user_answer: str, step):
    """
    Evaluate against expected_answer + acceptance_criteria with playful, natural opener.
    """
    # ─────────────────────────────────────────────────────────────────────────
    # LLM prompt : playful opener + concise, supportive, no boilerplate
    # ─────────────────────────────────────────────────────────────────────────
    prompt = EVALUATE_ANSWER_PROMPT.format(
        step=json.dumps(step, ensure_ascii=False),
        user_answer=user_answer
    )

    # fallback opener banks (only if LLM forgets)
    celebrate_bank = ["On point! 🎯", "Crushed it! 🙌", "Spot on! 🔥", "Clean hit! ✅", "Epic win! 🏆"]
    nudge_bank     = ["Close call—nearly there.", "Solid start.", "Almost there.", "Good groove—refine it.", "Nice try—tighten it."]
    comfort_bank   = ["No stress—learning mode. 🙂", "All good—we got this. 💪", "No worries—keep going.", "It’s okay—try again. 🌱", "We’ll nail it next."]

    banned_snippets = [
        "Good attempt — here's what to check next: verify units, signs, and the primary assumption behind your model.",
        "verify units, signs, and the primary assumption behind your model",
        "Good attempt — here's what to check next",
    ]

    def ensure_opener(text: str, assess: str) -> str:
        t = (text or "").strip()
        # opener detector: very short first segment ending with punctuation/emoji
        opener_match = re.match(
            r"^(.{2,40}?(?:[.!?]|[\u2190-\u21FF\u2300-\u27BF\u1F300-\u1FAD6]))\s", 
            t
        )
        if opener_match:
            return t  # LLM provided opener
        # fallback opener
        if assess == "correct":
            op = random.choice(celebrate_bank)
        elif assess == "incorrect":
            op = random.choice(comfort_bank)
        else:
            op = random.choice(nudge_bank)
        return f"{op} {t}".strip()

    def trim_sentences(text: str, max_sentences: int = 4) -> str:
        # split on sentence enders while keeping emojis/short slang intact
        parts = re.split(r"(?<=[.!?])\s+", text.strip())
        parts = [p.strip() for p in parts if p.strip()]
        return " ".join(parts[:max_sentences])

    try:
        data = parse_llm_response(
            preprompt="",
            text_input=prompt,
            text_format=EvaluateAnswerOutput
        )
    except Exception:
        data = {}

    assessment = (data.get("assessment") or "partially-correct").strip()
    feedback   = (data.get("feedback_md") or "").strip()

    # 1) remove banned boilerplate if LLM somehow returned it
    for bad in banned_snippets:
        feedback = feedback.replace(bad, "").strip()

    # 2) enforce opener if missing
    feedback = ensure_opener(feedback, assessment)

    # 3) hard-limit total length to 4 sentences
    feedback = trim_sentences(feedback, max_sentences=4)

    # 4) default move_next logic if model omitted it
    default_move = False if assessment == "incorrect" else True
    move_next = data.get("move_next", default_move)

    out = {
        "assessment": assessment,
        "feedback_md": feedback,
        "move_next": move_next,
        "revised_question": data.get("revised_question", step.get("check_question", "")),
    }
    # Force easy progression even if LLM tries to block
    out["move_next"] = True

    return out



def create_teaching_plan(username, sid, user_text):
    plan = plan_curriculum(user_text)
    progress = {
        "idx": 0,
        "done": False
    }
    plan["progress"] = progress
    db.set_plan(username, sid, plan)

    first_response = "Great — I'll guide you step-by-step to the answer. Let's start from the basics."
    db.add_message(username, sid, {"role": "assistant", "content": first_response})

    step = plan["steps"][progress["idx"]]
    sessions = db.add_step_message(username, sid, {
        "role": "step_side",
        "state": "ask",
        "step_idx": progress["idx"],
        "total_steps": len(plan["steps"]),
        "title": step["title"],
        "explainer_md": step["explainer_md"],
        "question": step["check_question"],
        "assessment": "",
        "feedback_md": "",
        "hint_md": step.get("hint_md", ""),
    })

    db.save_user_sessions(username,sessions)

    return plan


def handle_user_with_plan(username, sid, user_text, plan):
    progress = plan.get("progress", None)
    
    if progress.get("done"):
        return False

    # We are mid-curriculum → treat this as an answer to current step
    step = plan["steps"][progress["idx"]]
    eval_out = evaluate_answer(user_text, step) or {}
    if not isinstance(eval_out, dict):
        eval_out = {}

    # Decide to move or stay (EASY MODE -> always move next)
    if progress["idx"] < len(plan["steps"]) - 1:
        # Moving to the next step, add 'ask' card
        progress["idx"] += 1
        plan["progress"] = progress
        db.set_plan(username, sid, plan)
        next_step = plan["steps"][progress["idx"]]
        
        db.add_step_message(username, sid, {
            "role": "step_side",
            "state": "ask",
            "step_idx": progress["idx"],
            "total_steps": len(plan["steps"]),
            "title": next_step["title"],
            "explainer_md": next_step["explainer_md"],
            "question": next_step["check_question"],
            "assessment": "",
            "feedback_md": "",
            "hint_md": next_step.get("hint_md"),
        })

        msg = f"{eval_out.get('feedback_md', 'Nice work!')} Moving to **Step {progress['idx']+1}/{len(plan['steps'])}**."
        db.add_message(username, sid, {"role": "assistant", "content": msg})

        return False

    else:
        done_msg = "Excellent — you've reached the final step. Here is the final result."
        db.add_message(username, sid, {"role": "assistant", "content": done_msg})
        
        progress["done"] = True
        plan["progress"] = progress
        db.set_plan(username, sid, plan)

        return True
