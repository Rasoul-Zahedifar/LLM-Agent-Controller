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
from typing import Optional, Dict

import streamlit as st

# --- LangChain / LLM ---
from langchain.memory import ConversationBufferMemory
from langchain_community.chat_message_histories import SQLChatMessageHistory
from langchain.chat_models import ChatOpenAI
from langchain_core.messages import HumanMessage, AIMessage

# --- Graph (YOUR existing graph) ---
from graph._make_graph import supervisor_graph

# --- Optional pricing/metrics (fallbacks if missing) ---
try:
    from config.config import Pricing, metrics
except Exception:
    Pricing = lambda *a, **k: 0.0
    metrics = {"Arrangement": {"count": 0}, "Trial": {"count": 0}}

# --- Optional API key import (if you keep it in config.variables) ---
try:
    from config import variables as var
    if getattr(var, "api_key", None):
        os.environ["OPENAI_API_KEY"] = var.api_key
except Exception:
    pass

if not Path("Output_dir").is_dir():
    os.mkdir("Output_dir")
    os.mkdir("Output_dir/Images")
else:
    # shutil.rmtree("Output_dir")
    # os.mkdir("Output_dir")
    pass


# -----------------------------------------------------------------------------
# Page config (ONCE)
# -----------------------------------------------------------------------------
st.session_state.setdefault("logged_in", False)

st.set_page_config(page_title="Control Engineering LLM")

if st.session_state.logged_in:
    st.set_page_config(layout="wide")
else:
    st.set_page_config(layout="centered")

# -----------------------------------------------------------------------------
# Secure password hashing (PBKDF2 + salt)
# -----------------------------------------------------------------------------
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

# -----------------------------------------------------------------------------
# Simple user DB (JSON file)
# -----------------------------------------------------------------------------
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

# -----------------------------------------------------------------------------
# Per-user persistent data: sessions/titles/active
# -----------------------------------------------------------------------------
def save_user_data(username, sessions, session_titles, active_session, index_image):
    user_folder = os.path.join("user_data", username)
    os.makedirs(user_folder, exist_ok=True)
    user_file = os.path.join(user_folder, "sessions.json")
    data = {
        "sessions": sessions,
        "session_titles": session_titles,
        "active_session": active_session,
        "index_image": index_image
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
            data.get("index_image", 1)
        )
    return {}, {}, None, 0

# -----------------------------------------------------------------------------
# Memory per user & session (SQLite)
# -----------------------------------------------------------------------------
def get_session_memory(username: str, session_id: str) -> ConversationBufferMemory:
    db_path = f"user_data/{username}/memory.sqlite3"
    os.makedirs(os.path.dirname(db_path), exist_ok=True)
    history = SQLChatMessageHistory(
        session_id=f"{username}:{session_id}",
        connection_string=f"sqlite:///{db_path}",
    )
    return ConversationBufferMemory(return_messages=True, chat_memory=history)

# -----------------------------------------------------------------------------
# Orchestrator (smalltalk / clarify / confirm / to_graph)
# -----------------------------------------------------------------------------
LLM_TEMPERATURE = 0
def get_llm():
    if "llm" not in st.session_state:
        st.session_state.llm = ChatOpenAI(model="gpt-4", temperature=LLM_TEMPERATURE)
    return st.session_state.llm

ORCH_PROMPT = """
You are a multilingual assistant (just persian or english based on user language) for control systems. Read the chat history and the last user message.

Return a STRICT JSON with fields:
- mode: one of ["smalltalk","clarify","confirm","to_graph"]
- assistant_reply: reply in the SAME LANGUAGE as the user's last message (friendly, concise)
- needs: array of missing fields (optional)
- task_summary: short summary of the intended task (in the user's language)
- confirm_sentence: ONE declarative sentence (in the user's language) that states exactly what will be done and is the sentence we will ask the user to confirm. No questions, no extra fluff.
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
    """Translate the entire user sentence to clean English for the graph."""
    if not text or not text.strip():
        return ""
    prompt = f"""Convert the following sentence from the user's language into clean, natural ENGLISH text. 
    The input text is a control system description, so ensure that all terms are preserved accurately.
    INPUT:
    {text}
    ENGLISH:"""
    try:
        return get_llm().predict(prompt).strip()
    except Exception:
        return text

def run_orchestrator(memory: ConversationBufferMemory, last_user_msg: str):
    # Build short history
    msgs = memory.chat_memory.messages[-10:]
    lines = []
    for m in msgs:
        role = "user" if isinstance(m, HumanMessage) else "assistant"
        lines.append(f"{role}: {m.content}")
    history_text = "\n".join(lines)

    # Ask the LLM
    raw = get_llm().predict(ORCH_PROMPT.format(history=history_text, user=last_user_msg))
    try:
        data = json.loads(raw)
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

    # defaults + guarantee clean English for graph, tied to confirm_sentence
    data.setdefault("mode", "clarify")
    data.setdefault("assistant_reply", "")
    data.setdefault("needs", [])
    data.setdefault("task_summary", "")
    data.setdefault("confirm_sentence", "")
    data.setdefault("graph_input_en", "")

    # If graph_input_en is missing, derive from confirm_sentence first, else from task_summary
    if not data["graph_input_en"]:
        basis = data.get("confirm_sentence") or data.get("task_summary", "")
        data["graph_input_en"] = translate_for_graph_en(basis)

    global aaa
    aaa = data.get("confirm_sentence")

    return data


# ---------------- Confirmation classifier (heuristic + LLM) ----------------
POS_PAT = re.compile(r"\b(yes|ok(?:ay)?|yep|yeah|sure|correct|go ahead|sounds good|do it|proceed|confirmed)\b|[👍✅✔️]\Z", re.I)
NEG_PAT = re.compile(r"\b(no|nope|nah|don'?t|stop|cancel|not now|hold on|wait|incorrect|wrong)\b|[❌🚫]\Z", re.I)
LATER_PAT = re.compile(r"\b(later|after|tomorrow|next time|not now|soon|minute|hour|week|month)\b", re.I)

def quick_confirm_heuristic(text: str) -> Optional[str]:
    """Return 'yes'/'no'/'later' or None if unsure."""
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

Guidelines:
- "yes": clear approval to proceed (e.g., "yes", "ok go ahead", "do it").
- "no": rejection/cancel/stop.
- "later": explicit postponement (e.g., "later", "not now", scheduling intent).
- "clarify": questions, ambiguity, or unrelated replies.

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
    """Unified API: returns {'label': yes/no/later/clarify, 'confidence': 0..1}."""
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

    return classify_confirmation_with_llm(get_llm(), user_msg, pending_sentence, history_text)

# -----------------------------------------------------------------------------
# Helpers for localized fixed messages
# -----------------------------------------------------------------------------
def say_like_user(en_text: str, user_last_msg: str) -> str:
    prompt = f"""Rewrite the following message in the SAME LANGUAGE as the user's last message. Keep emojis.
USER LAST MESSAGE:
{user_last_msg}

MESSAGE TO REWRITE (English):
{en_text}

REWRITTEN:"""
    try:
        return get_llm().predict(prompt).strip()
    except Exception:
        return en_text


# -----------------------------------------------------------------------------
# Graph runner (robust extraction + per-user output dir)
# -----------------------------------------------------------------------------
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

def run_graph_and_render(
    username: str,
    session_id: str,
    graph_input_en: str,
    display_input_text: str = None,
    ui_mode: str = "agent",   # NEW: "agent" | "final" | "step"
):
    """graph_input_en MUST be English. display_input_text is what we show to the user (their language)."""
    thread_id = st.session_state.thread_ids.get(session_id) or f"thread-{session_id}"
    config = {"configurable": {"thread_id": thread_id}}

    # per-user/session output dir
    out_dir = Path("user_data") / username / "Output" / session_id
    var.out_dir = out_dir
    var.parser_flag = 0
    if out_dir.exists(): shutil.rmtree(out_dir)
    (out_dir / "Images").mkdir(parents=True, exist_ok=True)

    # Get the index image
    index_image = st.session_state.index_image
    var.index_image = index_image

    # what to show in UI/PDF
    display_input_user = (display_input_text or "").strip()
    display_input_en = (graph_input_en or "").strip()

    # ---------- Small helper: educational blurb (only in step mode) ----------
    def _edu_blurb(question_text: str, agent_name: str, agent_msg: str) -> str:
        prompt = f"""
        The user asked: {question_text or display_input_en}
        An agent ({agent_name}) just produced this step:

        ---
        {agent_msg}
        ---

        Write a 3-6 bullet "What to learn" list for a control engineering student:
        - short bullets
        - include key formula(s) in LaTeX where helpful (no $$ wrappers)
        - if appropriate, add 1 line of 'Try this:' with a tiny exercise
        Return only markdown bullets (+ one 'Try this:' line if relevant).
        """
        try:
            return get_llm().predict(prompt).strip()
        except Exception:
            return ""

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

            # Decide visibility for this step
            show_this_step = (
                (ui_mode == "agent") or
                (ui_mode == "final" and node == "controller") or
                (ui_mode == "step")
            )

            # Render conditionally
            edu_md = ""
            if show_this_step:
                # In "final" mode, skip non-controller entirely
                if not (ui_mode == "final" and node != "controller"):
                    st.markdown(f"#### 🧩 Agent: {node}\n\n{text}")

                    # controller image
                    img_path = f"{var.out_dir}/Images/img_{var.index_image}.png"
                    if node == "controller" and os.path.exists(img_path):
                        st.image(img_path)

                    # "Next Agent" hint except in final mode
                    if nxt and ui_mode != "final":
                        st.markdown(f"➡️ **Next Agent:** {nxt}")

                    # Educational content in step mode
                    if ui_mode == "step":
                        edu_md = _edu_blurb(display_input_user or display_input_en, node, text)
                        if edu_md:
                            with st.expander("📚 What to learn from this step"):
                                st.markdown(edu_md)

                    st.markdown("---")

            # Save step payload (for history/replay)
            step_payload = {
                "agent": node,
                "message": text,
                "verbose": "",
                "next": nxt,
                "image": f"{var.out_dir}/Images/img_{var.index_image}.png"
                    if (node == "controller" and os.path.exists(f"{var.out_dir}/Images/img_{var.index_image}.png"))
                    else None,
                "pdf": None,
                "edu": edu_md if ui_mode == "step" else "",  # store edu only if generated
            }
            if trial_count == 0:
                # store both for the first step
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

        # Build markdown & PDF with BOTH lines
        md_path = out_dir / "result.md"
        pdf_path = out_dir / "result.pdf"
        try:
            with open(md_path, "w", encoding="utf-8") as f:
                f.write("# Streaming Log\n\n")
                if display_input_user:
                    f.write(f"**Plan (User Language):** {display_input_user}\n\n")
                f.write(f"**Graph Input (EN):** {display_input_en}\n\n---\n")
                for stp in steps:
                    f.write(f"### Agent: {stp['agent']}\n\n{stp['message']}\n\n")
                    if stp.get("next"):
                        f.write(f"**Next:** {stp['next']}\n\n")
                    # include education if present
                    if stp.get("edu"):
                        f.write("\n**Learning:**\n\n")
                        f.write(stp["edu"] + "\n\n")
                    f.write("---\n")
            try:
                import subprocess
                subprocess.run(
                    ["pandoc", str(md_path), "-o", str(pdf_path), "--pdf-engine=xelatex"],
                    check=True
                )
                if pdf_path.exists():
                    with open(pdf_path, "rb") as f:
                        b64 = base64.b64encode(f.read()).decode()
                    iframe = f"""
                    <div style="text-align:center;">
                    <iframe src="data:application/pdf;base64,{b64}" width="500" height="300" type="application/pdf"></iframe>
                    </div>
                    """
                    st.markdown(f"### 📄 Generated PDF:\n\n{iframe}", unsafe_allow_html=True)
                    if steps:
                        steps[-1]["pdf"] = str(pdf_path)
            except Exception:
                pass
        except Exception as e:
            st.warning(f"Text report was not created: {e}")

        # Save steps into messages
        st.session_state.sessions[session_id].append({"role": "graph_result", "graph_steps": steps})
        save_user_data(
            st.session_state.username,
            st.session_state.sessions,
            st.session_state.session_titles,
            st.session_state.active_session,
            index_image
        )
        index_image += 1


# -----------------------------------------------------------------------------
# UI Helpers
# -----------------------------------------------------------------------------
def generate_title_from_messages(llm, messages):
    try:
        chat_text = "\n".join([f"{m['role']}: {m['content']} " for m in messages])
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
    st.session_state.setdefault("memories", {})        # sid -> Memory
    st.session_state.setdefault("session_meta", {})    # sid -> {"awaiting_confirmation": bool, "pending_task_summary": "", "pending_confirm_sentence": "", "pending_graph_input_en": ""}

def get_meta(sid):
    return st.session_state.session_meta.setdefault(
        sid, {"awaiting_confirmation": False, "pending_task_summary": "", "pending_confirm_sentence": "", "pending_graph_input_en": ""}
    )

def memory_for(sid):
    if sid not in st.session_state.memories:
        st.session_state.memories[sid] = get_session_memory(st.session_state.username, sid)
    return st.session_state.memories[sid]

# -----------------------------------------------------------------------------
# Auth UI
# -----------------------------------------------------------------------------
ensure_core_states()

if not st.session_state.logged_in:
    st.title("🔐 Welcome to Your App")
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
                        st.session_state.index_image
                    ) = load_user_data(username)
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

# -----------------------------------------------------------------------------
# Main App (after login)
# -----------------------------------------------------------------------------
llm = get_llm()
username = st.session_state.username

# Sidebar
st.sidebar.success(f"👋 Welcome, {username}!")
if st.sidebar.button("🚪 Logout"):
    index_image = st.session_state.index_image
    save_user_data(username, st.session_state.sessions, st.session_state.session_titles, st.session_state.active_session, index_image)
    st.session_state.logged_in = False
    st.session_state.username = ""
    st.session_state.sessions = {}
    st.session_state.session_titles = {}
    st.session_state.active_session = None
    st.session_state.thread_ids = {}
    st.rerun()

st.sidebar.markdown("### 📂 Sessions")
if st.sidebar.button("➕ New Session"):
    if len(st.session_state.sessions) >= 10:
        oldest_sid = list(st.session_state.sessions.keys())[0]
        st.session_state.sessions.pop(oldest_sid, None)
        st.session_state.session_titles.pop(oldest_sid, None)
        st.session_state.thread_ids.pop(oldest_sid, None)
        st.session_state.memories.pop(oldest_sid, None)
        st.session_state.session_meta.pop(oldest_sid, None)

    sid = str(uuid.uuid4())
    st.session_state.active_session = sid
    st.session_state.sessions[sid] = []
    st.session_state.thread_ids[sid] = f"thread-{sid}"
    st.session_state.session_titles[sid] = "Untitled"

for sid in reversed(list(st.session_state.sessions.keys())):
    title = st.session_state.session_titles.get(sid, f"Session {sid[:6]}")
    is_active = (sid == st.session_state.active_session)
    col1, col2 = st.sidebar.columns([0.82, 0.18], gap="small")
    btn_label = "🟢 " + title if is_active else title
    if col1.button(btn_label, key=f"select_{sid}"):
        st.session_state.active_session = sid
        st.rerun()
    if col2.button("❌", key=f"delete_{sid}"):
        st.session_state.sessions.pop(sid, None)
        st.session_state.session_titles.pop(sid, None)
        st.session_state.thread_ids.pop(sid, None)
        st.session_state.memories.pop(sid, None)
        st.session_state.session_meta.pop(sid, None)
        if st.session_state.active_session == sid:
            remaining = list(st.session_state.sessions.keys())
            if remaining:
                st.session_state.active_session = remaining[-1]
            else:
                new_sid = str(uuid.uuid4())
                st.session_state.active_session = new_sid
                st.session_state.sessions[new_sid] = []
                st.session_state.thread_ids[new_sid] = f"thread-{new_sid}"
                st.session_state.session_titles[new_sid] = "Untitled"
        st.rerun()


# --- Display mode (UI view) ---
DISPLAY_MODES = {
    "Agent mode": "agent",
    "Final result": "final",
    "Step-by-step": "step",
}
st.session_state.setdefault("display_mode", "agent")

st.sidebar.markdown("### 👁️ View")
chosen_label = st.sidebar.radio(
    "How do you want to see results?",
    list(DISPLAY_MODES.keys()),
    index=list(DISPLAY_MODES.values()).index(st.session_state.display_mode)
        if st.session_state.display_mode in DISPLAY_MODES.values() else 0,
)

new_mode = DISPLAY_MODES[chosen_label]
if new_mode != st.session_state.display_mode:
    st.session_state.display_mode = new_mode
    st.rerun()  # immediate apply so you don't need to click twice


# --- Decorative CSS (short & robust) ---
st.markdown("""
<style>
.block-container { padding-top: 1rem; padding-bottom: 2rem; padding-left: 3rem; padding-right: 3rem; }
body, .stApp { background: #191B22; }
.stChatMessageContent { font-size: 1.08em; }
.stTextInput > div > input, .stTextArea textarea {
    background: #23273a; color: #f3f8ff; border: none; border-radius: 7px; font-size: 1.05em;
}
.stButton > button { background: #4363e7; color: #fff; border-radius: 6px; border: none; font-weight: 500; font-size: 1.05em; padding: 7px 0; }
.stButton > button:hover { background: #2542a4; }
::-webkit-scrollbar { width: 7px; background: #1a1c26; }
::-webkit-scrollbar-thumb { background: #2c3147; border-radius: 6px; }
</style>
""", unsafe_allow_html=True)

c1, c2 = st.columns([1.4, 1.8], gap="large")

with c1:
    cc1 = st.container(height=15, border=False)
    cc2 = st.container(border=False)

    with cc2:
        st.markdown("""
            <style>
                body { background: linear-gradient(120deg,#e0c3fc 0%, #8ec5fc 100%); }
                .main { background: rgba(255,255,255,0.85) !important; border-radius: 24px; padding: 2rem 3rem; box-shadow: 0 12px 32px 0 #9e8bf8a3; }
                .title-row { display: flex; align-items: center; gap: 18px; margin-bottom: 0px; margin-top: 8px; }
                .title-font { background: linear-gradient(90deg,#6e8efb,#a777e3,#f7797d); -webkit-background-clip: text; -webkit-text-fill-color: transparent; font-size: 2.1rem; font-weight: 700; letter-spacing: 1.4px; }
                .logo { width: 80px; height: 80px; border-radius: 16px; margin-bottom: 0; }
                .fantasy-bar { background: linear-gradient(90deg,#43e97b 0%, #38f9d7 100%); height: 7px; border-radius: 5px; margin: 8px 0 28px 0; }
                .footer { text-align: center; color: #888; margin-top: 60px; font-size: 0.9rem; }
            </style>
        """, unsafe_allow_html=True)

        st.markdown(
            """
            <div class="title-row">
                <img src="https://i.imghippo.com/files/aYk9972G.png" class="logo">
                <div class="title-font">LLM-Agents-Controller</div>
            </div>
            """,
            unsafe_allow_html=True
        )

with c2:
    st.markdown("""
    <div style="background:#232a35;color:#e4e8ef;border-radius:10px;border:1px solid #293247;padding:14px 16px;margin:18px 0;font-size:0.99em;">
        <b>👋 Hello! Welcome to the Control Engineering Assistant.</b><br>
        Tell me your control task. I can clarify missing inputs, confirm the plan, and then run the multi-agent graph.
    </div>
    """, unsafe_allow_html=True)

st.markdown('<div style="height:6px;background:linear-gradient(90deg,#43e97b,#38f9d7);border-radius:5px;margin:8px 0 20px 0;"></div>', unsafe_allow_html=True)

col1, col2 = st.columns([1.3, 2], gap="medium")

# ---------------- Chat column ----------------
with col1:
    chat_box = st.container(height=420)
    sid = st.session_state.active_session
    messages = st.session_state.sessions.get(sid, [])
    memory = memory_for(sid)
    meta = get_meta(sid)

    with chat_box:
        for msg in messages:
            if msg["role"] == "user":
                with st.chat_message("user"): st.markdown(msg["content"])
            elif msg["role"] == "assistant":
                with st.chat_message("assistant"): st.markdown(msg["content"])

    prompt = st.chat_input("Say something")
    if prompt:
        # 1) store/display user msg
        messages.append({"role": "user", "content": prompt})
        memory.chat_memory.add_user_message(prompt)
        with chat_box:
            with st.chat_message("user"): st.markdown(prompt)

        # 2) if awaiting confirmation, check yes/no/later/clarify
        if meta["awaiting_confirmation"]:
            verdict = confirmation_check(get_llm(), prompt, meta["pending_confirm_sentence"], memory)
            label = verdict["label"]  # yes / no / later / clarify

            if label == "yes":
                meta["awaiting_confirmation"] = False
                with chat_box:
                    with st.chat_message("assistant"):
                        st.markdown(say_like_user("Great! I’ll get started. 🚀", prompt))

                # ALWAYS send the English translation of the exact confirmation sentence
                en_query = meta.get("pending_graph_input_en") or translate_for_graph_en(
                    meta.get("pending_confirm_sentence") or meta.get("pending_task_summary","")
                )
                # pass the user-language confirm sentence for UI/PDF
                display_sentence = meta.get("pending_confirm_sentence") or meta.get("pending_task_summary","")

                with col2:
                    run_graph_and_render(
                        username,
                        sid,
                        en_query,
                        display_sentence,
                        ui_mode=st.session_state.display_mode,  # pass mode
                    )

                meta["pending_task_summary"] = ""
                meta["pending_confirm_sentence"] = ""
                meta["pending_graph_input_en"] = ""
                index_image = st.session_state.index_image
                save_user_data(username, st.session_state.sessions, st.session_state.session_titles, st.session_state.active_session, index_image)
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

            else:  # clarify
                with chat_box:
                    with st.chat_message("assistant"):
                        st.markdown(
                            say_like_user(
                                f"Just to confirm, should I proceed with this plan?\n\n**Plan:** {meta['pending_confirm_sentence']}\n\nPlease reply with yes/no.",
                                prompt
                            )
                        )

        # 3) orchestrate
        plan = run_orchestrator(memory, prompt)
        reply = plan.get("assistant_reply", "")
        mode = plan.get("mode", "clarify")

        with chat_box:
            with st.chat_message("assistant"): st.markdown(reply)

        messages.append({"role": "assistant", "content": reply})
        memory.chat_memory.add_ai_message(reply)
        import numpy as np
        with open(f"Output_dir/a1.txt", "w") as zz:
            zz.write(f"{mode}\n\n")
            if mode == "confirm":
                meta["awaiting_confirmation"] = True
                meta["pending_task_summary"] = plan.get("task_summary", "")
                meta["pending_confirm_sentence"] = plan.get("confirm_sentence", "") or plan.get("task_summary","")
                base_for_graph = translate_for_graph_en(meta["pending_confirm_sentence"]) or plan.get("graph_input_en", "")

                aa1 = meta["pending_confirm_sentence"]
                aa2 = translate_for_graph_en(meta["pending_confirm_sentence"])
                aa3 = plan.get("graph_input_en", "")
                
                zz.write(f"Hiiiiiiiiiiiiiiiiiii\n\n")
                zz.write(f"{aa1} \n\n {aa2} \n\n {base_for_graph}\n\n {aa3}")

                meta["pending_graph_input_en"] = base_for_graph

            elif mode == "to_graph":
                prefer_sentence = plan.get("confirm_sentence", "") or plan.get("task_summary","")
                graph_input_en = translate_for_graph_en(prefer_sentence) or plan.get("graph_input_en", "")
                with col2:
                    run_graph_and_render(
                        username,
                        sid,
                        graph_input_en,
                        prefer_sentence,
                        ui_mode=st.session_state.display_mode,  # pass mode
                    )
                    aa1 = prefer_sentence
                    aa2 = translate_for_graph_en(prefer_sentence)

                    zz.write(f"Byeeeeeeeeeeeeeeee\n\n")
                    zz.write(f"{aa1} \n\n {aa2} \n\n {graph_input_en}\n\n")

        # Generate a title if new/untitled
        if sid not in st.session_state.session_titles or st.session_state.session_titles[sid] == "Untitled":
            generated = generate_title_from_messages(llm, messages)
            st.session_state.session_titles[sid] = generated or f"Session {sid[:6]}"

        # persist immediately
        st.session_state.sessions[sid] = messages
        index_image = st.session_state.index_image
        save_user_data(username, st.session_state.sessions, st.session_state.session_titles, st.session_state.active_session, index_image)
        st.rerun()

    # ---- File uploader (per user, safe name) ----
    uploaded = st.file_uploader("📄 Upload a PDF file", type=["pdf"], accept_multiple_files=False, label_visibility="visible")
    if uploaded:
        user_uploads = os.path.join("user_data", username, "uploads")
        os.makedirs(user_uploads, exist_ok=True)
        safe_name = f"{uuid.uuid4()}_{os.path.basename(uploaded.name)}"
        file_path = os.path.join(user_uploads, safe_name)
        with open(file_path, "wb") as f: f.write(uploaded.getbuffer())

        st.markdown("### ✅ Uploaded File")
        file_size_kb = uploaded.size / 1024
        st.markdown(f"📎 **{uploaded.name}** — _{file_size_kb:.1f} KB_")

        try:
            from langchain.document_loaders import PyPDFLoader
            loader = PyPDFLoader(file_path)
            _ = loader.load()
        except Exception as e:
            st.warning(f"Error reading PDF: {e}")

# ---------------- Results column ----------------
with col2:
    st.markdown("### Step-by-Step Results")
    ui_mode = st.session_state.display_mode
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
                edu_md = step.get("edu", "")

                # show both user-language and EN inputs (only once)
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

                # filter per UI mode
                if ui_mode == "final" and agent != "controller":
                    ii += 1
                    continue

                # render
                st.markdown(f"#### 🧩 Agent: {agent}")
                st.markdown(message)

                if agent == "controller" and image_path and os.path.exists(image_path):
                    st.image(image_path)

                if next_agent and ui_mode != "final":
                    st.markdown(f"➡️ **Next Agent:** {next_agent}")

                # educational material (only in step mode, if exists)
                if ui_mode == "step" and edu_md:
                    with st.expander("📚 What to learn from this step"):
                        st.markdown(edu_md)

                # PDF preview (unchanged)
                if pdf_path_local and os.path.exists(pdf_path_local):
                    with open(pdf_path_local, "rb") as f:
                        b64 = base64.b64encode(f.read()).decode()
                    iframe = f"""
                    <div style="text-align:center;">
                    <iframe src="data:application/pdf;base64,{b64}" width="500" height="300" type="application/pdf"></iframe>
                    </div>
                    """
                    st.markdown(f"### 📄 Generated PDF:\n\n{iframe}", unsafe_allow_html=True)

                st.markdown("---")
                ii += 1

# ---------- Footer ----------
st.markdown("<div class='footer'>Made by Rasoul Zahedifar, Seyed Ali Mirghasemi, Alireza Taheri<br/>LLM-Agents-Controller [َAugust 2025].</div>", unsafe_allow_html=True)
