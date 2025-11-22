# backend/common/utils/controller.py

import os
import db.sessions as db 
from backend.graph._make_graph import supervisor_graph, teacher_graph
import common.config.variables as var
from pydantic import BaseModel, Field
from langchain_core.messages import HumanMessage
from common.prompts.prompt import TITLE_PROMPT_TEMPLATE
from services.openai_client import parse_llm_response


class GenerateTitleOutput(BaseModel):
    title: str = Field(description="Short 3-5 word title")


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
    

def check_title(sessions, sid):
        _sessions = sessions.copy()
        title = _sessions[sid].get("title", "Untitled")
        if title == "Untitled":
            message = _sessions[sid].get("message_list", [])
            generated = generate_title_from_messages(message)
            _sessions[sid]["title"] = generated or f"Session {sid[:6]}"
        
        return _sessions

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
    config = {"configurable": {"thread_id": f"thread_{sid}"}}
    if mode == "RESULT-ONLY":
        graph = supervisor_graph
    elif mode == "TEACHING":
        graph = teacher_graph

    graph.invoke(
        {"messages": [("user", user_input)], "recursion_limit": 2},
        config=config,
        context={"session_id": sid, "username": username},
    )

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
    sessions = check_title(db.load_user_sessions(username), sid)
    db.save_user_sessions(username, sessions)
    return db.get_session(username, sid)
