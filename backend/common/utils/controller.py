import os
from langchain_core.messages import HumanMessage
from common.utils.make_llm import llm
import json
import re
import random
import db.sessions as db 
from backend.graph._make_graph import supervisor_graph
from common.config.variables import backend_url
import common.config.variables as var

def _json_from_text(txt: str):
    """Extract first {...} JSON from any model response robustly."""
    try:
        return json.loads(txt)
    except Exception:
        pass
    m = re.search(r"\{[\s\S]*\}", txt)
    if m:
        try:
            return json.loads(m.group(0))
        except Exception:
            return {}
    return {} 


def plan_curriculum(user_question: str):
    """
    Create 4–7 steps leading from fundamentals to answering the user's specific question.
    Each step includes: title, concept, explainer_md, check_question,
    expected_answer (short), acceptance_criteria (3 concise bullets).
    """
    
    prompt = """
        You are a domain-expert CONTROL SYSTEMS instructor and exam coach. Your job is to design a **minimal, goal-driven learning plan** that takes a student from the exact fundamentals they need to the **final answer to their specific question**.
        Return **STRICT JSON ONLY** matching this schema (no extra keys, no prose):
        {
        "target_summary": "one sentence of the *final outcome* the student wants",
        "steps": [
            {
            "title": "3-6 words, imperative, scoped",
            "concept": "one-sentence concept focus for THIS step only",
            "explainer_md": "2–4 sentences. Include exactly one concrete equation or tiny numeric example if applicable. Use inline LaTeX like ω_n, ζ, G(s). No forward references.",
            "check_question": "ONE Socratic question requiring a short derivation/computation tied to THIS step; use symbols from the user's question; no multi-part; no hints.",
            "expected_answer": "short exact answer that directly answers check_question (equation, numeric value with units, or precise statement).",
            "acceptance_criteria": ["3 measurable bullets: include specific variables/units/conditions; no vague words like 'clear' or 'reasonable'.",
            "hint_md": "1–2 sentences. Non-spoiler, concrete nudge toward the check_question using the same variables/symbols."]
            }
        ]
        }
        Hard rules:
        - Produce **4–7 steps**. Start at just-enough fundamentals **relevant to the user's question**, then progress logically: input/definitions → modeling form (transfer function or state-space, whichever fits the question) → parameter identification/assumptions → dynamic analysis (poles, stability, time response/metrics IF relevant) → design/verification IF needed → **final step must directly answer the user's question** (refer back to prior steps).
        - Keep variables consistent across steps and reuse symbols from the question. If the user gave numbers, propagate them; otherwise stay symbolic.
        - Only include metrics (overshoot, settling time, etc.) **if they are actually needed** for the user's goal.
        - No external links, no code fences, no images. JSON only.
        - If the question is ambiguous, state the **minimal assumption** in `target_summary` in parentheses, e.g., "(assume unity feedback)".

        User question:"""+f"""
        {user_question}
        """

    raw = llm.predict(prompt).strip()
    data = _json_from_text(raw)
    steps = data.get("steps") or []
    if not steps:
        # Fallback generic mini-plan
        steps = [
            {
                "title": "What is step input?",
                "concept": "Unit step definition and role as standard test input.",
                "explainer_md": "We use the unit step u(t) to probe system dynamics. It jumps from 0 to 1 at t=0, exciting modes clearly.",
                "check_question": "What is the mathematical definition of a unit step u(t)?",
                "expected_answer": "u(t)=0 for t<0 and u(t)=1 for t≥0.",
                "acceptance_criteria": ["mentions 0 before 0", "mentions 1 after 0", "calls it unit step"]
            },
            {
                "title": "First-order template",
                "concept": "Time constant and exponential response.",
                "explainer_md": "A first-order system responds with a single exponential governed by the time constant τ.",
                "check_question": "Write the typical first-order step response form.",
                "expected_answer": "y(t)=1−e^{−t/τ}.",
                "acceptance_criteria": ["exponential form", "includes τ", "t→∞ gives 1"]
            },
            {
                "title": "Second-order template",
                "concept": "Natural frequency and damping ratio control speed/overshoot.",
                "explainer_md": "A standard second-order system shows under/critical/over-damped behavior depending on ζ.",
                "check_question": "What parameters shape a standard second-order step response?",
                "expected_answer": "Natural frequency ω_n and damping ratio ζ.",
                "acceptance_criteria": ["mentions ω_n", "mentions ζ", "ties them to response shape"]
            }
        ]
    return {"target_summary": data.get("target_summary", user_question), "steps": steps[:7]}


def generate_title_from_messages(messages):
    try:
        chat_text = "\n".join([f"{m['role']}: {m.get('content','')}" for m in messages if m["role"] in ("user","assistant")])
        title_prompt = [
            HumanMessage(content="Summarize this chat in a short 3-5 word title. Write one concise title."),
            HumanMessage(content=chat_text)
        ]
        result = llm.invoke(title_prompt)
        session_title = result.content.strip().title()
        return session_title if session_title else None
    except Exception:
        return None
    


def evaluate_answer(user_answer: str, step):
    """
    Evaluate against expected_answer + acceptance_criteria with playful, natural opener.
    """
    # ─────────────────────────────────────────────────────────────────────────
    # LLM prompt (updated): playful opener + concise, supportive, no boilerplate
    # ─────────────────────────────────────────────────────────────────────────
    prompt = f"""
    You are an expert CONTROL SYSTEMS tutor and grader. Read the STEP and the STUDENT_ANSWER below.
    Use the STEP fields 'expected_answer', 'acceptance_criteria', 'check_question', and any 'hints' when present.

    TASK:
    1) Compare the STUDENT_ANSWER to the STEP's expected_answer and acceptance_criteria.
    2) Identify which acceptance criteria are satisfied and which are not.
    3) Write feedback that is concise, constructive, and naturally playful.

    CRITICAL STYLE RULES FOR feedback_md:
    - Start with ONE ultra-short playful opener (3–6 words, at most ONE emoji). Make it feel human and slangy/casual, not cringe.
    - Tailor that opener to BOTH: (a) assessment (correct/partially-correct/incorrect) and (b) user tone (e.g., “I don’t know”, “you tell me”, confident, joking).
    - After the opener, give 1–3 short sentences that are supportive and specific. Keep the whole feedback 2–5 sentences total (including opener).
    - Keep it funny/light but still precise and actionable. No long explanations.
    - DO NOT use any of these phrases (blacklist): 
    "Good attempt — here's what to check next: verify units, signs, and the primary assumption behind your model."
    "verify units, signs, and the primary assumption behind your model"
    "Good attempt — here's what to check next"
    - Vary wording across turns; don’t repeat templates verbatim like “Nice try! Almost there. 👍” unless it truly fits.

    ASSESSMENT RULES:
    - Be strict but fair about criteria; cite exactly which bullets passed/failed when relevant.
    - If STEP lacks expected_answer/acceptance_criteria, set assessment='partially-correct' and provide the correct answer succinctly.

    Return STRICT JSON ONLY (no extra text). Schema:
    {{
    "assessment": "correct" | "partially-correct" | "incorrect",
    "feedback_md": "2–5 sentences: precise and supportive",
    "move_next": true|false,
    "revised_question": "single tightly-scoped question (1 sentence)"
    }}

    STEP:
    {json.dumps(step, ensure_ascii=False)}
    STUDENT_ANSWER:
    {user_answer}
    """.strip()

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
        raw = llm.predict(prompt).strip()
        data = _json_from_text(raw) or {}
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

        # Mark finished to prevent repeats
        progress["done"] = True
        plan["progress"] = progress
        db.set_plan(username, sid, plan)

        run_graph(
            username,
            sid,
            user_text
        )
        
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

def run_graph(username, sid, user_input):
    results = []
    trial_count = 0
    trial_limit = 10
    config = {"configurable": {"thread_id": f"thread_{sid}"}}

    temp_images = db.get_imageNames(sid)

    for s in supervisor_graph.stream(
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

        images = db.get_imageNames(sid)
        for img_name in images:
            if(img_name not in temp_images):
                image_path = os.path.join(backend_url, var.USER_IMAGE_PATH, sid, img_name)
                images.append({
                    "url": image_path
                    })
        temp_images = images            

        step_payload = {
            "agent": node,
            "message": text,
            "verbose": "",
            "next": nxt,
            "images": images,
            "pdf": "",
            "user_input": user_input if (trial_count == 0) else ""
        }

        results.append(step_payload)

    db.add_result(username, sid, results)

def getSessionsTitle(sessions):
    if(sessions):
        titles = [{"id": k, "title": v.get("title", "Untitled")} for k, v in sessions.items()]
        return list(reversed(titles))
    return []