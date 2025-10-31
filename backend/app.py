# app.py
# -*- coding: utf-8 -*-

global aaa
aaa = ""

import config.variables as var
import os
import re
import json
import hmac
import time
import base64
import uuid
import shutil
import hashlib
import secrets
from pathlib import Path
from typing import Optional, Dict, List, Any
from urllib.parse import quote

import requests
import streamlit as st

# --- LangChain / LLM ---
from langchain.memory import ConversationBufferMemory
from langchain_community.chat_message_histories import SQLChatMessageHistory
from langchain.chat_models import ChatOpenAI
from langchain_core.messages import HumanMessage, AIMessage

# --- RAG Helper for PDF uploads ---
from utils.rag_helper import get_rag_context, get_latest_document

# --- Graph (unchanged; for non-step modes) ---
from graph._make_graph import supervisor_graph

# --- Load LLM config ---
from config.config import load_config, update_active_llm, update_llm_params

# --- Optional pricing/metrics (fallbacks if missing) ---
try:
    from config.config import Pricing, metrics
except Exception:
    Pricing = lambda *a, **k: 0.0
    metrics = {"Arrangement": {"count": 0}, "Trial": {"count": 0}}

# # --- Optional API key import (if you keep it in config.variables) ---
# try:
#     from config import variables as var
#     if getattr(var, "api_key", None):
#         os.environ["OPENAI_API_KEY"] = var.api_key
# except Exception:
#     pass

if not Path("Output_dir").is_dir():
    os.mkdir("Output_dir")
    os.mkdir("Output_dir/Images")

# ---------------------------------------------------------------------
# Page config (ONCE)
# ---------------------------------------------------------------------
st.session_state.setdefault("logged_in", False)

st.set_page_config(page_title="Control Engineering LLM")
if st.session_state.logged_in:
    st.set_page_config(layout="wide")
else:
    st.set_page_config(layout="centered")

# ---------------------------------------------------------------------
# Secure password hashing (PBKDF2 + salt)
# ---------------------------------------------------------------------
def hash_password(password: str, salt: bytes = None) -> str:
    if salt is None:
        salt = secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 200_000)
    return base64.b64encode(salt + dk).decode()

def verify_password(password: str, stored: str) -> bool:
    data = base64.b64decode(stored.encode())
    salt, dk = data[:16], data[16:]
    new_dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 200_000)
    return hmac.compare_digest(dk, new_dk)

# ---------------------------------------------------------------------
# Simple user DB (JSON file)
# ---------------------------------------------------------------------
def load_users():
    if not os.path.exists("users.json"):
        with open("users.json", "w") as f:
            json.dump({}, f)
    with open("users.json", "r") as f:
        return json.load(f)

def save_users(users):
    with open("users.json", "w") as f:
        json.dump(users, f)

def signup(username, password):
    users = load_users()
    if username in users:
        return False, "Username already exists."
    users[username] = hash_password(password)
    save_users(users)
    return True, "Signup successful. Please log in."

def login(username, password):
    users = load_users()
    return username in users and verify_password(password, users[username])

# ---------------------------------------------------------------------
# Per-user persistent data: sessions/titles/active
# ---------------------------------------------------------------------
def save_user_data(username, sessions, session_titles, active_session, index_image, step_states=None):
    user_folder = os.path.join("user_data", username)
    os.makedirs(user_folder, exist_ok=True)
    user_file = os.path.join(user_folder, "sessions.json")
    data = {
        "sessions": sessions,
        "session_titles": session_titles,
        "active_session": active_session,
        "index_image": index_image,
        # NEW: persist teaching mode state per session
        "step_states": step_states or {},
    }
    with open(user_file, "w") as f:
        json.dump(data, f, indent=2)

def load_user_data(username):
    user_folder = os.path.join("user_data", username)
    user_file = os.path.join(user_folder, "sessions.json")
    if os.path.exists(user_file):
        with open(user_file, "r") as f:
            data = json.load(f)
        return (
            data.get("sessions", {}),
            data.get("session_titles", {}),
            data.get("active_session", None),
            data.get("index_image", 1),
            data.get("step_states", {})  # NEW
        )
    return {}, {}, None, 0, {}

# ---------------------------------------------------------------------
# Memory per user & session (SQLite)
# ---------------------------------------------------------------------
def get_session_memory(username: str, session_id: str, mode: str = "agent") -> ConversationBufferMemory:
    """
    Create a durable, per-user, per-session, per-mode memory.
    mode: "agent" (Agent/Result-only) | "step" (Teaching mode)
    """
    db_path = f"user_data/{username}/memory.sqlite3"
    os.makedirs(os.path.dirname(db_path), exist_ok=True)
    # include mode in the message_history session_id so modes are fully isolated
    history = SQLChatMessageHistory(
        session_id=f"{username}:{session_id}:{mode}",
        connection_string=f"sqlite:///{db_path}",
    )
    return ConversationBufferMemory(return_messages=True, chat_memory=history)

# ---------------------------------------------------------------------
# Orchestrator for non-step modes (unchanged)
# ---------------------------------------------------------------------
# LLM_TEMPERATURE = 0
# def get_llm():
#     if "llm" not in st.session_state:
#         st.session_state.llm = ChatOpenAI(model="gpt-4", temperature=LLM_TEMPERATURE)
#     return st.session_state.llm

ORCH_PROMPT = """
You are an assistant for control systems. Read the chat history and the last user message.

Return ONLY a raw JSON object with the required fields. 
Do NOT include code fences, markdown, or extra text. 

Return a STRICT JSON with fields:
- mode: one of ["smalltalk","clarify","confirm","to_graph"]
- assistant_reply: reply in English (friendly, concise)
- needs: array of missing fields (optional)
- task_summary: short summary of the intended task (in English)
- confirm_sentence: ONE declarative sentence (in English) that states exactly what will be done and is the sentence we will ask the user to confirm. No questions, no extra fluff.
- graph_input_en: English text to send to the graph that corresponds to the confirm_sentence (STRICTLY num/den or state-space if applicable). No quotes, no meta.

Rules:
- Ask only minimal clarifying questions.
- For confirm: assistant_reply should politely ask for confirmation (one sentence), but ALSO fill confirm_sentence as a clean declarative statement (no question marks).
- If everything is complete and user already confirmed, choose "to_graph".
- graph_input_en must be in English and mirror confirm_sentence faithfully; keep numeric structures unchanged.

History:
{history}

User:
{user}
"""


def translate_for_graph_en(text: str) -> str:
    if not text or not text.strip():
        return ""
    prompt = f"""Convert the following sentence from the user's language into clean, natural ENGLISH text. 
    The input text is a control system description, so ensure that all terms are preserved accurately.
    INPUT:
    {text}
    ENGLISH:"""
    try:
        return var.get_llm().predict(prompt).strip()
    except Exception:
        return text

def get_user_rag_context(username: str, query: str) -> str:
    """
    Get RAG context from user's uploaded PDFs.
    
    Args:
        username: Username
        query: User's query for context search
        
    Returns:
        Formatted RAG context string to append to prompts
    """
    print(f"\n{'='*70}")
    print(f"🔍 RAG CONTEXT RETRIEVAL")
    print(f"{'='*70}")
    print(f"Username: {username}")
    print(f"Query: {query}")
    
    try:
        latest_doc = get_latest_document(username)
        
        if latest_doc:
            print(f"✅ Found uploaded document: {latest_doc}")
            rag_context = get_rag_context(latest_doc, query, use_search=True)
            
            if rag_context:
                print(f"📄 RAG context retrieved ({len(rag_context)} chars)")
                print(f"{'='*70}\n")
                return rag_context
            else:
                print(f"⚠️ Document found but no context extracted")
                print(f"{'='*70}\n")
                return ""
        else:
            print(f"❌ No uploaded documents found for user: {username}")
            print(f"{'='*70}\n")
            return ""
            
    except Exception as e:
        print(f"❌ ERROR retrieving RAG context: {e}")
        import traceback
        traceback.print_exc()
        print(f"{'='*70}\n")
        return ""

def run_orchestrator(memory: ConversationBufferMemory, last_user_msg: str, username: str = "default"):
    msgs = memory.chat_memory.messages[-10:]
    lines = []
    for m in msgs:
        role = "user" if isinstance(m, HumanMessage) else "assistant"
        lines.append(f"{role}: {m.content}")
    history_text = "\n".join(lines)

    # Get RAG context from uploaded PDFs
    rag_context = get_user_rag_context(username, last_user_msg)
    
    # Append RAG context to the prompt if available
    prompt_with_rag = ORCH_PROMPT
    if rag_context:
        prompt_with_rag = prompt_with_rag + "\n\n" + rag_context + "\n\nUse the reference document context above if relevant to answer the user's question."
    
    raw = var.get_llm().predict(prompt_with_rag.format(history=history_text, user=last_user_msg))

    import re, json
    def clean_json_output(raw: str):
        # remove ```json ... ```
        raw = re.sub(r"^```json\s*", "", raw.strip())
        raw = re.sub(r"```$", "", raw.strip())
        return json.loads(raw)

    try:
        # data = json.loads(raw)
        data = clean_json_output(raw)
        if not isinstance(data, dict):
            raise ValueError("not a dict")
    except Exception:
        data = {
            "mode": "clarify",
            "assistant_reply": "Could you provide the system details precisely? Please use only one of the two formats: num/den or state-space.",
            "needs": ["system"],
            "task_summary": "",
            "confirm_sentence": "",
            "graph_input_en": ""
        }

    data.setdefault("mode", "clarify")
    data.setdefault("assistant_reply", "")
    data.setdefault("needs", [])
    data.setdefault("task_summary", "")
    data.setdefault("confirm_sentence", "")
    data.setdefault("graph_input_en", "")
    if not data["graph_input_en"]:
        basis = data.get("confirm_sentence") or data.get("task_summary", "")
        data["graph_input_en"] = translate_for_graph_en(basis)

    global aaa
    aaa = data.get("confirm_sentence")
    return data

# ---------------- Confirmation classifier (heuristic + LLM) — unchanged
POS_PAT = re.compile(r"\b(yes|ok(?:ay)?|yep|yeah|sure|correct|go ahead|sounds good|do it|proceed|confirmed)\b|[👍✅✔️]\Z", re.I)
NEG_PAT = re.compile(r"\b(no|nope|nah|don'?t|stop|cancel|not now|hold on|wait|incorrect|wrong)\b|[❌🚫]\Z", re.I)
LATER_PAT = re.compile(r"\b(later|after|tomorrow|next time|not now|soon|minute|hour|week|month)\b", re.I)

def quick_confirm_heuristic(text: str) -> Optional[str]:
    t = text.strip().lower()
    if POS_PAT.search(t): return "yes"
    if NEG_PAT.search(t): return "no"
    if LATER_PAT.search(t): return "later"
    return None

CONFIRM_PROMPT = """You are an intent classifier for confirmations.
Decide if the user's last message CONFIRMS proceeding with the proposed plan.

Return STRICT JSON with:
- "label": one of ["yes","no","later","clarify"]
- "confidence": float between 0 and 1

Context (summary of intended task): {summary}

History (last turns may help disambiguate):
{history}

User message:
{user_msg}
"""

def classify_confirmation_with_llm(llm, user_msg: str, summary: str, history_text: str = "") -> Dict[str, object]:
    raw = llm.predict(CONFIRM_PROMPT.format(summary=summary or "(none)",
                                            history=history_text or "(omitted)",
                                            user_msg=user_msg))
    try:
        data = json.loads(raw)
        label = data.get("label", "").strip().lower()
        conf = float(data.get("confidence", 0.0))
        if label not in {"yes", "no", "later", "clarify"}:
            raise ValueError("bad label")
        return {"label": label, "confidence": max(0.0, min(1.0, conf))}
    except Exception:
        return {"label": "clarify", "confidence": 0.2}

def confirmation_check(llm, user_msg: str, pending_sentence: str, memory=None) -> Dict[str, object]:
    quick = quick_confirm_heuristic(user_msg)
    if quick is not None:
        return {"label": quick, "confidence": 0.85 if quick != "later" else 0.75}
    history_text = ""
    if memory is not None:
        msgs = memory.chat_memory.messages[-6:]
        lines = []
        for m in msgs:
            role = "user" if m.type == "human" else "assistant"
            lines.append(f"{role}: {m.content}")
        history_text = "\n".join(lines)
    return classify_confirmation_with_llm(var.get_llm(), user_msg, pending_sentence, history_text)

# ---------------------------------------------------------------------
# Helpers for localized fixed messages — unchanged
# ---------------------------------------------------------------------
def say_like_user(en_text: str, user_last_msg: str) -> str:
    prompt = f"""Rewrite the following message in the SAME LANGUAGE as the user's last message. Keep emojis.
USER LAST MESSAGE:
{user_last_msg}

MESSAGE TO REWRITE (English):
{en_text}

REWRITTEN:"""
    try:
        return var.get_llm().predict(prompt).strip()
    except Exception:
        return en_text

# ---------------------------------------------------------------------
# Graph runner (used by non-step modes and final reveal)
# ---------------------------------------------------------------------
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

from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Image
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.pagesizes import A4
import base64

# --- Math rendering helpers (put near other helpers)
import re
import streamlit as st

# تشخیص قطعات LaTeX: $$...$$ ، $...$ ، \( ... \) ، \[ ... \]
_LATEX_PATTERN = re.compile(
    r"(\$\$.*?\$\$|\$[^$]+\$|\\\([^\)]+\\\)|\\\[[^\]]+\\\])",
    re.DOTALL
)

def render_math_text(text: str):
    """
    هر قطعه‌ی LaTeX را با st.latex رندر می‌کند و بقیه متن‌ها را با st.write.
    از هر دو حالت inline و display پشتیبانی می‌کند.
    """
    if not text:
        return
    parts = _LATEX_PATTERN.split(text)
    for part in parts:
        if not part:
            continue
        if part.startswith('$$') and part.endswith('$$'):
            st.latex(part[2:-2])           # display math: $$ ... $$
        elif part.startswith('$') and part.endswith('$'):
            st.latex(part[1:-1])           # inline math: $ ... $
        elif part.startswith(r'\(') and part.endswith(r'\)'):
            st.latex(part[2:-2])           # inline: \( ... \)
        elif part.startswith(r'\[') and part.endswith(r'\]'):
            st.latex(part[2:-2])           # display: \[ ... \]
        else:
            # متن عادی
            if part.strip():
                st.write(part)


def run_graph_and_render(
    username: str,
    session_id: str,
    graph_input_en: str,
    display_input_text: str = None,
    ui_mode: str = "agent",
):
    thread_id = st.session_state.thread_ids.get(session_id) or f"thread-{session_id}"
    config = {"configurable": {"thread_id": thread_id}}

    out_dir = Path("user_data") / username / "Output" / session_id
    var.out_dir = out_dir
    var.parser_flag = 0
    if out_dir.exists():
        shutil.rmtree(out_dir)
    (out_dir / "Images").mkdir(parents=True, exist_ok=True)

    index_image = st.session_state.index_image
    var.index_image = index_image

    display_input_user = (display_input_text or "").strip()
    display_input_en = (graph_input_en or "").strip()

    with st.spinner("The Agents are thinking..."):
        steps = []
        trial_count = 0
        trial_limit = 10

        var.input = graph_input_en

        for s in supervisor_graph.stream(
            {"messages": [("user", graph_input_en)], "recursion_limit": 2},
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

            show_this_step = (
                (ui_mode == "agent") or
                (ui_mode == "final" and node == "controller") or
                (ui_mode == "step")
            )

            if show_this_step:
                if not (ui_mode == "final" and node != "controller"):
                    st.markdown(f"#### 🧩 Agent: {node}")
                    render_math_text(text)
                    img_path = f"{var.out_dir}/Images/img_{var.index_image}.png"
                    if node == "controller" and os.path.exists(img_path):
                        zz1,zz2,zz3 = st.columns([0.18, 1, 0.1], gap="medium")
                        with zz2:
                            st.image(img_path, width="stretch")
                    if nxt and ui_mode != "final":
                        st.markdown(f"➡️ **Next Agent:** {nxt}")
                    st.markdown("---")

            step_payload = {
                "agent": node,
                "message": text,
                "verbose": "",
                "next": nxt,
                "image": f"{var.out_dir}/Images/img_{var.index_image}.png"
                    if (node == "controller" and os.path.exists(f"{var.out_dir}/Images/img_{var.index_image}.png"))
                    else None,
                "pdf": None,
                "edu": "",
            }
            if trial_count == 0:
                step_payload["input_query_user"] = display_input_user
                step_payload["input_query_en"] = display_input_en

            steps.append(step_payload)

            try:
                _ = Pricing(graph_input_en, text)
            except Exception:
                pass

            if "Arrangement" not in metrics:
                metrics["Arrangement"] = {"count": 0}
            metrics["Arrangement"]["count"] = metrics["Arrangement"].get("count", 0) + 1
            trial_count += 1

        if "Trial" not in metrics:
            metrics["Trial"] = {"count": 0}
        metrics["Trial"]["count"] = metrics["Trial"].get("count", 0) + 1

        # === ساخت PDF با ReportLab ===
        pdf_path = out_dir / "result.pdf"
        try:
            styles = getSampleStyleSheet()
            doc = SimpleDocTemplate(str(pdf_path), pagesize=A4)
            elements = []

            elements.append(Paragraph("<b>Streaming Log</b>", styles["Title"]))
            elements.append(Spacer(1, 12))
            if display_input_user:
                elements.append(Paragraph(f"<b>Plan (User Language):</b> {display_input_user}", styles["Normal"]))
                elements.append(Spacer(1, 6))
            elements.append(Paragraph(f"<b>Graph Input (EN):</b> {display_input_en}", styles["Normal"]))
            elements.append(Spacer(1, 12))

            for stp in steps:
                elements.append(Paragraph(f"<b>Agent: {stp['agent']}</b>", styles["Heading2"]))
                elements.append(Paragraph(stp["message"], styles["Normal"]))
                if stp.get("image"):
                    try:
                        elements.append(Image(stp["image"], width=400, height=200))
                    except Exception:
                        pass
                if stp.get("next"):
                    elements.append(Paragraph(f"<b>Next:</b> {stp['next']}", styles["Italic"]))
                elements.append(Spacer(1, 12))

            doc.build(elements)

            # نمایش PDF داخل Streamlit به صورت کامل و مرکز شده
            if pdf_path and os.path.exists(pdf_path):
                with open(pdf_path, "rb") as f:
                    pdf_bytes = f.read()
                b64 = base64.b64encode(pdf_bytes).decode()

                pdf_display = f"""
                <div style="display:flex; justify-content:center; align-items:center; height:90vh;">
                    <iframe src="data:application/pdf;base64,{b64}" width="85%" height="100%" style="border:1px solid #ccc; box-shadow:0 6px 18px rgba(0,0,0,0.08);" type="application/pdf"></iframe>
                </div>
                """
                st.markdown(pdf_display, unsafe_allow_html=True)

                if steps:
                    steps[-1]["pdf"] = str(pdf_path)

        except Exception as e:
            st.warning(f"PDF could not be created: {e}")

        # ذخیره‌ی session state
        st.session_state.sessions[session_id].append({"role": "graph_result", "graph_steps": steps})
        save_user_data(
            username,
            st.session_state.sessions,
            st.session_state.session_titles,
            st.session_state.active_session,
            st.session_state.index_image,
            step_states=collect_step_states(),
        )
        index_image += 1

# ---------------------------------------------------------------------
# STEP MODE (chat-only) — Curriculum planning + adaptive reaction
# ---------------------------------------------------------------------
def _json_from_text(txt: str) -> Dict[str, Any]:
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

def plan_curriculum(user_question: str, username: str = "default") -> Dict[str, Any]:
    """
    Create 4–7 steps leading from fundamentals to answering the user's specific question.
    Each step includes: title, concept, explainer_md, check_question,
    expected_answer (short), acceptance_criteria (3 concise bullets).
    """
    # Get RAG context from uploaded PDFs
    rag_context = get_user_rag_context(username, user_question)
    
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
""" + rag_context + """
User question:"""+f"""
{user_question}
"""

    raw = var.get_llm().predict(prompt).strip()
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

def evaluate_answer(user_answer: str, step: Dict[str, Any]) -> Dict[str, Any]:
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

    import re, random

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
        raw = var.get_llm().predict(prompt).strip()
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


def generate_user_report(history) -> Dict[str, Any]:
    """
    Generate a detailed performance report for a student's Control Systems session.
    Uses conversation history between student and AI tutor.
    Returns a strict JSON dict with overall_performance, strengths, weaknesses,
    key_topics_to_improve, recommendations, and score.
    """

    prompt = f"""
You are an expert educational assessor in Control Engineering. Your task is to analyze a conversation history between a student (user) and an AI tutor (LLM) during a problem-solving session. The history includes the user's questions, the AI's responses, and any interactive Q&A or evaluations.
Based on the conversation, generate a detailed performance report. Focus on the student's understanding, strengths, weaknesses, and areas for improvement. Be constructive, specific, and evidence-based—reference specific parts of the conversation.
The input is a JSON object where:
- Each key (e.g., UUID) represents one conversation thread.
- Each thread is a list of messages with fields "role" (either "user" or "assistant") and "content".
- Ignore any messages where "role" is not "user" or "assistant".

IMPORTANT: Adapt the tone and style of the report to match the student's communication style with the AI tutor. For example:
- If the student spoke formally (academic/literary), keep the report professional and academic.
- If the student spoke casually (informal/friendly), write the report in a more relaxed and conversational style.

Output STRICTLY in JSON format with these fields:
- "overall_performance": A summary sentence rating the student's performance (e.g., "Strong in basics but needs work on advanced topics. Overall: Good.").
- "strengths": Array of 3-5 bullet points highlighting positive aspects (e.g., "Quick grasp of first-order systems, as shown in correct response to step input question.").
- "weaknesses": Array of 3-5 bullet points on areas of struggle (e.g., "Misunderstanding of pole placement in Ackermann's method, evident from incorrect formula in reply.").
- "key_topics_to_improve": Array of 2-4 specific Control Engineering topics needing more practice (e.g., "Stability analysis", "State-space representation").
- "recommendations": Array of 3-5 actionable suggestions (e.g., "Review Ackermann's formula with examples from textbooks.", "Practice simulations for second-order responses.").
- "score": Integer score out of 100, based on accuracy, depth, and engagement in the conversation.

Conversation History:
{json.dumps(history, ensure_ascii=False)}
"""
    try:
        raw = var.get_llm().predict(prompt).strip()
        data = _json_from_text(raw) or {}
    except Exception:
        data = {}

    out = {
        "overall_performance": data.get("overall_performance", "Performance was fair, with room for improvement in conceptual clarity."),
        "strengths": data.get("strengths", ["Engaged actively with questions.", "Showed persistence in problem-solving."]),
        "weaknesses": data.get("weaknesses", ["Needs more precision in mathematical steps.", "Occasional confusion in stability analysis."]),
        "key_topics_to_improve": data.get("key_topics_to_improve", ["Laplace transforms", "Root locus interpretation"]),
        "recommendations": data.get("recommendations", [
            "Practice solving transfer functions step by step.",
            "Work on interpreting pole-zero plots more carefully.",
            "Review stability criteria using examples from textbooks."
        ]),
        "score": data.get("score", 65),
    }

    return out


def generate_final_result(plan: Dict[str, Any], chat_messages: List[Dict[str, Any]]) -> str:
    """
    (Optional) Text fallback final. We keep it, but we use graph for the real final.
    """
    try:
        convo = "\n".join(
            f"{m['role']}: {m.get('content','')}"
            for m in chat_messages
            if m.get("role") in ("user", "assistant")
        )
        prompt = f"""
You are a CONTROL SYSTEMS instructor. The student has completed the planned steps.
Produce the FINAL RESULT as a concise, self-contained answer in markdown (5–12 lines).
If equations are needed, use inline LaTeX (e.g., ω_n, ζ, G(s), y(t)).
Do not ask questions. Do not add new requirements.

Target summary:
{plan.get('target_summary','(none)')}

Step skeleton (titles + expected answers):
{json.dumps([{'title': s.get('title',''), 'expected_answer': s.get('expected_answer','')} for s in plan.get('steps', [])], ensure_ascii=False)}

Recent student/assistant context:
{convo}
"""
        return var.get_llm().predict(prompt).strip()
    except Exception:
        return "Final result: ✅ The objective stated in the target summary has been achieved."
# ---------------------------------------------------------------------
# UI state helpers (also for step mode)
# ---------------------------------------------------------------------
def generate_title_from_messages(llm, messages):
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

def ensure_core_states():
    st.session_state.setdefault("logged_in", False)
    st.session_state.setdefault("username", "")
    st.session_state.setdefault("sessions", {})
    st.session_state.setdefault("session_titles", {})
    st.session_state.setdefault("active_session", None)
    st.session_state.setdefault("thread_ids", {})
    st.session_state.setdefault("memories", {})
    st.session_state.setdefault("session_meta", {})
    st.session_state.setdefault("index_image", 1)
    # step-mode state (per session; namespaced when used)
    st.session_state.setdefault("step_expr_seen_titles", {})   # sid -> set()
    st.session_state.setdefault("step_plans", {})              # sid -> plan dict
    st.session_state.setdefault("step_progress", {})           # sid -> {"idx": int, "done": bool}
    # cache for final graph
    st.session_state.setdefault("step_graph_display", "")
    st.session_state.setdefault("step_graph_input_en", "")
    # Initialize display_mode to avoid AttributeError
    st.session_state.setdefault("display_mode", "agent")

def get_meta(sid):
    return st.session_state.session_meta.setdefault(
        sid, {"awaiting_confirmation": False, "pending_task_summary": "", "pending_confirm_sentence": "", "pending_graph_input_en": ""}
    )

def memory_for(sid, mode: str = None):
    if mode is None:
        mode = "step" if st.session_state.display_mode == "step" else "agent"
    key = f"{sid}:{mode}"
    if key not in st.session_state.memories:
        st.session_state.memories[key] = get_session_memory(st.session_state.username, sid, mode)
    return st.session_state.memories[key]

def step_seen_titles_for(sid) -> set:
    d = st.session_state.step_expr_seen_titles
    if sid not in d:
        d[sid] = set()
    return d[sid]

def step_plan_for(sid) -> Optional[Dict[str, Any]]:
    return st.session_state.step_plans.get(sid)

def set_step_plan(sid, plan: Dict[str, Any]):
    st.session_state.step_plans[sid] = plan

def step_progress_for(sid) -> Dict[str, int]:
    d = st.session_state.step_progress
    if sid not in d:
        d[sid] = {"idx": 0, "done": False}
    return d[sid]

def reset_step_mode_state(sid):
    st.session_state.step_plans.pop(sid, None)
    st.session_state.step_progress.pop(sid, None)
    st.session_state.step_expr_seen_titles.pop(sid, None)
    # drop cached teaching memory handle (durable store remains on disk)
    st.session_state.memories.pop(f"{sid}:step", None)

def make_hint(step: Dict[str, Any]) -> str:
    """
    Build a short, non-spoiler hint for the step's check_question.
    Priority: concept -> first sentence of explainer -> lightly masked expected_answer.
    """
    concept = (step.get("concept") or "").strip()
    if concept:
        return f"Hint: {concept}"

    expl = (step.get("explainer_md") or "").strip()
    if expl:
        first = expl.split(".")[0].strip()
        return f"Hint: {first}."

    # Fallback: mask most tokens in expected_answer
    import re
    ea = (step.get("expected_answer") or "").strip()
    masked = re.sub(r"\b(\w{3,})\b", lambda m: m.group(0)[0] + "…"*(max(1, len(m.group(0))//2)), ea)
    return f"Hint: {masked}" if masked else "Hint: Think about the step’s key variables and definitions."

def collect_step_states() -> dict:
    """
    Serialize the teaching mode per-session state to a JSON-safe dict.
    """
    out = {}
    for sid, plan in st.session_state.step_plans.items():
        out[sid] = out.get(sid, {})
        out[sid]["plan"] = plan
    for sid, prog in st.session_state.step_progress.items():
        out[sid] = out.get(sid, {})
        out[sid]["progress"] = prog
    # sets are not JSON-serializable → store as lists
    for sid, seen in st.session_state.step_expr_seen_titles.items():
        out[sid] = out.get(sid, {})
        out[sid]["seen_titles"] = sorted(list(seen))
    return out

def load_step_states(step_states: dict):
    """
    Populate session_state from persisted teaching mode state.
    """
    st.session_state.step_plans = {}
    st.session_state.step_progress = {}
    st.session_state.step_expr_seen_titles = {}
    for sid, blob in (step_states or {}).items():
        plan = blob.get("plan")
        prog = blob.get("progress") or {"idx": 0, "done": False}
        seen = set(blob.get("seen_titles") or [])
        if plan:
            st.session_state.step_plans[sid] = plan
        st.session_state.step_progress[sid] = prog
        st.session_state.step_expr_seen_titles[sid] = seen
# ---------------------------------------------------------------------
# UI Chrome
# ---------------------------------------------------------------------
ensure_core_states()

if not st.session_state.logged_in:
    st.title("🔐 Welcome to Your App")
    if st.button("🔙", key="back_to_home_login"):
        st.markdown('<meta http-equiv="refresh" content="0; url=http://localhost:5173">', unsafe_allow_html=True)
    auth_option = st.radio("Choose an option", ["Login", "Signup"], horizontal=True)
    with st.form("auth_form"):
        username = st.text_input("👤 Username")
        password = st.text_input("🔑 Password", type="password")
        submitted = st.form_submit_button(auth_option)
        if submitted:
            if auth_option == "Login":
                if login(username, password):
                    st.success("🎉 Logged in successfully!")
                    st.session_state.logged_in = True
                    st.session_state.username = username
                    user_folder = os.path.join("user_data", username)
                    os.makedirs(user_folder, exist_ok=True)
                    (
                        st.session_state.sessions,
                        st.session_state.session_titles,
                        st.session_state.active_session,
                        st.session_state.index_image,
                        persisted_step_states
                    ) = load_user_data(username)
                    load_step_states(persisted_step_states)
                    if (not st.session_state.active_session) or (st.session_state.active_session not in st.session_state.sessions):
                        new_sid = str(uuid.uuid4())
                        st.session_state.sessions[new_sid] = []
                        st.session_state.session_titles[new_sid] = "Untitled"
                        st.session_state.active_session = new_sid
                        st.session_state.thread_ids[new_sid] = f"thread-{new_sid}"
                    st.rerun()
                else:
                    st.error("🚫 Invalid username or password.")
            else:
                success, msg = signup(username, password)
                st.success(f"✅ {msg}") if success else st.error(f"⚠️ {msg}")
    st.stop()

llm = var.get_llm()
username = st.session_state.username

@st.dialog("📊 Student Performance Report")
def show_report(report):
    # Top summary compact
    st.metric("Score", f"{report['score']} / 100")
    st.markdown("### 📝 Overall Performance")
    st.info(report["overall_performance"])

    # Tabs for details
    tab1, tab2, tab3, tab4 = st.tabs(["✅ Strengths", "⚠️ Weaknesses", "📚 Key Topics", "💡 Recommendations"])

    with tab1:
        for s in report["strengths"]:
             st.markdown(f"- {s}")

    with tab2:
        for w in report["weaknesses"]:
            st.markdown(f"- {w}")

    with tab3:
        for k in report["key_topics_to_improve"]:
            st.markdown(f"- {k}")

    with tab4:
        for r in report["recommendations"]:
            st.markdown(f"- {r}")

# Layout
c1, c2 = st.columns([1.3, 2], gap="medium")

# ---------------- LEFT: Chat column ----------------
with c1:
    chat_box = st.container(height=420)
    sid = st.session_state.active_session
    messages = st.session_state.sessions.get(sid, [])
    memory = memory_for(sid, "agent")
    meta = get_meta(sid)

    # Render chat (user & assistant only; step cards go on the right)
    with chat_box:
        for msg in messages:
            if msg["role"] == "user":
                with st.chat_message("user"): st.markdown(msg["content"])
            elif msg["role"] == "assistant":
                with st.chat_message("assistant"): st.markdown(msg["content"])

    # ---------------- STEP MODE: chat-only with curriculum ----------------
    if st.session_state.display_mode == "step":
        # FIRST input in step mode defines the target question & builds plan
        user_text = st.chat_input("Ask your question.")
        if "first_user_text" not in st.session_state and user_text:
            st.session_state.first_user_text = user_text
        user_query = st.session_state.get("first_user_text", user_text)
        if user_text:
            # store user message
            messages.append({"role": "user", "content": user_text})
            memory.chat_memory.add_user_message(user_text)
            with chat_box:
                with st.chat_message("user"): st.markdown(user_text)

            plan = step_plan_for(sid)
            progress = step_progress_for(sid)

            if plan is None:
                # Build plan now based on the user's question
                plan = plan_curriculum(user_text, username)
                set_step_plan(sid, plan)
                progress["idx"] = 0
                progress["done"] = False
                st.session_state.step_progress[sid] = progress

                # Cache a display sentence + English graph input for final graph run
                st.session_state.step_graph_display = plan.get("target_summary", user_text)
                st.session_state.step_graph_input_en = translate_for_graph_en(st.session_state.step_graph_display)

                # Acknowledge and seed first step card
                ack = "Great — I’ll guide you step-by-step to the answer. Let’s start from the basics."
                messages.append({"role": "assistant", "content": ack})
                memory.chat_memory.add_ai_message(ack)

                # Create the first step-side card entry
                step = plan["steps"][progress["idx"]]
                messages.append({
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

                st.session_state.sessions[sid] = messages
                save_user_data(
                    username,
                    st.session_state.sessions,
                    st.session_state.session_titles,
                    st.session_state.active_session,
                    st.session_state.index_image,
                    step_states=collect_step_states(),
                )
                # --- generate title in STEP mode on first turn ---
                if st.session_state.session_titles.get(sid, "Untitled") == "Untitled":
                    generated = generate_title_from_messages(llm, messages)
                    st.session_state.session_titles[sid] = generated or f"Session {sid[:6]}"
                    save_user_data(
                        username,
                        st.session_state.sessions,
                        st.session_state.session_titles,
                        st.session_state.active_session,
                        st.session_state.index_image,
                        step_states=collect_step_states(),
                    )
                st.rerun()

            else:
                # DONE GUARD: if finished, don't re-enter evaluation
                if progress.get("done"):
                    st.session_state.sessions[sid] = messages
                    save_user_data(
                        username,
                        st.session_state.sessions,
                        st.session_state.session_titles,
                        st.session_state.active_session,
                        st.session_state.index_image,
                        step_states=collect_step_states(),
                    )
                    st.rerun()

                # We are mid-curriculum → treat this as an answer to current step
                step = plan["steps"][progress["idx"]]
                eval_out = evaluate_answer(user_text, step) or {}
                if not isinstance(eval_out, dict): eval_out = {}

                # Decide to move or stay (EASY MODE -> always move next)
                if progress["idx"] < len(plan["steps"]) - 1:
                    # Moving to the next step, add 'ask' card
                    progress["idx"] += 1
                    st.session_state.step_progress[sid] = progress
                    next_step = plan["steps"][progress["idx"]]
                    
                    # Add the next step 'ask' card
                    messages.append({
                        "role": "step_side",
                        "state": "ask",
                        "step_idx": progress["idx"],
                        "total_steps": len(plan["steps"]),
                        "title": next_step["title"],
                        "explainer_md": next_step["explainer_md"],
                        "question": next_step["check_question"],
                        "assessment": "",
                        "feedback_md": "",  # طبیعی بودن اینجا خیلی مهمه
                        "hint_md": next_step.get("hint_md") or make_hint(next_step),
                    })

                    # tiny left ack (message for moving to the next step)
                    # Using natural feedback (we don't need to write fixed responses, just use eval_out's feedback)
                    ack = f"{eval_out.get('feedback_md', 'Nice work!')} Moving to **Step {progress['idx']+1}/{len(plan['steps'])}**."
                    messages.append({"role": "assistant", "content": ack})
                    memory.chat_memory.add_ai_message(ack)

                else:
                    # Final step satisfied → completion + agentic final result
                    done_msg = "Excellent — you’ve reached the final step. Here is the final result."
                    messages.append({"role": "assistant", "content": done_msg})
                    memory.chat_memory.add_ai_message(done_msg)

                    # Mark finished to prevent repeats
                    progress["done"] = True
                    st.session_state.step_progress[sid] = progress

                    # Prepare the graph input (cached or derived)
                    display_sentence = (st.session_state.get("step_graph_display") or
                                        plan.get("target_summary", "") or
                                        "Solve the user’s control task.")
                    # graph_input_en = (st.session_state.get("step_graph_input_en") or
                    #                   translate_for_graph_en(display_sentence))
                    graph_input_en = user_query
                    # Run the agentic graph NOW; render only final controller output
                    with c2:
                        run_graph_and_render(
                            username,
                            sid,
                            graph_input_en,
                            display_sentence,
                            ui_mode="final",  # show final/controller only
                        )

                st.session_state.sessions[sid] = messages
                save_user_data(
                    username,
                    st.session_state.sessions,
                    st.session_state.session_titles,
                    st.session_state.active_session,
                    st.session_state.index_image,
                    step_states=collect_step_states(),
                )
                # --- keep title updated in STEP mode on subsequent turns ---
                if st.session_state.session_titles.get(sid, "Untitled") == "Untitled":
                    generated = generate_title_from_messages(llm, messages)
                    st.session_state.session_titles[sid] = generated or f"Session {sid[:6]}"
                    save_user_data(
                        username,
                        st.session_state.sessions,
                        st.session_state.session_titles,
                        st.session_state.active_session,
                        st.session_state.index_image,
                        step_states=collect_step_states(),
                    )
                st.rerun()

    # ---------------- NON-STEP MODES: orchestrator/graph path ----------------
    else:
        prompt = st.chat_input("Say something")
        if prompt:
            messages.append({"role": "user", "content": prompt})
            memory.chat_memory.add_user_message(prompt)
            with chat_box:
                with st.chat_message("user"): st.markdown(prompt)

            if meta["awaiting_confirmation"]:

                verdict = confirmation_check(var.get_llm(), prompt, meta["pending_confirm_sentence"], memory)
                label = verdict["label"]  # yes / no / later / clarify

                if label == "yes":
                    meta["awaiting_confirmation"] = False
                    with chat_box:
                        with st.chat_message("assistant"):
                            st.markdown(say_like_user("Great! I’ll get started. 🚀", prompt))
                            messages.append({"role": "assistant", "content": "Great! I’ll get started. 🚀"})

                    en_query = meta.get("pending_graph_input_en") or translate_for_graph_en(
                        meta.get("pending_confirm_sentence") or meta.get("pending_task_summary","")
                    )
                    display_sentence = meta.get("pending_confirm_sentence") or meta.get("pending_task_summary","")

                    with c2:
                        run_graph_and_render(
                            username,
                            sid,
                            en_query,
                            display_sentence,
                            ui_mode=st.session_state.display_mode,
                        )

                    meta["pending_task_summary"] = ""
                    meta["pending_confirm_sentence"] = ""
                    meta["pending_graph_input_en"] = ""
                    index_image = st.session_state.index_image
                    save_user_data(
                        username,
                        st.session_state.sessions,
                        st.session_state.session_titles,
                        st.session_state.active_session,
                        st.session_state.index_image,
                        step_states=collect_step_states(),
                    )
                    st.rerun()

                elif label == "no":
                    meta["awaiting_confirmation"] = False
                    meta["pending_task_summary"] = ""
                    meta["pending_confirm_sentence"] = ""
                    meta["pending_graph_input_en"] = ""
                    with chat_box:
                        with st.chat_message("assistant"):
                            st.markdown(say_like_user("No problem. I won’t proceed. If you’d like changes, tell me what to adjust.", prompt))

                elif label == "later":
                    meta["awaiting_confirmation"] = False
                    with chat_box:
                        with st.chat_message("assistant"):
                            st.markdown(say_like_user("Sure—when would you like me to proceed?", prompt))

                else:
                    with chat_box:
                        with st.chat_message("assistant"):
                            st.markdown(
                                say_like_user(
                                    f"Just to confirm, should I proceed with this plan?\n\n**Plan:** {meta['pending_confirm_sentence']}\n\nPlease reply with yes/no.",
                                    prompt
                                )
                            )

            plan = run_orchestrator(memory, prompt, username)
            reply = plan.get("assistant_reply", "")
            mode = plan.get("mode", "clarify")

            with chat_box:
                with st.chat_message("assistant"): st.markdown(reply)

            messages.append({"role": "assistant", "content": reply})
            memory.chat_memory.add_ai_message(reply)

            if mode == "confirm":
                meta["awaiting_confirmation"] = True
                meta["pending_task_summary"] = plan.get("task_summary", "")
                meta["pending_confirm_sentence"] = plan.get("confirm_sentence", "") or plan.get("task_summary","")
                base_for_graph = translate_for_graph_en(meta["pending_confirm_sentence"]) or plan.get("graph_input_en", "")

                aa1 = meta["pending_confirm_sentence"]
                aa2 = translate_for_graph_en(meta["pending_confirm_sentence"])
                aa3 = plan.get("graph_input_en", "")

                meta["pending_graph_input_en"] = base_for_graph

            elif mode == "to_graph":
                prefer_sentence = plan.get("confirm_sentence", "") or plan.get("task_summary","")
                graph_input_en = translate_for_graph_en(prefer_sentence) or plan.get("graph_input_en", "")
                with c2:
                    run_graph_and_render(
                        username,
                        sid,
                        graph_input_en,
                        prefer_sentence,
                        ui_mode=st.session_state.display_mode,
                    )
                    aa1 = prefer_sentence
                    aa2 = translate_for_graph_en(prefer_sentence)

            if sid not in st.session_state.session_titles or st.session_state.session_titles[sid] == "Untitled":
                generated = generate_title_from_messages(llm, messages)
                st.session_state.session_titles[sid] = generated or f"Session {sid[:6]}"

            st.session_state.sessions[sid] = messages
            index_image = st.session_state.index_image
            save_user_data(
                username,
                st.session_state.sessions,
                st.session_state.session_titles,
                st.session_state.active_session,
                st.session_state.index_image,
                step_states=collect_step_states(),
            )
            st.rerun()

    # File uploader (left)
    uploaded = st.file_uploader("📄 Upload a PDF file", type=["pdf"], accept_multiple_files=False, label_visibility="visible")
    
    print("\n" + "="*70)
    print("🔍 FILE UPLOAD CHECK")
    print("="*70)
    print(f"Username: {username}")
    print(f"File uploader returned: {uploaded}")
    
    if uploaded:
        print(f"\n✅ FILE RECEIVED IN STREAMLIT")
        print(f"   Filename: {uploaded.name}")
        print(f"   Size: {uploaded.size} bytes ({uploaded.size / 1024:.1f} KB)")
        print(f"   Type: {uploaded.type}")
        
        user_uploads = os.path.join("user_data", username, "uploads")
        print(f"\n📁 Creating/checking upload directory: {user_uploads}")
        os.makedirs(user_uploads, exist_ok=True)
        print(f"   Directory exists: {os.path.exists(user_uploads)}")
        
        safe_name = f"{uuid.uuid4()}_{os.path.basename(uploaded.name)}"
        file_path = os.path.join(user_uploads, safe_name)
        print(f"\n💾 Saving file to: {file_path}")
        
        try:
            with open(file_path, "wb") as f: 
                content = uploaded.getbuffer()
                f.write(content)
            print(f"   ✅ File saved successfully ({len(content)} bytes written)")
            print(f"   File exists on disk: {os.path.exists(file_path)}")
        except Exception as e:
            print(f"   ❌ ERROR saving file: {e}")
            import traceback
            traceback.print_exc()

        st.markdown("### ✅ Uploaded File")
        file_size_kb = uploaded.size / 1024
        st.markdown(f"📎 **{uploaded.name}** — _{file_size_kb:.1f} KB_")

        print(f"\n📖 Attempting to load PDF with PyPDFLoader...")
        try:
            from langchain.document_loaders import PyPDFLoader
            loader = PyPDFLoader(file_path)
            docs = loader.load()
            print(f"   ✅ PDF loaded successfully - {len(docs)} pages")
            for i, doc in enumerate(docs[:3]):  # Show first 3 pages
                print(f"   Page {i+1} preview: {doc.page_content[:100]}...")
        except Exception as e:
            print(f"   ❌ ERROR loading PDF: {e}")
            import traceback
            traceback.print_exc()
            st.warning(f"Error reading PDF: {e}")
        
        print(f"\n📂 Files in upload directory:")
        try:
            files = os.listdir(user_uploads)
            print(f"   Total files: {len(files)}")
            for file in files:
                full_path = os.path.join(user_uploads, file)
                size = os.path.getsize(full_path)
                print(f"   - {file} ({size} bytes)")
        except Exception as e:
            print(f"   ❌ ERROR listing files: {e}")
    else:
        print("❌ No file uploaded")
    
    print("="*70 + "\n")
    
    # Display mode selection 
    DISPLAY_MODES = {
        "Agent mode": "agent",
        "Result-only mode": "final",
        "Teaching mode": "step",
    }
    st.session_state.setdefault("display_mode", "agent")

    with st.expander("👁️ How do you want to see results?", expanded=True):
        chosen_label = st.radio(
            "",
            list(DISPLAY_MODES.keys()),
            index=list(DISPLAY_MODES.values()).index(st.session_state.display_mode)
                if st.session_state.display_mode in DISPLAY_MODES.values() else 0,
            horizontal=True, 
        )
        new_mode = DISPLAY_MODES[chosen_label]
        if new_mode != st.session_state.display_mode:
            st.session_state.display_mode = new_mode
            st.rerun()

class StepperBar:
    def __init__(self, steps, active_color='gray', completed_color='#4869EE', inactive_color='gray'):
        self.steps = steps
        self.current_step = 0
        self.active_color = active_color
        self.completed_color = completed_color
        self.inactive_color = inactive_color

    def set_current_step(self, step):
        self.current_step = step

    def display(self):
        stepper_html = "<div style='display:flex; justify-content:space-between; margin-bottom: 12px; position: relative;'>"
        for i, step in enumerate(self.steps):
            color = self.completed_color if i < self.current_step else self.inactive_color
            stepper_html += f"""
            <div style='text-align:center; flex-grow:1; width:100%; z-index: 100;'>
                <div style='width:30px; height:30px; border-radius:50%; background-color:{color}; display:inline-block;'></div>
                <div>Step {i+1}</div>
                <div style='max-width: 128px; font-size: 0.72em;'>{step.get("title", "")}</div>
            </div>"""
            if i < len(self.steps) - 1:
                stepper_html += f"""
                    <div style='position:relative; flex-grow:1; width:100%; max-width:56px;'>
                        <div style='height:2px; background-color:{color}; position:absolute; top:15px; left:-16px; right:-16px;'>
                        </div>
                    </div>"""
        stepper_html += "</div>"
        return stepper_html

# ---------------- RIGHT: Results column ----------------
with c2:
    ui_mode = st.session_state.display_mode
    if ui_mode == "step":
        msgs = st.session_state.sessions.get(st.session_state.active_session, [])
        cards = [m for m in msgs if m.get("role") == "step_side"]
        plan = step_plan_for(st.session_state.active_session)
        progress = step_progress_for(st.session_state.active_session)
        stepperbar = None
        st.markdown("### Teaching mode")

        if plan is None or not cards:
            pass
        else:
            steps = plan.get("steps", [])
            stepperbar = StepperBar(steps)
            stepperbar.set_current_step(len(steps)+1 if progress.get("done") else progress.get('idx',0))
            st.markdown(stepperbar.display(), unsafe_allow_html=True)
            total = cards[-1].get("total_steps", len(plan.get("steps", [])))
            for card in cards:
                state = card.get("state", "ask")

                # Gather content
                expl = (card.get("explainer_md") or "").strip()
                qn = (card.get("question") or "").strip()
                feedback_md = (card.get("feedback_md") or "").strip()

                # Skip rendering empty non-ask cards
                if not any([expl, qn, feedback_md]):
                    continue

                # ASK cards: show step badge
                if state == "ask":
                    step_num = min(card.get("step_idx", 0) + 1, total)
                    st.markdown(
                        f"<div class='card'><span class='badge'>Step {step_num}/{total}</span> "
                        f"<span class='step-status'>{'Current' if step_num-1==progress.get('idx',0) else ''}</span>"
                        f"<h4>{card.get('title','Step')}</h4>", unsafe_allow_html=True
                    )
                else:
                    # Feedback / others: no badge
                    title = (card.get("title") or "Feedback").strip()
                    st.markdown("<div class='card'>", unsafe_allow_html=True)
                    st.markdown(f"<h4>{title}</h4>")

                if feedback_md:
                    st.markdown(feedback_md)
                    
                # Body
                if expl:
                    st.markdown(expl)
                
                if qn:
                    st.markdown(f"**Your turn:** {qn}")
                hint = (card.get("hint_md") or "").strip()
                if hint:
                    with st.expander("💡 Hint"):
                        st.markdown(hint)
                st.markdown("</div>", unsafe_allow_html=True)

            # If finished, render the latest agentic final (controller-only) inline
            if progress.get("done"):
                # Find the last graph_result
                last_graph = None
                for m in reversed(msgs):
                    if m.get("role") == "graph_result" and "graph_steps" in m:
                        last_graph = m
                        break

                if last_graph:
                    steps = last_graph.get("graph_steps", [])
                    for stp in steps:
                        if stp.get("agent") == "controller":
                            st.markdown("<div class='card'><span class='badge'>🏁 Final result</span><h4>Outcome</h4>", unsafe_allow_html=True)

                            input_user = (stp.get("input_query_user") or "").strip()
                            input_en = (stp.get("input_query_en") or "").strip()
                            if input_user:
                                st.markdown(f"**Plan (User Language):** {input_user}")
                            if input_en:
                                st.markdown(f"**Graph Input (EN):** {input_en}")
                            if input_user or input_en:
                                st.markdown("---")

                            message = (stp.get("message") or "").strip()
                            if message:
                                st.markdown(message)

                            image_path = stp.get("image")
                            if image_path and os.path.exists(image_path):
                                st.image(image_path, width="stretch")

                            pdf_path_local = stp.get("pdf")
                            if pdf_path_local and os.path.exists(pdf_path_local):
                                with open(pdf_path_local, "rb") as f:
                                    b64 = base64.b64encode(f.read()).decode()
                                iframe = f"""
                                <div style="text-align:center;">
                                <iframe src="data:application/pdf;base64,{b64}" width="500" height="300" type="application/pdf"></iframe>
                                </div>
                                """
                                st.markdown(f"### 📄 Generated PDF:\n\n{iframe}", unsafe_allow_html=True)

                            st.markdown("</div>", unsafe_allow_html=True)
                            break  # only one controller panel

    else:
        st.markdown("### Agent mode" if ui_mode == "agent" else "### Result-only mode")
        msgs = st.session_state.sessions.get(st.session_state.active_session, [])
        for msg in msgs:
            if msg.get("role") == "graph_result" and "graph_steps" in msg:
                ii = 0
                for step in msg["graph_steps"]:
                    agent = step.get("agent", "Unknown")
                    message = step.get("message", "")
                    next_agent = step.get("next", "")
                    image_path = step.get("image")
                    pdf_path_local = step.get("pdf")

                    if ui_mode == "final" and agent != "controller":
                        ii += 1
                        continue

                    if ii == 0:
                        input_user = step.get("input_query_user", "")
                        input_en = step.get("input_query_en", "")
                        legacy = step.get("input_query", "")
                        if input_user or input_en or legacy:
                            if input_user:
                                st.markdown(f"**Plan (User Language):** {input_user}")
                            if input_en:
                                st.markdown(f"**Graph Input (EN):** {input_en}")
                            if (not input_user and not input_en) and legacy:
                                st.markdown(f"**Input Query:** {legacy}")
                            st.markdown("---")

                    st.markdown(f"#### 🧩 Agent: {agent}")
                    render_math_text(message)

                    if agent == "controller" and image_path and os.path.exists(image_path):
                        xx1,xx2,xx3 = st.columns([0.18, 1, 0.1], gap="medium")
                        with xx2:
                            st.image(image_path, width="stretch")

                    if next_agent and ui_mode != "final":
                        st.markdown(f"➡️ **Next Agent:** {next_agent}")

                    if pdf_path_local and os.path.exists(pdf_path_local):

                        with open(pdf_path_local, "rb") as f:
                            pdf_bytes = f.read()
                        b64 = base64.b64encode(pdf_bytes).decode()

                                                # دکمه دانلود PDF

                        pdf_display = f"""
                        <div style="display:flex; justify-content:center; align-items:center; height:90vh;">
                            <iframe src="data:application/pdf;base64,{b64}" width="85%" height="100%" style="border:1px solid #ccc; box-shadow:0 6px 18px rgba(0,0,0,0.08);" type="application/pdf"></iframe>
                        </div>
                        """
                        st.markdown(pdf_display, unsafe_allow_html=True)
                        
                    st.markdown("---")
                    ii += 1

# Sidebar
st.sidebar.markdown('<div class="sidebar-content">', unsafe_allow_html=True)

# a. Select LLM model (dropdown)
config = load_config()
model_keys = [k for k in config.keys() if k.startswith("llm_")]
active_model = config["active_llm"]
labels = [k.replace("llm_", "").upper() for k in model_keys]
key_to_label = dict(zip(model_keys, labels))
label_to_key = {v: k for k, v in key_to_label.items()}
current_label = key_to_label[active_model]
chosen_label = st.sidebar.selectbox(
    "Select LLM model:",
    options=labels,
    index=labels.index(current_label) if current_label in labels else 0,
)
chosen_key = label_to_key[chosen_label]
if chosen_key != active_model:
    update_active_llm(chosen_key)
    st.session_state.pop("llm", None)  # Force reload
    st.rerun()

# b. Sampling temperature (slider)
active_cfg = config[chosen_key]
temperature = active_cfg.get("temperature", 0.0)
new_temp = st.sidebar.slider(
    "Sampling temperature:",
    min_value=0.0,
    max_value=1.0,
    step=0.1,
    value=temperature,
)
if new_temp != temperature:
    update_llm_params(chosen_key, temperature=new_temp)
    st.session_state.pop("llm", None)  # Force reload
    st.rerun()

# View Performance Report button
if st.sidebar.button("📊 View Performance Report", key="view_report", help="See your learning progress"):
    sessions = load_user_data(st.session_state.username)[0]
    history = {
        key: [item for item in items if item.get("role") in ["user", "assistant"]]
        for key, items in sessions.items()
    }
    show_report(generate_user_report(history))

# c. New Session button with icon
if st.sidebar.button("➕ New Chat", key="new_session"):
    if len(st.session_state.sessions) >= 10:
        oldest_sid = list(st.session_state.sessions.keys())[0]
        st.session_state.sessions.pop(oldest_sid, None)
        st.session_state.session_titles.pop(oldest_sid, None)
        st.session_state.thread_ids.pop(oldest_sid, None)
        st.session_state.memories.pop(oldest_sid, None)
        st.session_state.session_meta.pop(oldest_sid, None)
        reset_step_mode_state(oldest_sid)

    sid_new = str(uuid.uuid4())
    st.session_state.active_session = sid_new
    st.session_state.sessions[sid_new] = []
    st.session_state.thread_ids[sid_new] = f"thread-{sid_new}"
    st.session_state.session_titles[sid_new] = "Untitled"
    st.rerun()


# d. Sessions list
for sid in reversed(list(st.session_state.sessions.keys())):
    title = st.session_state.session_titles.get(sid, f"Session {sid[:6]}")
    is_active = (sid == st.session_state.active_session)
    icon = "🟢 " if is_active else "💬 "
    col1, col2 = st.sidebar.columns([0.85, 0.15])
    if col1.button(f"{icon}{title}", key=f"select_{sid}"):
        st.session_state.active_session = sid
        st.rerun()
    if col2.button("🗑️", key=f"delete_{sid}"):
        st.session_state.sessions.pop(sid, None)
        st.session_state.session_titles.pop(sid, None)
        st.session_state.thread_ids.pop(sid, None)
        st.session_state.memories.pop(sid, None)
        st.session_state.session_meta.pop(sid, None)
        reset_step_mode_state(sid)
        persisted = collect_step_states()
        if sid in persisted:
            persisted.pop(sid, None)
        save_user_data(
            username,
            st.session_state.sessions,
            st.session_state.session_titles,
            st.session_state.active_session,
            st.session_state.index_image,
            step_states=persisted,
        )
        if st.session_state.active_session == sid:
            remaining = list(st.session_state.sessions.keys())
            if remaining:
                st.session_state.active_session = remaining[-1]
            else:
                sid_new = str(uuid.uuid4())
                st.session_state.active_session = sid_new
                st.session_state.sessions[sid_new] = []
                st.session_state.thread_ids[sid_new] = f"thread-{sid_new}"
                st.session_state.session_titles[sid_new] = "Untitled"
        st.rerun()

# e. User Info and Logout (in a box)
st.sidebar.markdown('<div class="user-box" style="border: 1px solid #2c3147; border-radius: 8px; padding: 10px; margin-top: 10px;">', unsafe_allow_html=True)
col_user, col_logout = st.sidebar.columns([0.6, 0.4])
with col_user:
    st.markdown(f"<span style='color: #e4e8ef; font-size: 0.95em;'>👤 {username}</span>", unsafe_allow_html=True)
with col_logout:
    if st.button("🚪 Logout", key="logout_button"):
        @st.dialog("Confirm Logout")
        def confirm_logout():
            st.warning("Are you sure you want to log out?")
            col1, col2 = st.columns(2)
            with col1:
                if st.button("Yes", key="logout_confirm"):
                    index_image = st.session_state.index_image
                    save_user_data(
                        username,
                        st.session_state.sessions,
                        st.session_state.session_titles,
                        st.session_state.active_session,
                        index_image,
                        step_states=collect_step_states(),
                    )
                    st.session_state.logged_in = False
                    st.session_state.username = ""
                    st.session_state.sessions = {}
                    st.session_state.session_titles = {}
                    st.session_state.active_session = None
                    st.session_state.thread_ids = {}
                    st.rerun()
            with col2:
                if st.button("No", key="logout_cancel"):
                    st.rerun()
        confirm_logout()
st.sidebar.markdown('</div>', unsafe_allow_html=True)

st.sidebar.markdown('</div>', unsafe_allow_html=True)
    
# Styles
st.markdown("""
<style>
.block-container { 
    padding-top: 5rem; /* Start content below header */
    padding-bottom: 2rem; 
    padding-left: 3rem;
    padding-right: 3rem; 
}
body, .stApp, [data-testid="stAppViewContainer"] {
    background: #191B22;
    margin: 0 !important;
    padding: 0 !important;
}
body, .stApp { background: #191B22; }
.stChatMessageContent { font-size: 1.08em; }
.stTextInput > div > input, .stTextArea textarea {
    background: #23273a; color: #f3f8ff; border: none; border-radius: 7px; font-size: 1.05em;
}
.stButton > button { background: #4363e7; color: #fff; border-radius: 6px; border: none; font-weight: 500; font-size: 1.05em; padding: 7px 0; }
.stButton > button:hover { background: #2542a4; }
::-webkit-scrollbar { width: 7px; background: #1a1c26; }
::-webkit-scrollbar-thumb { background: #2c3147; border-radius: 6px; }
.card { background: #232a35; border: 1px solid #293247; border-radius: 10px; padding: 16px; margin-bottom: 14px; color: #e4e8ef; }
.card h4 { margin-top: 0; }
.badge { display: inline-block; padding: 2px 8px; border-radius: 6px; background: #33405a; font-size: 0.8em; margin-bottom: 6px; }
.step-status { font-size: 0.85em; opacity: 0.8; }

/* Sidebar styles */
section[data-testid="stSidebar"] {
    background-color: #2a2e3b;
    border-right: 1px solid #2a2e3b;
    padding: 16px 0 16px 8px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    transition: width 0.3s ease-in-out;
    z-index: 1000;
    margin: 0 !important;  /* Remove sidebar margin */
}
section[data-testid="stSidebar"]:hover {
    box-shadow: 0 4px 12px rgba(0,0,0,0.2);
}
section[data-testid="stSidebar"] > div > div > div > div {
    display: flex;
    flex-direction: column;
    height: 100%;
    justify-content: space-between;
}
.stSidebar .stButton > button, .stSidebar .stMarkdown {
    background: transparent;
    border: none;
    color: #e4e8ef;
    text-align: left;
    padding: 8px 12px;
    border-radius: 6px;
    transition: background 0.2s ease, color 0.2s ease;
    font-size: 0.95em;
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 4px;
}
.stSidebar .stButton > button:hover, .stSidebar .stMarkdown:hover {
    background: #2c3147;
    color: #ffffff;
}
.stSidebar .session-item {
    cursor: pointer;
    transition: transform 0.2s ease;
}
.stSidebar .session-item:hover {
    transform: scale(1.02);
}
.stSidebar .user-footer {
    padding: 12px;
    border-top: 1px solid #2c3147;
    text-align: center;
    font-size: 0.9em;
    color: #a0a8b8;
    background: #1a1c26;
    position: sticky;
    bottom: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
}
.stSidebar .user-footer:hover {
    color: #ffffff;
}
            
header[data-testid="stHeader"] {
    background-color: #191b22 !important; 
    padding: 0 !important; 
    margin: 0 !important; 
    border-bottom: 1px solid #2c3147;
    top: 0 !important;
    left: 0 !important;
    right: 0 !important;
    width: 100vw !important;
}

/* Remove expander styles (remove default blue boxes) */
div[data-testid="stExpander"] {
    background: transparent;
    border: none;
    border-radius: 0;
    padding: 0;
    margin: 0;
    box-shadow: none;
}
div[data-testid="stExpander"] label {
    font-size: 0.95em;
    color: #e4e8ef;
    font-weight: 400;
    padding: 0;
}
div[data-testid="stExpander"] .stRadio > div {
    display: flex;
    flex-wrap: nowrap;
    gap: 10px;
    justify-content: space-between;
}

/* View Report button style */
.report-button {
    display: flex;
    justify-content: center;
    align-items: center;
    width: 100%; 
    padding: 0 10px; 
}
.report-button > button {
    background: #2e7d32;
    color: #ffffff;
    border: none;
    border-radius: 8px;
    padding: 10px 16px;
    font-size: 1em;
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    transition: background 0.2s ease, transform 0.2s ease;
    width: auto; 
    margin: 0 auto; 
}
button[kind="secondary"][data-testid="baseButton-secondary"][key="logout_button"]:hover {
    background: #b71c1c !important;
    color: #ffffff !important;
}
</style>   
""", unsafe_allow_html=True)