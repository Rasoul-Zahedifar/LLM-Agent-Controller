# backend/db/sessions.py

from langchain_classic.memory import ConversationBufferMemory
from langchain_community.chat_message_histories import SQLChatMessageHistory
import os
from typing import Literal
import uuid
from common.utils.database import SessionLocal
from models.models import User
import common.config.variables as var

def save_user_sessions(username, sessions):
    with SessionLocal() as db:
        user = db.query(User).filter(User.username == username).first()
        if user:
            user.sessions = sessions
            db.commit()
            db.refresh(user)
    
def load_user_sessions(username):
    with SessionLocal() as db:
        user = db.query(User).filter(User.username == username).first()
        if user:
            return user.sessions or {}
        return {}

def delete_session(username: str, id: str):
    sessions = load_user_sessions(username)
    sessions.pop(id)
    save_user_sessions(username, sessions)

    return sessions

def add_session(username):
    sessions = load_user_sessions(username)
    sid_new = str(uuid.uuid4())
    sessions[sid_new] = {
        "title": "Untitled",
        "message_list": [],
        "step_side": [],
        "results": [],
        "plan": {}
    }
    save_user_sessions(username, sessions)

    return sessions

def get_session(username, id):
    sessions = load_user_sessions(username)
    session = sessions.get(id, None)

    return session

def add_message(username, id, message):
    sessions = load_user_sessions(username)
    if(sessions.get(id, {}).get("message_list", None) == None):
        sessions[id]["message_list"] = []
    sessions[id]["message_list"].append(message)
    save_user_sessions(username, sessions)

    return sessions

def add_step_message(username, id, message):
    sessions = load_user_sessions(username)
    if(sessions[id].get("step_side", None) == None):
        sessions[id]["step_side"] = []
    sessions[id]["step_side"].append(message)
    save_user_sessions(username, sessions)

    return sessions

def get_memmory(id, mode: Literal["STEP", "AGENT"]) -> ConversationBufferMemory:
    DIR_PATH = os.path.dirname(os.path.abspath(__file__))
    MEMORY_PATH = os.path.join(DIR_PATH, "llm_memory.sqlite3")
    
    history = SQLChatMessageHistory(
        session_id=f"{id}:{mode}",
        connection_string=f"sqlite:///{MEMORY_PATH}",
    )
    return ConversationBufferMemory(return_messages=True, chat_memory=history)

def get_plan(username, id):
    sessions = load_user_sessions(username)
    session = sessions.get(id, None)
    plan = session.get("plan", None)
    if(plan and plan != {}):
        return plan
    else:
        return None

def set_plan(username, id, plan):
    sessions = load_user_sessions(username)
    sessions[id]["plan"] = plan
    save_user_sessions(username, sessions)

    return sessions

def add_result(username, id, result):
    sessions = load_user_sessions(username)
    sessions[id]["results"] = result
    save_user_sessions(username, sessions)

def get_imageNames(sid):
    current_dir = os.path.dirname(__file__)    
    project_root = os.path.abspath(os.path.join(current_dir, "../.."))
    # Use the correct path: static/user_images/ instead of static/Images/
    target_dir = os.path.join(project_root, var.USER_IMAGE_PATH, sid)

    if not os.path.exists(target_dir):
        return []

    image_files = [
        f for f in os.listdir(target_dir)
        if f.lower().endswith(".png") and os.path.isfile(os.path.join(target_dir, f))
    ]
    
    return image_files

def get_last_index(sid):
    image_files = get_imageNames(sid)
    if not image_files:
        return None

    numeric_files = []
    for f in image_files:
        name, _ = os.path.splitext(f)
        # Handle both "img_{index}" format and numeric-only filenames
        if name.startswith("img_"):
            try:
                idx = int(name.replace("img_", ""))
                numeric_files.append(idx)
            except ValueError:
                pass
        elif name.isdigit():
            numeric_files.append(int(name))

    if not numeric_files:
        return None

    last_index = max(numeric_files)

    return last_index

def get_uploaded_files(username, sid):
    sessions = load_user_sessions(username)

    if sid not in sessions:
        return []

    return sessions[sid].get("uploaded_files", [])

def add_uploaded_file(username, sid, file_id, filename, local_path, openai_id):
    sessions = load_user_sessions(username)

    if sessions[sid].get("uploaded_files", None) is None:
        sessions[sid]["uploaded_files"] = []

    file_record = {
        "filename": filename,
        "local_path": local_path,
        "openai_id": openai_id,
        "file_id": file_id
    }

    sessions[sid]["uploaded_files"].append(file_record)

    save_user_sessions(username, sessions)

    return sessions

def delete_uploaded_file(username, sid, file_id):
    sessions = load_user_sessions(username)

    uploaded_files = sessions[sid].get("uploaded_files", [])

    file_record = next((f for f in uploaded_files if f["file_id"] == file_id), None)

    if not file_record:
        return sessions

    sessions[sid]["uploaded_files"] = [f for f in uploaded_files if f["file_id"] != file_id]

    save_user_sessions(username, sessions)

    return sessions
