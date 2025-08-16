import os
import streamlit as st
from langgraph.store.memory import InMemoryStore
import config.variables as var
import base64
import time as tt
import shutil
from pathlib import Path
from graph._make_graph import supervisor_graph
from config.config import Pricing, metrics
import subprocess
import config.variables as var
from langchain.chains import LLMChain
from langchain.chains import ConversationChain
import time

import streamlit as st
from openai import OpenAI
import config.variables as var
from langchain.memory import ConversationBufferMemory
from langchain.chains import ConversationChain
from langchain.chat_models import ChatOpenAI
from langchain.prompts import PromptTemplate
from openai import OpenAI
import re

import uuid
from langchain_core.messages import AIMessage, HumanMessage

import json
import hashlib


if 'logged_in' not in st.session_state:
    st.session_state.logged_in = False

if st.session_state.logged_in:
    st.set_page_config(layout="wide")
else:
    st.set_page_config(layout="centered")

# Helper function to hash passwords
def hash_password(password):
    return hashlib.sha256(password.encode()).hexdigest()

# Load or initialize users database
def load_users():
    if not os.path.exists('users.json'):
        with open('users.json', 'w') as f:
            json.dump({}, f)
    with open('users.json', 'r') as f:
        return json.load(f)

# Save users database
def save_users(users):
    with open('users.json', 'w') as f:
        json.dump(users, f)

# Signup functionality
def signup(username, password):
    users = load_users()
    if username in users:
        return False, "Username already exists."
    users[username] = hash_password(password)
    save_users(users)
    return True, "Signup successful. Please log in."

# Login functionality
def login(username, password):
    users = load_users()
    if username in users and users[username] == hash_password(password):
        return True
    return False

def save_user_data(username, sessions, session_titles, active_session):
    user_folder = os.path.join("user_data", username)
    os.makedirs(user_folder, exist_ok=True)
    user_file = os.path.join(user_folder, "sessions.json")
    
    data = {
        "sessions": sessions,
        "session_titles": session_titles,
        "active_session": active_session
    }
    with open(user_file, "w") as f:
        json.dump(data, f, indent=4)


def load_user_data(username):
    user_folder = os.path.join("user_data", username)
    user_file = os.path.join(user_folder, "sessions.json")
    
    if os.path.exists(user_file):
        with open(user_file, "r") as f:
            data = json.load(f)
        return data.get("sessions", {}), data.get("session_titles", {}), data.get("active_session", None)
    else:
        return {}, {}, None



if 'username' not in st.session_state:
    st.session_state.username = ''


if not st.session_state.logged_in:
    # App UI
    st.title("🔐 Hiiiiiiiiiiiiiiiii Welcome to Your App")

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
                        st.session_state.active_session
                    ) = load_user_data(username)

                    if not st.session_state.active_session or st.session_state.active_session not in st.session_state.sessions:
                        session_id = str(uuid.uuid4())
                        st.session_state.sessions[session_id] = []
                        st.session_state.session_titles[session_id] = "Untitled"
                        st.session_state.active_session = session_id

                    st.rerun()


                else:
                    st.error("🚫 Invalid username or password.")

            elif auth_option == "Signup":
                success, msg = signup(username, password)
                if success:
                    st.success(f"✅ {msg}")
                else:
                    st.error(f"⚠️ {msg}")
else:
    pass

# Rest of your app content
def main_content():
    # Create memory only once
    if "memory" not in st.session_state:
        st.session_state.memory = ConversationBufferMemory(return_messages=True)

    # Create LLM only once
    if "llm" not in st.session_state:
        st.session_state.llm = ChatOpenAI(model="gpt-4", temperature=0)

    # Create ConversationChain only once
    if "conv_chain" not in st.session_state:
        st.session_state.conv_chain = ConversationChain(
            llm=st.session_state.llm,
            memory=st.session_state.memory
        )


    clarify_prompt = PromptTemplate(
    input_variables=["chat_history"],
    template="""
    You are a polite and friendly expert in control systems. You are having a conversation with a user who may want help with tasks like simulating, analyzing, or plotting control systems.

    Your job is to:
    - Greet the user warmly and respectfully.
    - Check if the user has clearly specified the task and given enough data (like system type and its parameters — numerator/denominator or state-space matrices).
    - If anything is missing or unclear, ask a short and polite follow-up question to clarify.
    - If the user has provided everything, briefly confirm their intent in a polite way by asking for confirmation. Only proceed if they say yes.

    Rules:
    - Do NOT assume anything not clearly stated.
    - System description must be given **only** in `num/den` or `state-space` format.
    - You must ALWAYS ask for confirmation before proceeding.

    Format your response like this:

    If clarification is needed:
    ASK: <Nice Response>, could you please clarify: <your question>?

    If you are confident:
    READY: Great! Just to confirm, you mean: "<summary of task>" — is that correct? 👍 (in summary of task write system only in num/den or state-space form)

    Chat:
    {chat_history}
    """
    )


    def wrap_frac_with_dollars(md_text):
        def replacer(match):
            before = md_text[:match.start()]
            if before.count('$') % 2 == 1:
                return match.group(1)
            else:
                return f"${match.group(1)}$"
        # This will match \frac{something}{something}, where something can't contain }
        pattern = r'(\\frac\{[^\}]+\}\{[^\}]+\})'
        return re.sub(pattern, replacer, md_text)


    def log_html(agent_type, agent_verbose, agent_message, index_image):
        chunk = f"<h3>{agent_type.upper()}</h3>\n"
        chunk += "<pre>\n"
        chunk += f"<p><strong>Verbose Output:</strong> {agent_verbose}</p>\n"
        chunk += f"<p><strong>Agent Message:</strong> {agent_message}</p>\n"
        if agent_type == "controller" and os.path.exists(f"Output_dir/Images/img_{index_image}.png"):
            chunk += f'<img src="Images/img_{index_image}.png" width="400"><hr>\n'
        chunk += "<pre>\n"
        return chunk

    def log_md(agent_type, agent_verbose, agent_message, index_image):
        agent_verbose_md = agent_verbose.replace("\n", "  \n").replace("`", "'")
        agent_message_md = agent_message.replace("\n", "  \n").replace("`", "'")
        agent_verbose_md = wrap_frac_with_dollars(agent_verbose_md)
        agent_message_md = wrap_frac_with_dollars(agent_message_md)
        chunk = f"### {agent_type.upper()}\n\n"
        chunk += f"**Verbose Output:** {agent_verbose_md}\n\n"
        chunk += f"**Agent Message:** {agent_message_md}\n\n"
        if agent_type == "controller" and os.path.exists(f"Output_dir/Images/img_{index_image}.png"):
            chunk += f'![Image](Output_dir/Images/img_{index_image}.png)\n\n'
        return chunk

    def write_metrics_html(metrics, indent=0):
        for key, value in metrics.items():
            if isinstance(value, dict) and 'score' in value and 'count' in value:
                var.html_log.write(" " * indent + f"<p><b>{key}</b>: Score = {value['score']}, Count = {value['count']}</p>\n")
            else:
                var.html_log.write(" " * indent + f"<p><b>{key}</b>:</p>\n")
                write_metrics_html(value, indent + 4)

    def write_metrics_txt(metrics, indent=0):
        for key, value in metrics.items():
            if isinstance(value, dict) and 'score' in value and 'count' in value:
                var.result_log.write(" " * indent + f"{key}: Score = {value['score']}, Count = {value['count']}\n")
            else:
                var.result_log.write(" " * indent + f"{key}:\n")
                write_metrics_txt(value, indent + 4)


    def img_to_html(path, width="100%"):
        with open(path, "rb") as f:
            data = base64.b64encode(f.read()).decode()
        return f'<img src="data:image/png;base64,{data}" width="{width}"/>'

    st.set_page_config(page_title="Control Engineering LLM", layout="wide")

    st.markdown("""
            <style>
                .block-container {
                        padding-top: 1rem;
                        padding-bottom: 2rem;
                        padding-left: 5rem;
                        padding-right: 5rem;
                    }
            </style>
            """, unsafe_allow_html=True)

    client = OpenAI(api_key=var.api_key)

    if "openai_model" not in st.session_state:
        st.session_state["openai_model"] = "gpt-4"  # Use gpt-4 if available

    if "messages" not in st.session_state:
        st.session_state.messages = [{"role": "assistant", "content": "Hi! Let's get started."}]


    if "agent_results" not in st.session_state:
        st.session_state.agent_results = []

    if "agent_ready" not in st.session_state:
        st.session_state.agent_ready = False

    if "uploaded_files" not in st.session_state:
        st.session_state.uploaded_files = []


    # --- Session State Initialization ---
    if "sessions" not in st.session_state:
        st.session_state.sessions = {}

    if "active_session" not in st.session_state:
        session_id = str(uuid.uuid4())
        st.session_state.active_session = session_id
        st.session_state.sessions[session_id] = []

    if "session_titles" not in st.session_state:
        st.session_state.session_titles = {}

    if "thread_ids" not in st.session_state:
        st.session_state.thread_ids = {}


    st.markdown("""
        <style>
        /* ------------------ Sidebar Container ------------------ */
        section[data-testid="stSidebar"] {
            background-color: #20232a !important;
            width: 15% !important;  /* adjust width */
        }

        section[data-testid="stSidebar"] div:first-child {
            padding-top: 0.1rem !important;
            margin-top: 0 !important;
        }

        /* ------------------ Sidebar Title ------------------ */
        section[data-testid="stSidebar"] h1 {
            font-size: 1.1rem !important;
            font-weight: 700 !important;
            margin-bottom: 1rem;
            display: flex;
            align-items: center;
            gap: 0.5rem;
            color: #ffffff;
        }

        section[data-testid="stSidebar"] h1::before {
            content: "📂";
            font-size: 1.8rem;
        }

        /* ------------------ All Sidebar Buttons ------------------ */
        section[data-testid="stSidebar"] button {
            border-radius: 6px !important;
            padding: 0.35rem 0.8rem !important;
            margin-bottom: 4px !important;
            font-size: 0.85rem !important;
            font-weight: 500 !important;
            width: 100% !important;
            height: auto !important;
            min-height: 34px !important;
            transition: all 0.2s ease-in-out;
        }

        /* ------------------ Session Buttons (inactive) ------------------ */
        .stSidebar button[kind="secondary"] {
            background-color: #4a67f5 !important;
            color: #ffffff !important;
            font-weight: 400;
            font-size: 0.8rem !important;
            width: 85% !important;
            padding: 0.25rem 0.3rem !important;
        }

        /* Hover effect */
        .stSidebar button[kind="secondary"]:hover {
            background-color: #354bd4 !important;
            transform: translateY(-1px);
            box-shadow: 0 4px 14px rgba(74, 103, 245, 0.4);
        }

        /* ------------------ Active Session Button ------------------ */
        button:has(span:contains("🟢")) {
            background-color: #3b56d4 !important;
            color: white !important;
        }

        /* ------------------ Delete Button ------------------ */
        button:has(span:contains("❌")) {
            background-color: #aa2e2e !important;
            color: white !important;
            padding: 0.3rem 0.6rem !important;
            font-size: 0.75rem !important;
            width: auto !important;
            min-width: 30px !important;
            text-align: center;
        }

        button:has(span:contains("❌")):hover {
            background-color: #922222 !important;
        }

        /* ------------------ Inner Button Text ------------------ */
        .stSidebar button span {
            font-size: 0.85rem !important;
        }
        </style>
        """, unsafe_allow_html=True)


    st.sidebar.success(f"👋 Welcome, {st.session_state.username}!")

    if st.sidebar.button("🚪 Logout"):
        save_user_data(
            st.session_state.username, 
            st.session_state.sessions, 
            st.session_state.session_titles, 
            st.session_state.active_session
        )

        st.session_state.logged_in = False
        st.session_state.username = ''
        st.session_state.sessions = {}
        st.session_state.session_titles = {}
        st.session_state.active_session = None
        st.rerun()

    st.sidebar.markdown("### 📂 Sessions")

    if st.sidebar.button("➕ New Session"):
        if len(st.session_state.sessions) >= 10:
            oldest_sid = list(st.session_state.sessions.keys())[0]
            del st.session_state.sessions[oldest_sid]
            st.session_state.session_titles.pop(oldest_sid, None)
            st.session_state.thread_ids.pop(oldest_sid, None)

        session_id = str(uuid.uuid4())
        st.session_state.active_session = session_id
        st.session_state.sessions[session_id] = []
        st.session_state.thread_ids[session_id] = f"thread-{session_id}"
        st.session_state.session_titles[session_id] = "Untitled"

    for sid in reversed(list(st.session_state.sessions.keys())):
        title = st.session_state.session_titles.get(sid, f"Session {sid[:6]}")
        is_active = (sid == st.session_state.active_session)

        with st.sidebar.container():
            col1, col2 = st.columns([0.82, 0.18], gap="small")
            btn_style = "🟢 " + title if is_active else title

            if col1.button(btn_style, key=f"select_{sid}"):
                st.session_state.active_session = sid
                st.rerun()

            if col2.button("❌", key=f"delete_{sid}"):
                del st.session_state.sessions[sid]
                st.session_state.session_titles.pop(sid, None)
                st.session_state.thread_ids.pop(sid, None)

                if st.session_state.active_session == sid:
                    remaining = list(st.session_state.sessions.keys())
                    if remaining:
                        st.session_state.active_session = remaining[-1]
                    else:
                        new_id = str(uuid.uuid4())
                        st.session_state.active_session = new_id
                        st.session_state.sessions[new_id] = []
                        st.session_state.thread_ids[new_id] = f"thread-{new_id}"
                        st.session_state.session_titles[new_id] = "Untitled"
                st.rerun()






    # --- CSS for dark, modern, clean look ---
    st.markdown("""
        <style>
        body, .stApp { background: #191B22; }
        .st-emotion-cache-1kyxreq { color: #eaf2fb; }
        .stChatMessageContent { font-size: 1.08em; }
        .st-bb { background: #212332 !important; }
        .stTextInput > div > input, .stTextArea textarea {
            background: #23273a;
            color: #f3f8ff;
            border: none;
            border-radius: 7px;
            font-size: 1.05em;
        }
        .stButton > button {
            background: #4363e7;
            color: #fff;
            border-radius: 4px;
            border: none;
            font-weight: 500;
            font-size: 1.05em;
            padding: 7px 0;
            width: 200px;
            length: 200px;
        }
        .stButton > button:hover { background: #2542a4; }
        ::-webkit-scrollbar { width: 7px; background: #1a1c26;}
        ::-webkit-scrollbar-thumb { background: #2c3147; border-radius: 6px;}
        </style>
    """, unsafe_allow_html=True)


    c1, c2 = st.columns([1.5, 1.8], gap="large")

    with c1:
        cc1 = st.container(height=15, border=False)
        cc2 = st.container(border=False)

        with cc2:
            # ---------- Custom CSS for Fantasy Flair ----------
            st.markdown("""
                <style>
                    body {
                        background: linear-gradient(120deg,#e0c3fc 0%, #8ec5fc 100%);
                    }
                    .main {
                        background: rgba(255,255,255,0.85) !important;
                        border-radius: 24px;
                        padding: 2rem 3rem;
                        box-shadow: 0 12px 32px 0 #9e8bf8a3;
                    }
                    .title-row {
                        display: flex;
                        align-items: center;
                        gap: 18px;
                        margin-bottom: 0px;
                        margin-top: 8px;
                    }
                    .title-font {
                        font-family: 'Trebuchet MS', 'Lucida Sans Unicode', 'Lucida Grande', 'Lucida Sans', Arial, sans-serif;
                        background: linear-gradient(90deg,#6e8efb,#a777e3,#f7797d);
                        -webkit-background-clip: text;
                        -webkit-text-fill-color: transparent;
                        font-size: 2.1rem;
                        font-weight: 700;
                        letter-spacing: 1.4px;
                    }
                    .logo {
                        width: 80px;
                        height: 80px;
                        border-radius: 16px;
                        margin-bottom: 0;
                    }
                    .fantasy-bar {
                        background: linear-gradient(90deg,#43e97b 0%, #38f9d7 100%);
                        height: 7px;
                        border-radius: 5px;
                        margin: 8px 0 28px 0;
                    }
                    .footer {
                        text-align: center;
                        color: #888;
                        margin-top: 60px;
                        font-size: 0.9rem;
                    }
                    .right-title-font {
                        font-family: 'Trebuchet MS', 'Lucida Sans Unicode', 'Lucida Grande', 'Lucida Sans', Arial, sans-serif;
                        background: linear-gradient(90deg,#6e8efb,#a777e3,#f7797d);
                        -webkit-background-clip: text;
                        -webkit-text-fill-color: transparent;
                        font-size: 2.1rem;
                        font-weight: 650;
                        letter-spacing: 1.5px;
                    }
                </style>
            """, unsafe_allow_html=True)

            st.markdown(
                """
                <div class="title-row">
                    <img src="https://i.imghippo.com/files/aYk9972G.png" class="logo">
                    <div class="title-font">LLM-Agents Controller</div>
                </div>
                """,
                unsafe_allow_html=True
            )

        st.markdown("""
            <style>
                /* ... your existing CSS ... */
                .response-card {
                    background: rgba(180,180,180,0.90);
                    border-radius: 18px;
                    box-shadow: 0 8px 28px #b597f891, 0 1.5px 8px #c1d6f6b2;
                    padding: 1.3rem 1.4rem;
                    margin-bottom: 18px;
                    min-height: 70px;
                    font-size: 1.13rem;
                    color: #222150; /* Deep indigo for great contrast and readability */
                    transition: box-shadow 0.2s;
                }
                .response-card:focus-within, .response-card:hover {
                    box-shadow: 0 12px 36px #c7a3ffc8, 0 3px 14px #85adf7b2;
                }
            </style>
        """, unsafe_allow_html=True)

    with c2:
        
        st.markdown("""
        <style>
        .right-welcome-box {
            background: #232a35;
            color: #e4e8ef;
            border-radius: 10px;
            border: 1px solid #293247;
            padding: 14px 18px 10px 16px;
            margin: 18px 0 18px 0;
            font-family: 'Segoe UI', 'Inter', Arial, sans-serif;
            font-size: 0.99em;
            font-weight: 500;
            line-height: 1.55;
        }
        .right-welcome-box b {
            color: #f6f8ff;
            font-size: 0.99em;
            font-weight: 600;
        }
        </style>
        """, unsafe_allow_html=True)

        st.markdown(
            '''
            <div class="right-welcome-box">
                <b>👋 Hello! Welcome to the Control Engineering Assistant.</b><br>
                Are you ready to explore and master control engineering concepts together?<br>
                Just describe your problem or ask a question, and I'll guide you step by step.
            </div>
            ''',
            unsafe_allow_html=True
        )






    st.markdown('<div class="fantasy-bar"></div>', unsafe_allow_html=True)

    col1, col2 = st.columns([1.3, 2], gap="medium")

    with col1:

        chat_box = st.container(height=380)

        session_id = st.session_state.active_session
        thread_id = st.session_state.thread_ids.get(session_id)
        # Stream through LangGraph
        config = {"configurable": {"thread_id": thread_id}}
        msg_all = ""

        messages = st.session_state.sessions[st.session_state.active_session]
        with chat_box:
            # --- Main Chat UI ---
            for msg in messages:
                if msg['role'] == "user":
                    with st.chat_message("user"):
                        st.markdown(msg["content"])
                if msg['role'] == "assistant":
                    with st.chat_message("assistant"):
                        st.markdown(msg["content"])

        
        if prompt := st.chat_input("Say something"):
            # with placeholder_conv:
                messages.append({"role": "user", "content": prompt})
                with chat_box:
                    with st.chat_message("user"):
                        st.markdown(prompt)
                
                # st.session_state.query_final = prompt

                # ----- LLM & status check -----
                user_input = prompt
                response = st.session_state.conv_chain.run(user_input)
                # st.session_state.messages.append({"role": "assistant", "content": response})

                # Build up chat history text for the clarifier
                # history_text = "\n".join([f"{m['role']}: {m['content']}" for m in messages])
                check_chain_input = clarify_prompt.format(chat_history=st.session_state.memory.buffer)
                status = st.session_state.llm.predict(check_chain_input)

                if st.session_state.get("awaiting_confirmation", False):
                    if user_input.lower() in ["yes", "yeah", "yep", "correct", "that's right", "ok", "okay"]:
                        var.fflag = True
                        st.session_state.awaiting_confirmation = False
                        messages.append({"role": "assistant", "content": "Perfect! Let's proceed. 🚀"})
                        with chat_box:
                            with st.chat_message("assistant"):
                                st.markdown("Perfect! Let's proceed. 🚀")
                    else:
                        var.fflag = False
                        st.session_state.awaiting_confirmation = False
                        # messages.append({"role": "assistant", "content": "Got it! Feel free to clarify or rephrase your request 😊"})
                        # with chat_box:
                        #     with st.chat_message("assistant"):
                        #         st.markdown("Got it! Feel free to clarify or rephrase your request 😊")

                if var.fflag == False:
                    if status.startswith("READY:"):
                        var.fflag = False
                        confirmation_prompt = status[6:].strip()
                        messages.append({"role": "assistant", "content": confirmation_prompt})
                        with chat_box:
                            with st.chat_message("assistant"):
                                st.markdown(confirmation_prompt)
                        st.session_state.awaiting_confirmation = True
                        st.session_state.query_final = re.findall(r'"(.*?)"', confirmation_prompt)[0]
                    elif status.startswith("ASK:"):
                        var.fflag = False
                        followup = status[4:].strip()
                        messages.append({"role": "assistant", "content": followup})
                        with chat_box:
                            with st.chat_message("assistant"):
                                st.markdown(followup)


                def generate_title_from_messages(messages):
                    try:
                        chat_text = "\n".join([f"{m['role']}: {m['content']}" for m in messages])
                        title_prompt = [
                            HumanMessage(content="Summarize this chat in a short 3-5 word title. write a things for sure."),
                            HumanMessage(content=chat_text)
                        ]
                        title_result = st.session_state.llm.invoke(title_prompt)
                        session_title = title_result.content.strip().title()
                        return session_title if session_title else None
                    except Exception as e:
                        return None

                session_id = st.session_state.active_session
                if session_id not in st.session_state.session_titles or st.session_state.session_titles[session_id] == "Untitled":
                    generated_title = generate_title_from_messages(messages)
                    if generated_title:
                        st.session_state.session_titles[session_id] = generated_title
                    else:
                        st.session_state.session_titles[session_id] = f"Session {session_id[:6]}"

                    save_user_data(
                        st.session_state.username, 
                        st.session_state.sessions, 
                        st.session_state.session_titles, 
                        st.session_state.active_session
                    )


                st.session_state.sessions[st.session_state.active_session] = messages
                # save_user_sessions(st.session_state.username, st.session_state.sessions)
                st.rerun()


        st.markdown("""
            <style>
            .uploaded-file-label {
                font-weight: 600;
                color: #f0f0f0;
                font-size: 0.9rem;
                margin-top: 0.5rem;
            }
            .uploaded-file-item {
                background-color: #2b2f3b;
                padding: 8px 12px;
                border-radius: 8px;
                margin-top: 4px;
                font-size: 0.88rem;
                color: #dddddd;
            }
            </style>
        """, unsafe_allow_html=True)


        # Initialize uploaded_files once
        if "uploaded_files" not in st.session_state:
            st.session_state.uploaded_files = []

        # File uploader UI
        uploaded = st.file_uploader(
            "📄 Upload a PDF file", 
            type=["pdf"], 
            accept_multiple_files=False, 
            label_visibility="visible"
        )

        # Handle uploaded file
        if uploaded:
            
            if uploaded.name not in [f.name for f in st.session_state.uploaded_files]:
                st.session_state.uploaded_files.append(uploaded)

            save_folder = "uploaded_files"
            os.makedirs(save_folder, exist_ok=True)
            file_path = os.path.join(save_folder, uploaded.name)

            with open(file_path, "wb") as f:
                f.write(uploaded.getbuffer())

            var.file_path = file_path

            st.markdown("### ✅ Uploaded File")
            file_size_kb = uploaded.size / 1024
            st.markdown(f"📎 **{uploaded.name}** — _{file_size_kb:.1f} KB_")

            from langchain.document_loaders import PyPDFLoader
            loader = PyPDFLoader(file_path)

            pdf_docs = loader.load()  # returns a list of Document objects
            string = "*newpage*"
            for i, con in enumerate(pdf_docs):
                string += con.page_content

                if i == len(pdf_docs):
                    string += "\n*newpage*"

        else:
            var.file_path = ""

        

    with col2:
        cc1, cc2, cc3 = st.columns([0.2,1.6,0.2])
        with cc2:
            st.markdown("### Step-by-Step Results")
            if st.session_state.agent_ready and st.session_state.agent_results:
                for i, step in enumerate(st.session_state.agent_results, 1):
                    st.success(f"**Step {i}:** {step}")
            else:
                st.markdown(
                    '<span style="color:#8c98b8;">'
                    'Results will be shown here after you specify the system and the agent-system starts.'
                    '</span>', unsafe_allow_html=True
                )

            # messages = st.session_state.sessions[st.session_state.active_session]

            # for msg in messages:
            #     if "graph_steps" in msg:
            #         for step in msg["graph_steps"]:
            #             st.markdown(f"#### 🧠 Agent: {step['agent']}")
            #             st.markdown(f"**Message:** {step['message']}")
            #             st.markdown(f"**Next Agent:** {step['next']}")
            #             if step["image"]:
            #                 if os.path.exists(step["image"]):
            #                     st.image(step["image"])
            #             st.markdown("---")

            messages = st.session_state.sessions.get(st.session_state.active_session, [])

            for msg in messages:
                ii = 0
                if msg.get("role") == "graph_result" and "graph_steps" in msg:
                    for step in msg["graph_steps"]:
                        input_query = step.get("input_query", "Unknown")
                        agent = step.get("agent", "Unknown")
                        message = step.get("message", "")
                        next_agent = step.get("next", "")
                        image_path = step.get("image", None)
                        pdf_path_local = step.get("pdf", None)

                        if ii == 0:
                            st.markdown(f"Input Query: {input_query}\n\n------\n\n")

                        st.markdown(f"#### 🧩 Agent: {agent}")
                        st.markdown(f"**Message:** {message}")
                        if next_agent:
                            st.markdown(f"➡️ **Next Agent:** {next_agent}")
                        if image_path and os.path.exists(image_path):
                            st.image(image_path)

                        if pdf_path_local is not None:
                            if os.path.exists(pdf_path_local):
                                with open(pdf_path_local, "rb") as f:
                                    base64_pdf = base64.b64encode(f.read()).decode()

                                pdf_display = (
                                f'<div style="text-align: center;">'
                                f'<iframe src="data:application/pdf;base64,{base64_pdf}" width="500" height="300" type="application/pdf"></iframe>'
                                f'</div>'
                                )
                                st.markdown(f"### 📄 Generated PDF:\n\n{pdf_display}", unsafe_allow_html=True)

                        st.markdown("---")
                        ii += 1



    flag_e = 0

    if var.fflag == True:
        var.fflag = False
        var.iter += 1
        with cc2:
            with st.spinner("The Agents are thinking..."):
                time.sleep(2.5)

                var.Controller_message = ""
                var.x = ""
                var.x2 = ""
                var.index_image = 1
                var.iterations = 1
                var.trial_limit = 10

                if not Path("Output_dir").is_dir():
                    os.mkdir("Output_dir")
                else:
                    shutil.rmtree("Output_dir")
                    os.mkdir("Output_dir")

                os.mkdir("Output_dir/Images")


                with open("Output_dir/result_log.txt", "w") as var.result_log, open("Output_dir/verbose_log.html", "w") as var.html_log:


                    # mem_store = InMemoryStore(index={"embed": embeddings, "dims": 1536})
                    start_time = tt.time()
                    money_cost = 0

                    var.iteration = None

                    total_executed_agents = []

                    var.html_log.write("<html><head><title>Result Log</title></head><body>\n")
                    var.html_log.write("<h1>Streaming Log with Images</h1>\n\n")
                    
                    for var.iteration in range(var.iterations):

                        # try:
                            with open("Output_dir/result.md", "w") as var.md_log:

                                var.html_log.write(f"<h2>Iteration {var.iter}</h2>\n")

                                var.md_log.write("# Result Log\n")
                                var.md_log.write("# Streaming Log with Images\n\n")
                                var.md_log.write(f"## Iteration {var.iter}\n\n")

                                var.result_log.write("=" * 80 + "\n")
                                var.result_log.write(f"Iteration {var.iter}\n")
                                var.result_log.write("=" * 80 + "\n\n")

                                var.result_store = []
                                var.result_store2 = []
                                var.flag = 0
                                var.trial_iter = 0
                                var.executed_agents = []
                                var.text_conversation = " "
                                var.input_parser = " "
                                var.action_parser = " "
                                var.flag_memory = None
                                var.write_memory = 0
                                var.input_message = st.session_state.query_final
                                var.quer = var.input_message


                                # var.final_result = f"Input Query: {st.session_state.query_final}\n\n------\n\n"
                                # st.markdown(var.final_result)
                                st.markdown(f"Input Query: {st.session_state.query_final}\n\n------\n\n")

                                var.html_log.write(f"input_message: {var.input_message}\n")
                                var.result_log.write(f"input_message: {var.input_message}\n")
                                var.md_log.write(f"input_message: {var.input_message}\n")
                                
                                session_id = st.session_state.active_session
                                thread_id = st.session_state.thread_ids.get(session_id)
                                config = {"configurable": {"thread_id": thread_id}}
                                for s in supervisor_graph.stream(
                                    {
                                        "messages": [
                                            ("user", var.input_message)
                                        ],
                                        "recursion_limit": 2
                                    },
                                    config=config,
                                    subgraphs=True,
                                ):
                                    if var.trial_iter >= var.trial_limit:
                                        break

                                    var.agent_type = next(iter(s[1]))
                                    var.agent_message = s[1][var.agent_type]["messages"][-1].content[0]
                                    if var.agent_type == "controller":
                                        var.Controller_message = var.agent_message
                                    var.agent_verbose = s[1][var.agent_type]["messages"][-1].content[1]
                                    var.next_agent_type = s[1][var.agent_type]['next']

                                    a1 = var.agent_type
                                    a2 = var.agent_message
                                    a3 = var.next_agent_type


                                #     graph_output = {
                                #         "agent": var.agent_type,
                                #         "message": var.agent_message,
                                #         "verbose": var.agent_verbose,
                                #         "next": var.next_agent_type,
                                #         "image": f"Output_dir/Images/img_{var.index_image}.png" if (
                                #             var.agent_type == "controller" and os.path.exists(f"Output_dir/Images/img_{var.index_image}.png")
                                #         ) else None
                                #     }

                                #     # ذخیره در سشن فعال
                                #     session_id = st.session_state.active_session
                                #     if not st.session_state.sessions[session_id]:
                                #         st.session_state.sessions[session_id].append({
                                #             "role": "assistant", 
                                #             "content": "Session initialized.", 
                                #             "graph_steps": [graph_output]
                                #         })
                                #     else:
                                #         last = st.session_state.sessions[session_id][-1]
                                #         if "graph_steps" not in last:
                                #             last["graph_steps"] = []
                                #         last["graph_steps"].append(graph_output)

                                #     st.session_state.sessions[st.session_state.active_session].append({
                                #     "role": "graph_result",
                                #     "graph_steps": graph_output
                                # })





                                    st.markdown(f"#### 🧩 Agent: {a1}\n\n**Result:**\n\n{a2}\n\n")
                                    if var.agent_type == "controller" and os.path.exists(f"Output_dir/Images/img_{var.index_image}.png"):
                                        st.image("Output_dir/Images/img_1.png")
                                        # img_html = img_to_html(f"Output_dir/Images/img_{var.index_image}.png")
                                        # st.markdown(f'{img_html}')
                                    if a3:
                                        st.markdown(f"➡️ **Next Agent:** {a3}\n\n")
                                    st.markdown("---\n\n")



                                    html_chunk = log_html(var.agent_type, var.agent_verbose, var.agent_message, var.index_image)
                                    var.html_log.write(html_chunk)

                                    md_chunk = log_md(var.agent_type, var.agent_verbose, var.agent_message, var.index_image)
                                    var.md_log.write(md_chunk)

                                    if var.write_memory == 1:
                                        var.md_log.write(var.text_memory_md)
                                        var.md_log.write("\n\n")
                                        if os.path.exists(var.x):
                                            var.md_log.write(var.img_memory_md)
                                        var.html_log.write(var.text_memory_html)
                                        var.html_log.write("\n\n")
                                        if os.path.exists(var.x2):
                                            var.html_log.write(var.img_memory_html)

                                    var.md_log.flush()
                                    os.fsync(var.md_log.fileno())

                                    var.result_log.write(f"- {var.agent_type.upper()}:\n")
                                    var.result_log.write(f"{var.agent_message}\n")
                                    var.result_log.write("-" * 40 + "\n\n")


                                    money_cost += Pricing(var.input_message, var.agent_verbose)
                                    input_message = var.agent_message

                                    var.executed_agents.append(var.agent_type)
                                    metrics["Arrangement"]["count"] += 1
                                    var.trial_iter += 1

                                    pdf_path = f"Output_dir/result_{var.iter}.pdf"
                                    
                                    graph_output = {
                                        "input_query": var.quer,
                                        "agent": var.agent_type,
                                        "message": var.agent_message,
                                        "verbose": var.agent_verbose,
                                        "next": var.next_agent_type,
                                        "image": f"Output_dir/Images/img_{var.index_image}.png" if (
                                            var.agent_type == "controller" and os.path.exists(f"Output_dir/Images/img_{var.index_image}.png")
                                        ) else None,
                                        "pdf": pdf_path if var.next_agent_type == "communicator" else None}

                                    session_id = st.session_state.active_session

                                    if not st.session_state.sessions[session_id] or st.session_state.sessions[session_id][-1]["role"] != "graph_result":
                                        st.session_state.sessions[session_id].append({
                                            "role": "graph_result",
                                            "graph_steps": [graph_output]
                                        })
                                    else:
                                        st.session_state.sessions[session_id][-1]["graph_steps"].append(graph_output)
                                
                                metrics["Trial"]["count"] += 1
                                total_executed_agents.append(var.executed_agents)
                                var.index_image += 1
                                # print("="*100)
                            
                            
                            subprocess.run(["pandoc", "Output_dir/result.md", "-o", pdf_path, "--pdf-engine=xelatex"])

                            if os.path.exists(pdf_path):
                                with open(pdf_path, "rb") as f:
                                    base64_pdf = base64.b64encode(f.read()).decode()

                                # pdf_display = f'<iframe src="data:application/pdf;base64,{base64_pdf}" width="700" height="500" type="application/pdf"></iframe>'
                                # var.final_result += f"### 📄 Generated PDF:\n\n\n\n{pdf_display}"
                                # st.markdown(var.final_result, unsafe_allow_html=True)

                                # pdf_display = f'<iframe src="data:application/pdf;base64,{base64_pdf}" width="500" height="300" type="application/pdf"></iframe>'
                                # st.markdown(f"### 📄 Generated PDF:\n\n\n\n{pdf_display}")
                                # with open(pdf_path, "rb") as f:
                                #     base64_pdf = base64.b64encode(f.read()).decode()

                                pdf_display = (
                                f'<div style="text-align: center;">'
                                f'<iframe src="data:application/pdf;base64,{base64_pdf}" width="500" height="300" type="application/pdf"></iframe>'
                                f'</div>'
                                )
                                st.markdown(f"### 📄 Generated PDF:\n\n{pdf_display}", unsafe_allow_html=True)

                        # except Exception as e:
                        #     # print(f"\n\nAn error occurred: {e}\n")
                        #     # print("-" * 40 + "\n\n")
                        #     st.markdown(f"Something went wrong!\n\nPlease Try Again.", unsafe_allow_html=True)
                        #     # time.sleep(5)
                        #     flag_e = 1

                end_time = tt.time()
                response_time = end_time - start_time

            if flag_e == 0:
                st.markdown(var.final_result, unsafe_allow_html=True)

# Show main content only after login
if st.session_state.logged_in:
    main_content()
