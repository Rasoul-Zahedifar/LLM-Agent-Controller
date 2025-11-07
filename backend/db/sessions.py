from langchain.memory import ConversationBufferMemory
from langchain_community.chat_message_histories import SQLChatMessageHistory
import os
import json
from typing import Literal
import uuid

def save_user_data(username, sessions):
    user_folder = os.path.join(os.path.dirname(os.path.abspath(__file__)), "user_data")
    user_folder = os.path.join(user_folder, username)
    os.makedirs(user_folder, exist_ok=True)
    user_file = os.path.join(user_folder, "sessions.json")
    data = {
        "sessions": sessions,
    }
    with open(user_file, "w") as f:
        json.dump(data, f, indent=2)
    
def load_user_data(username):
    user_folder = os.path.join(os.path.dirname(os.path.abspath(__file__)), "user_data")
    user_folder = os.path.join(user_folder, username)
    user_file = os.path.join(user_folder, "sessions.json")
    if os.path.exists(user_file):
        with open(user_file, "r") as f:
            data = json.load(f)
        return (
            data.get("sessions", {}),
        )
    return [{}]

def delete_session(username: str, id: str):
    sessions = load_user_data(username)[0]
    sessions.pop(id)
    save_user_data(username, sessions)

    return sessions

def add_session(username):
    sessions = load_user_data(username=username)[0]
    sid_new = str(uuid.uuid4())
    sessions[sid_new] = {
        "title": "Untitled",
        "message_list": [],
        "step_side": [],
        "results": [],
        "plan": {}
    }
    save_user_data(username, sessions)

    return sessions

def get_session(username, id):
    sessions = load_user_data(username)[0]
    session = sessions.get(id, None)

    return session

def add_message(username, id, message):
    sessions = load_user_data(username=username)[0]
    if(sessions.get(id, {}).get("message_list", None) == None):
        sessions[id]["message_list"] = []
    sessions[id]["message_list"].append(message)
    save_user_data(username, sessions)

    return sessions

def add_step_message(username, id, message):
    sessions = load_user_data(username=username)[0]
    if(sessions[id].get("step_side", None) == None):
        sessions[id]["step_side"] = []
    sessions[id]["step_side"].append(message)
    save_user_data(username, sessions)

    return sessions

def get_memmory(username, id, mode: Literal["STEP", "AGENT"]) -> ConversationBufferMemory:
    user_folder = os.path.join(os.path.dirname(os.path.abspath(__file__)), "user_data")
    user_folder = os.path.join(user_folder, username)
    memory_path = os.path.join(user_folder, "memory.sqlite3")
    if(not os.path.exists(memory_path)):
        os.makedirs(memory_path)
    history = SQLChatMessageHistory(
        session_id=f"{username}:{id}:{mode}",
        connection_string=f"sqlite:///{memory_path}",
    )
    return ConversationBufferMemory(return_messages=True, chat_memory=history)

def get_plan(username, id):
    sessions = load_user_data(username)[0]
    session = sessions.get(id, None)
    plan = session.get("plan", None)
    if(plan and plan != {}):
        return plan
    else:
        return None

def set_plan(username, id, plan):
    sessions = load_user_data(username)[0]
    sessions[id]["plan"] = plan
    save_user_data(username, sessions)

    return sessions

def add_result(username, id, result):
    sessions = load_user_data(username)[0]
    sessions[id]["results"] = result
    save_user_data(username, sessions)

def get_imageNames(sid):
    current_dir = os.path.dirname(__file__)    
    project_root = os.path.abspath(os.path.join(current_dir, "../.."))
    target_dir = os.path.join(project_root, "static", "Images", sid)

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
        if name.isdigit():
            numeric_files.append(int(name))

    if not numeric_files:
        return None

    last_index = max(numeric_files)

    return last_index