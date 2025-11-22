# backend/common/utils/controller.py

import json
import os
import re
import random
import db.sessions as db 
from backend.graph._make_graph import supervisor_graph, teacher_graph
from common.config.variables import backend_url
import common.config.variables as var
from pydantic import BaseModel, Field
from langchain_core.messages import HumanMessage

# Import prompts from the prompts file
from common.prompts.prompt import (
    PLAN_CURRICULUM_PROMPT,
    EVALUATE_ANSWER_PROMPT,
    TITLE_PROMPT_TEMPLATE
)

from common.config.constants import FALLBACK_CURRICULUM_STEPS
from services.openai_client import parse_llm_response


class Step(BaseModel):
    title: str = Field(description="3-6 words, imperative, scoped")
    concept: str = Field(description="one-sentence concept focus for THIS step only")
    explainer_md: str = Field(description="2–4 sentences. Include exactly one concrete equation or tiny numeric example if applicable. Use inline LaTeX like ω_n, ζ, G(s). No forward references.")
    check_question: str = Field(description="ONE Socratic question requiring a short derivation/computation tied to THIS step; use symbols from the user's question; no multi-part; no hints.")
    expected_answer: str = Field(description="short exact answer that directly answers check_question (equation, numeric value with units, or precise statement).")
    acceptance_criteria: list[str] = Field(description="3 measurable bullets: include specific variables/units/conditions; no vague words like 'clear' or 'reasonable'.")
    hint_md: str = Field(description="1–2 sentences. Non-spoiler, concrete nudge toward the check_question using the same variables/symbols.")


class PlanCurriculumOutput(BaseModel):
    target_summary: str = Field(description="one sentence of the *final outcome* the student wants")
    steps: list[Step] = Field(description="List of 4-7 steps")


class EvaluateAnswerOutput(BaseModel):
    assessment: str = Field(description="correct | partially-correct | incorrect")
    feedback_md: str = Field(description="2–5 sentences: precise and supportive")
    move_next: bool = Field(description="true|false")
    revised_question: str = Field(description="single tightly-scoped question (1 sentence)")


class GenerateTitleOutput(BaseModel):
    title: str = Field(description="Short 3-5 word title")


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


def generate_title_from_messages(messages):
    try:
        chat_text = "\n".join([f"{m['role']}: {m.get('content','')}" for m in messages if m["role"] in ("user","assistant")])
        title_prompt = TITLE_PROMPT_TEMPLATE.format(chat_text=chat_text)
        result = parse_llm_response(
            preprompt="",
            text_input=title_prompt,
            text_format=GenerateTitleOutput
        )
        session_title = result.get("title", "").strip().title()
        return session_title if session_title else None
    except Exception:
        return None
    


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

def check_title(sessions, sid):
        _sessions = sessions.copy()
        title = _sessions[sid].get("title", "Untitled")
        if title == "Untitled":
            message = _sessions[sid].get("message_list", [])
            generated = generate_title_from_messages(message)
            _sessions[sid]["title"] = generated or f"Session {sid[:6]}"
        
        return _sessions

def handle_user_without_plan(username, sid, user_text, memory):
    plan = plan_curriculum(user_text)
    progress = {
        "idx": 0,
        "done": False
    }
    plan["progress"] = progress
    db.set_plan(username, sid, plan)

    # Acknowledge and seed first step card
    first_response = "Great — I’ll guide you step-by-step to the answer. Let’s start from the basics."
    db.add_message(username, sid, {"role": "assistant", "content": first_response})
    memory.chat_memory.add_ai_message(first_response)

    # Create the first step-side card entry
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

    sessions = check_title(sessions, sid)
    db.save_user_sessions(username,sessions)

    return db.get_session(username, sid)

def handle_user_with_plan(username, sid, user_text, plan, memory):
    progress = plan.get("progress", None)

    if(progress == None):
        return db.get_session(username, sid)
    
    if progress.get("done"):
        return db.get_session(username, sid)

    # We are mid-curriculum → treat this as an answer to current step
    step = plan["steps"][progress["idx"]]
    eval_out = evaluate_answer(user_text, step) or {}
    if not isinstance(eval_out, dict): eval_out = {}

    # Decide to move or stay (EASY MODE -> always move next)
    if progress["idx"] < len(plan["steps"]) - 1:
        # Moving to the next step, add 'ask' card
        progress["idx"] += 1
        plan["progress"] = progress
        db.set_plan(username, sid, plan)
        next_step = plan["steps"][progress["idx"]]
        
        sessions = db.add_step_message(username, sid, {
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

        ack = f"{eval_out.get('feedback_md', 'Nice work!')} Moving to **Step {progress['idx']+1}/{len(plan['steps'])}**."
        db.add_message(username, sid, {"role": "assistant", "content": ack})
        memory.chat_memory.add_ai_message(ack)

        return db.get_session(username, sid)

    else:
        # Final step satisfied → completion + agentic final result
        done_msg = "Excellent — you’ve reached the final step. Here is the final result."
        db.add_message(username, sid, {"role": "assistant", "content": done_msg})
        memory.chat_memory.add_ai_message(done_msg)


        run_graph(
            username,
            sid,
            "TEACHING",
            plan["target_summary"]
        )
        
        # Mark finished to prevent repeats
        progress["done"] = True
        plan["progress"] = progress
        db.set_plan(username, sid, plan)
        
        sessions = db.load_user_sessions(username)
        sessions = check_title(sessions, sid)
        db.save_user_sessions(username, sessions)

        return db.get_session(username, sid)


def safe_extract_text(msg_obj) -> str:
    content = getattr(msg_obj, "content", msg_obj)
    if isinstance(content, list):
        parts = []
        for c in content:
            if hasattr(c, "text"): parts.append(c.text)
            elif isinstance(c, str): parts.append(c)
            elif isinstance(c, dict) and "text" in c: parts.append(c["text"])
        return "\n".join(parts).strip()
    return str(content).strip()

def run_graph(username, sid, mode, user_input):
    results = []
    trial_count = 0
    trial_limit = 10
    config = {"configurable": {"thread_id": f"thread_{sid}"}}
    if mode == "RESULT-ONLY":
        graph = supervisor_graph
    elif mode == "TEACHING":
        graph = teacher_graph

    # Track images before graph execution
    temp_images = set(db.get_imageNames(sid))

    for s in graph.stream(
        {"messages": [("user", user_input)], "recursion_limit": 2},
        config=config,
        subgraphs=True,
    ):
        if trial_count >= trial_limit:
            break

        node = next(iter(s[1]))
        node_data = s[1][node]
        msg_obj = node_data["messages"][-1].content[0]
        text = safe_extract_text(msg_obj)
        nxt = node_data.get("next", "")

        # Get current images and find newly generated ones
        current_images = set(db.get_imageNames(sid))
        new_images = current_images - temp_images
        
        # Build image URLs for newly generated images
        image_urls = []
        for img_name in sorted(new_images):  # Sort for consistent ordering
            image_path = os.path.join(backend_url, var.USER_IMAGE_PATH, sid, img_name)
            image_urls.append({
                "url": image_path
            })
        
        # Update temp_images for next iteration
        temp_images = current_images

        step_payload = {
            "agent": node,
            "message": text,
            "verbose": "",
            "next": nxt,
            "images": image_urls,
            "pdf": "",
            "user_input": user_input if (trial_count == 0) else ""
        }

        results.append(step_payload)
        
        # Save message with image URLs if images were generated
        if image_urls:
            # Save assistant message with image URLs
            message_data = {
                "role": "assistant", 
                "content": text,
                "images": image_urls  # Store images alongside message
            }
            db.add_message(username, sid, message_data)
        
        trial_count += 1

    db.add_result(username, sid, results)

def getSessionsTitle(sessions):
    if(sessions):
        titles = [{"id": k, "title": v.get("title", "Untitled")} for k, v in sessions.items()]
        return list(reversed(titles))
    return []

def format_uploadedFiles(files):
    formatedFiles = []
    for f in files:
        formatedFiles.append({
            "name": f.get("filename", ""),
            "url": os.path.join(var.backend_url, f.get("local_path", "")),
            "id": f.get("file_id", "")
        })

    return formatedFiles

MODE_TO_GRAPH = {
    "STEP": "TEACHING",
    "AGENT": "RESULT-ONLY",
    "TEACHING": "TEACHING",
    "RESULT-ONLY": "RESULT-ONLY",
}


def handle_user_test(username, sid, mode, user_text, memory):
    history_lines = []
    for message in memory.chat_memory.get_messages():
        role = "user" if isinstance(message, HumanMessage) else "assistant"
        content = getattr(message, "content", "")
        history_lines.append(f"{role}: {content}")

    history_text = "\n".join(history_lines)
    user_input = user_text if not history_text else f"{user_text}\n{history_text}"
    print("user_input", user_input)
    graph_mode = MODE_TO_GRAPH.get(mode.upper() if isinstance(mode, str) else mode)
    if not graph_mode:
        raise ValueError(f"Invalid mode: {mode}")

    run_graph(username, sid, graph_mode, user_input)
    return db.get_session(username, sid)
