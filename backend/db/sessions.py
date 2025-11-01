import os
import json

def save_user_data(username, sessions, session_titles, active_session, index_image, step_states=None):
    user_folder = os.path.join("user_data", username)
    os.makedirs(user_folder, exist_ok=True)
    user_file = os.path.join(user_folder, "sessions.json")
    data = {
        "sessions": sessions,
        "session_titles": session_titles,
        "active_session": active_session,
        "index_image": index_image,
        "step_states": step_states or {},
    }
    with open(user_file, "w") as f:
        json.dump(data, f, indent=2)

def load_user_data(username):
    user_folder = os.path.join("user_data", username)
    user_file = os.path.join(user_folder, "sessions.json")
    user_file = os.path.join(os.path.dirname(os.path.abspath(__file__)), user_file)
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
