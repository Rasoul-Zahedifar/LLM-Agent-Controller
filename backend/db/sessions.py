# backend/db/sessions.py

from langchain_classic.memory import ConversationBufferMemory
from db.custom_chat_history import CustomChatMessageHistory
import os
import shutil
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

def clean_session_files(sid):
    image_path = os.path.join(var.USER_IMAGE_PATH, sid)
    file_path = os.path.join(var.USER_FILES_PATH, sid)
    path_to_remove = [image_path, file_path]
    for path in path_to_remove:
        if os.path.isdir(path):
            shutil.rmtree(path)


def delete_session(username: str, id: str):
    sessions = load_user_sessions(username)
    if id in sessions:
        sessions.pop(id)
        save_user_sessions(username, sessions)
        clean_session_files(id)

    return sessions

def add_session(username, answering_mode="result-only"):
    sessions = load_user_sessions(username)
    sid_new = str(uuid.uuid4())
    sessions[sid_new] = {
        "title": "Untitled",
        "message_list": [],
        "learning_graph": None,
        "node_materials": {},
        "answering_mode": answering_mode,
        "pending_files": [],
    }
    save_user_sessions(username, sessions)

    return sessions

def get_session(username, id):
    sessions = load_user_sessions(username)
    session = sessions.get(id, None)

    return session

def set_learning_graph(username: str, session_id: str, learning_graph: dict):
    sessions = load_user_sessions(username)
    if session_id in sessions:
        sessions[session_id]["learning_graph"] = learning_graph
        save_user_sessions(username, sessions)

def get_learning_graph(username: str, session_id: str) -> dict:
    sessions = load_user_sessions(username)
    session = sessions.get(session_id)
    if session:
        return session.get("learning_graph", None)
    return None

def set_active_node(username: str, session_id: str, node_id: str):
    sessions = load_user_sessions(username)
    if session_id in sessions:
        sessions[session_id]["active_node_id"] = node_id
        save_user_sessions(username, sessions)

def get_active_node(username: str, session_id: str) -> str:
    sessions = load_user_sessions(username)
    session = sessions.get(session_id)
    if session:
        return session.get("active_node_id", None)
    return None

def clear_learning_state(username: str, session_id: str):
    """Reset learning graph and active node so a new path can be created."""
    sessions = load_user_sessions(username)
    if session_id in sessions:
        sessions[session_id]["learning_graph"] = None
        sessions[session_id]["active_node_id"] = None
        sessions[session_id]["node_materials"] = {}
        save_user_sessions(username, sessions)

def save_node_material(
    username: str,
    session_id: str,
    node_title: str,
    material: str,
):
    sessions = load_user_sessions(username)

    if session_id in sessions:
        session = sessions[session_id]

        if "node_materials" not in session:
            session["node_materials"] = {}

        session["node_materials"][node_title] = material
        save_user_sessions(username, sessions)

def load_node_material(
    username: str,
    session_id: str,
    node_title: str,
) -> dict:
    sessions = load_user_sessions(username)
    session = sessions.get(session_id)

    if not session:
        return None

    return session.get("node_materials", {}).get(node_title, None)



def add_message(username, id, message):
    sessions = load_user_sessions(username)
    if(sessions.get(id, {}).get("message_list", None) == None):
        sessions[id]["message_list"] = []
    sessions[id]["message_list"].append(message)
    save_user_sessions(username, sessions)

    return sessions[id]

def get_memmory(username: str, id: str, mode: Literal["teaching", "result-only"], llm_type: str = None, llm_temperature: float = None) -> ConversationBufferMemory:
    """
    Get conversation memory for a specific user, session, and mode.
    Messages are stored in app.db with separate username, session_id, and mode columns.
    LLM type and temperature are synced from UserPreference.
    
    Args:
        username: The username
        id: The session ID
        mode: The mode ("teaching" or "result-only")
        llm_type: The LLM model type used (e.g., "gpt-4", "claude")
        llm_temperature: The temperature used for the LLM
    """
    history = CustomChatMessageHistory(
        username=username,
        session_id=id,
        mode=mode,
        llm_type=llm_type,
        llm_temperature=llm_temperature
    )
    return ConversationBufferMemory(return_messages=True, chat_memory=history)

def get_imageFiles(sid):
    target_dir = os.path.join(var.USER_IMAGE_PATH, sid)

    if not os.path.exists(target_dir):
        return []

    image_files = [
        os.path.join(target_dir, f) for f in os.listdir(target_dir)
        if f.lower().endswith(".png") and os.path.isfile(os.path.join(target_dir, f))
    ]
    
    return image_files

def get_new_imgName(sid):
    unique_id = uuid.uuid4().hex
    image_filename = f"img_{unique_id}.png"
    return image_filename

def _read_pending(session):
    """Return the session's pending (staged, not-yet-sent) files.

    Falls back to the legacy 'uploaded_files' key for sessions created before
    the pending/attachment split.
    """
    if session is None:
        return []
    if session.get("pending_files") is not None:
        return session["pending_files"]
    return session.get("uploaded_files", [])

def get_uploaded_files(username, sid):
    sessions = load_user_sessions(username)

    if sid not in sessions:
        return []

    return _read_pending(sessions[sid])

def add_uploaded_file(username, sid, file_id, filename, local_path, openai_id, mime_type=None):
    sessions = load_user_sessions(username)

    if sessions[sid].get("pending_files", None) is None:
        sessions[sid]["pending_files"] = []

    file_record = {
        "filename": filename,
        "local_path": local_path,
        "openai_id": openai_id,
        "file_id": file_id,
        "mime_type": mime_type,
    }

    sessions[sid]["pending_files"].append(file_record)

    save_user_sessions(username, sessions)

    return sessions

def delete_uploaded_file(username, sid, file_id):
    sessions = load_user_sessions(username)

    pending_files = _read_pending(sessions[sid])

    file_record = next((f for f in pending_files if f["file_id"] == file_id), None)

    if not file_record:
        return sessions

    sessions[sid]["pending_files"] = [f for f in pending_files if f["file_id"] != file_id]

    save_user_sessions(username, sessions)

    return sessions

def drain_pending_files(username, sid):
    """Return the pending files and clear the pending list.

    Called once a message is sent: the staged files are consumed (injected into
    the LLM and bound to the message), so they should no longer appear in the
    composer or be re-sent on later turns.
    """
    sessions = load_user_sessions(username)

    if sid not in sessions:
        return []

    pending = _read_pending(sessions[sid])
    sessions[sid]["pending_files"] = []
    save_user_sessions(username, sessions)

    return pending