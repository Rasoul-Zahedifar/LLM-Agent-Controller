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
    """Extract text content from a message object."""
    content = getattr(msg_obj, "content", msg_obj)
    
    # Handle list content (e.g., multiple parts)
    if isinstance(content, list):
        parts = []
        for c in content:
            if hasattr(c, "text"):
                parts.append(c.text)
            elif isinstance(c, str):
                parts.append(c)
            elif isinstance(c, dict) and "text" in c:
                parts.append(c["text"])
        return "\n".join(parts).strip()
    
    return str(content).strip()


def run_graph(username, sid, mode, user_input):
    """Run the appropriate graph and save the assistant's response."""
    # Select the appropriate graph
    graph = supervisor_graph if mode == "RESULT-ONLY" else teacher_graph
    
    # Configure the graph
    config = {"configurable": {"thread_id": f"thread_{sid}"}}
    
    try:
        # Invoke the graph
        result = graph.invoke(
            {"messages": [("user", user_input)]},
            config=config,
            context={"session_id": sid, "username": username},
        )
        
        # Extract assistant response from result
        if not result or "messages" not in result or not result["messages"]:
            print("[run_graph] ERROR: No messages in graph result")
            return None
            
        messages = result["messages"]
        
        # Extract the orchestrator's response (the user-facing message)
        # Note: The orchestrator node already saves to DB, so we don't save again
        assistant_content = None
        for msg in reversed(messages):
            msg_name = getattr(msg, "name", None)
            if msg_name == "orchestrator":
                assistant_content = safe_extract_text(msg)
                break
        
        # Fallback to last message if no orchestrator found
        if not assistant_content:
            assistant_content = safe_extract_text(messages[-1])
        
        return assistant_content
        
    except Exception as e:
        print(f"[run_graph] ERROR: {e}")
        import traceback
        traceback.print_exc()
        return None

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


def handle_user_test(username, sid, mode, user_text, memory):
    """Handle user message: run graph, save response, update session."""
    # Build conversation history
    history_lines = []
    for message in memory.chat_memory.get_messages():
        role = "user" if isinstance(message, HumanMessage) else "assistant"
        content = getattr(message, "content", "")
        history_lines.append(f"{role}: {content}")
    
    # Prepare input with history context
    if history_lines:
        history_text = "\n".join(history_lines)
        user_input = f"user query: {user_text}\nhistory: {history_text}"
    else:
        user_input = user_text
    
    # Run the graph and get assistant response
    assistant_response = run_graph(username, sid, mode, user_input)
    
    # Add response to memory
    if assistant_response:
        memory.chat_memory.add_ai_message(assistant_response)
    else:
        # Fallback response if graph fails
        fallback = "I apologize, but I encountered an error processing your request."
        db.add_message(username, sid, {"role": "assistant", "content": fallback})
        memory.chat_memory.add_ai_message(fallback)
    
    # Update session title if needed
    sessions = check_title(db.load_user_sessions(username), sid)
    db.save_user_sessions(username, sessions)
    
    return db.get_session(username, sid)
