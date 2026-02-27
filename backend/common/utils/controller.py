# backend/common/utils/controller.py

import os
import db.sessions as db 
from backend.graph._make_graph import supervisor_graph, teacher_graph
import common.config.variables as var
from pydantic import BaseModel, Field
from common.prompts.prompt import TITLE_PROMPT_TEMPLATE
from services.openai_client import parse_llm_response
from db.education_store import get_context_for_query
from common.utils.make_llm import get_llm_from_context
from common.utils.print_history import print_message_history

# Constants
ROUTING_PHRASES = ["Go to teacher", "Go to planner", "Created teaching plan", "User step answer checked"]
MESSAGE_PRIORITY = ["controller", "orchestrator"]


class GenerateTitleOutput(BaseModel):
    title: str = Field(description="Short 3-5 word title")


def generate_title_from_messages(messages):
    """Generate a session title from conversation messages."""
    try:
        chat_text = "\n".join([
            f"{m['role']}: {m.get('content', '')}" 
            for m in messages 
            if m["role"] in ("user", "assistant")
        ])
        result = parse_llm_response(
            preprompt="",
            text_input=TITLE_PROMPT_TEMPLATE.format(chat_text=chat_text),
            text_format=GenerateTitleOutput
        )
        title = result.get("title", "").strip().title()
        return title if title else None
    except Exception:
        return None


def update_session_title(username, sid):
    """Update session title if it's still 'Untitled'."""
    sessions = db.load_user_sessions(username)
    if sessions.get(sid, {}).get("title") == "Untitled":
        messages = sessions[sid].get("message_list", [])
        title = generate_title_from_messages(messages) or f"Session {sid[:6]}"
        sessions[sid]["title"] = title
        db.save_user_sessions(username, sessions)

def safe_extract_text(msg_obj) -> str:
    """Extract text content from various message object formats."""
    content = getattr(msg_obj, "content", msg_obj)
    
    if isinstance(content, list):
        parts = []
        for item in content:
            if hasattr(item, "text"):
                parts.append(item.text)
            elif isinstance(item, str):
                parts.append(item)
            elif isinstance(item, dict) and "text" in item:
                parts.append(item["text"])
        return "\n".join(parts).strip()
    
    return str(content).strip()


def is_user_facing_message(content: str) -> bool:
    """Check if message is user-facing (not internal routing/status)."""
    if not content:
        return False
    return not any(phrase.lower() in content.lower() for phrase in ROUTING_PHRASES)


def extract_response_from_messages(messages):
    """Extract user-facing response from graph messages with priority ordering."""
    for node_name in MESSAGE_PRIORITY:
        for msg in reversed(messages):
            if getattr(msg, "name", None) == node_name:
                content = safe_extract_text(msg)
                if is_user_facing_message(content):
                    return content
    
    # Fallback to last message
    return safe_extract_text(messages[-1]) if messages else None


def run_graph(username, sid, mode, messages, llm_model=None, llm_temperature=None, llm_provider=None):
    """Run appropriate graph (supervisor/teacher) and extract user-facing response."""
    graph = supervisor_graph if mode == "RESULT-ONLY" else teacher_graph
    
    context = {"session_id": sid, "username": username, "mode": mode}
    llm_instance = get_llm_from_context({
        "llm_model": llm_model,
        "llm_temperature": llm_temperature,
        "llm_provider": llm_provider
    })

    context.update({
        "llm_instance": llm_instance
    })
    
    try:
        recent_messages = messages[-14:] if len(messages) > 14 else messages
        
        if var.should_print_history:
            print_message_history(recent_messages, title=f"Input Messages (Session: {sid[:8]}, Mode: {mode})")
        
        result = graph.invoke(
            {"messages": recent_messages},
            config={"configurable": {"thread_id": f"thread_{sid}"}},
            context=context,
        )
        
        if not result or not result.get("messages"):
            print("[run_graph] ERROR: No messages in graph result")
            return None
        
        # Print output messages (enabled by default)
        if var.should_print_history:
            print_message_history(result["messages"], title=f"Output Messages (Session: {sid[:8]})")
        
        return extract_response_from_messages(result["messages"])
        
    except Exception as e:
        print(f"[run_graph] ERROR: {e}")
        import traceback
        traceback.print_exc()
        return None

def getSessionsTitle(sessions):
    """Get list of session titles in reverse chronological order."""
    if not sessions:
        return []
    return list(reversed([
        {"id": sid, "title": data.get("title", "Untitled")} 
        for sid, data in sessions.items()
    ]))


def format_uploadedFiles(files):
    """Format uploaded file metadata for API response."""
    return [
        {
            "name": f.get("filename", ""),
            "url": os.path.join(var.backend_url, f.get("local_path", "")),
            "id": f.get("file_id", "")
        }
        for f in files
    ]


def format_journey_context(journey_context):
    """Format Delta Journey context into a concise summary for the LLM.
    
    This function extracts relevant information from the journey context
    (current lesson, section, content) and formats it as contextual information
    to help the LLM provide more relevant and specific answers.
    """
    if not journey_context:
        return ""
    
    try:
        lesson = journey_context.get("lesson", {})
        section = journey_context.get("section", "")
        content = journey_context.get("content", {})
        
        # Build context summary
        context_parts = []
        
        # Add lesson information
        if lesson:
            lesson_title = lesson.get("title", "")
            lesson_topic = lesson.get("topic", "")
            if lesson_title or lesson_topic:
                context_parts.append("[DELTA JOURNEY CONTEXT]")
                context_parts.append(f"Current Lesson: {lesson_title} ({lesson_topic})")
        
        # Add section information
        section_names = {
            "video": "watching the video lecture",
            "notes": "reading the course notes",
            "quiz": "taking the quiz",
            "qb": "working on question bank problems",
            "suggested": "viewing suggested supplementary videos"
        }
        section_desc = section_names.get(section, section)
        if section_desc:
            context_parts.append(f"Current Section: User is {section_desc}")
        
        # Add content-specific context
        if content:
            content_type = content.get("type", "")
            summary = content.get("summary", {})
            
            if content_type == "notes" and summary:
                # Add overview of notes sections
                sections = summary.get("sections", [])
                if sections:
                    context_parts.append(f"Available note sections: {', '.join(sections)}")
                    
                # Add a brief overview (limited to avoid token bloat)
                overview = summary.get("overview", "")
                if overview:
                    # Limit overview length
                    overview_snippet = overview[:800] + "..." if len(overview) > 800 else overview
                    context_parts.append(f"Notes overview:\n{overview_snippet}")
            
            elif content_type == "questionbank" and summary:
                count = summary.get("count", 0)
                topics = summary.get("topics", [])
                context_parts.append(f"Question Bank: {count} problems available")
                if topics:
                    context_parts.append(f"Topics: {', '.join(topics)}")
            
            elif content_type == "quiz" and summary:
                count = summary.get("count", 0)
                context_parts.append(f"Quiz: {count} problems")
                
            elif content_type == "video":
                context_parts.append("User is watching the video lecture")
        
        context_parts.append("[END DELTA JOURNEY CONTEXT]\n")
        
        return "\n".join(context_parts)
        
    except Exception as e:
        print(f"[format_journey_context] ERROR: {e}")
        return ""


def build_user_input_with_history(user_text, memory, username, sid):
    """Build user input with conversation history context.
    Returns LangChain message objects for use with the graph."""
    import base64
    
    files = db.get_uploaded_files(username, sid)
    sessions = db.load_user_sessions(username)
    files_updated = False
    
    if files:
        for idx, file_info in enumerate(files):
            # Skip if file was already sent to LLM
            if file_info.get("sent_to_llm"):
                continue
                
            mime_type = file_info.get("mime_type")
            
            # Infer MIME type from file extension if not stored (backward compatibility)
            if not mime_type:
                local_path = file_info.get("local_path", "")
                if local_path.lower().endswith((".jpg", ".jpeg")):
                    mime_type = "image/jpeg"
                elif local_path.lower().endswith(".png"):
                    mime_type = "image/png"
                elif local_path.lower().endswith(".pdf"):
                    mime_type = "application/pdf"
            
            # Handle PDFs using OpenAI file_id
            if mime_type == "application/pdf" and file_info.get("openai_id"):
                memory.chat_memory.add_user_message([{"type": "file", "file_id": file_info["openai_id"]}])
                # Mark as sent
                sessions[sid]["uploaded_files"][idx]["sent_to_llm"] = True
                files_updated = True
            
            # Handle images using base64 encoding
            elif mime_type and mime_type.startswith("image/"):
                local_path = file_info.get("local_path")
                if local_path and os.path.exists(local_path):
                    try:
                        with open(local_path, "rb") as img_file:
                            img_data = base64.b64encode(img_file.read()).decode("utf-8")
                            memory.chat_memory.add_user_message([{
                                "type": "image_url",
                                "image_url": {
                                    "url": f"data:{mime_type};base64,{img_data}"
                                }
                            }])
                        # Mark as sent
                        sessions[sid]["uploaded_files"][idx]["sent_to_llm"] = True
                        files_updated = True
                    except Exception as e:
                        print(f"Error loading image file {local_path}: {e}")
    
    # Save updated file status if any files were marked as sent
    if files_updated:
        db.save_user_sessions(username, sessions)
    
    # Pass user_text as a string, not a dict
    memory.chat_memory.add_user_message(user_text)
    return memory.chat_memory.get_messages()


def get_last_assistant_message(username, sid):
    """Get the last assistant message from session history."""
    sessions = db.load_user_sessions(username)
    messages = sessions.get(sid, {}).get("message_list", [])
    
    for msg in reversed(messages):
        if msg.get("role") == "assistant":
            return msg.get("content")
    return None


def handle_user_test(username, sid, mode, user_text, memory, llm_model=None, llm_temperature=None, llm_provider=None):
    """Handle user message: run graph, save response, update session, return session.
    
    Args:
        username: User identifier
        sid: Session ID
        mode: Mode (RESULT-ONLY or TEACHING)
        user_text: User's input text
        memory: Conversation memory
        llm_model: LLM model to use
        llm_temperature: Temperature setting
        llm_provider: Provider (openai, anthropic, etc.)
    """
    print("[handle_user_test] User query:", user_text)

    # In TEACHING mode, enrich the search and prompt with the active learning step
    active_node_context = ""
    search_query = user_text

    if mode == "TEACHING":
        active_node_id = db.get_active_node(username, sid)
        if active_node_id:
            learning_graph = db.get_learning_graph(username, sid)
            if learning_graph:
                node = next(
                    (n for n in learning_graph.get("nodes", []) if n["id"] == active_node_id),
                    None,
                )
                if node:
                    # Widen semantic search to match node topic
                    search_query = f"{node['title']} {node.get('description', '')} {user_text}"
                    active_node_context = (
                        "[ACTIVE LEARNING STEP]\n"
                        f"The student is currently studying: {node['title']}\n"
                        f"Description: {node.get('description', '')}\n"
                        "Focus your teaching response on this specific topic and guide the student "
                        "through it step by step, using the education content below.\n"
                        "[END ACTIVE LEARNING STEP]\n"
                    )

    # Semantic search over education content (notes + question banks) as feed
    edu_context = ""
    try:
        edu_context = get_context_for_query(search_query)
        print("[handle_user_test] Value from database (edu_context):")
        print("-" * 60)
        print(edu_context if edu_context else "(empty)")
        print("-" * 60)
    except Exception as e:
        print(f"[handle_user_test] Education search error: {e}")

    # Build the enhanced user text that is passed into the graph
    parts = []
    if active_node_context:
        parts.append(active_node_context)
    if edu_context:
        parts.append(edu_context)
    if parts:
        enhanced_user_text = "\n\n".join(parts) + "\n\nUser Question: " + user_text
    else:
        enhanced_user_text = user_text
    
    messages = build_user_input_with_history(enhanced_user_text, memory, username, sid)
    response = run_graph(username, sid, mode, messages, llm_model, llm_temperature, llm_provider)

    if response:
        db.add_message(username, sid, {"role": "assistant", "content": response})
        memory.chat_memory.add_ai_message(response)
    else: 
        # Handle missing response based on mode
        if mode == "RESULT-ONLY":
            error_msg = "I apologize, but I encountered an error processing your request."
            db.add_message(username, sid, {"role": "assistant", "content": error_msg})
            memory.chat_memory.add_ai_message(error_msg)
        else:
            # TEACHING mode: nodes save their own messages, sync memory from DB
            last_msg = get_last_assistant_message(username, sid)
            if last_msg:
                memory.chat_memory.add_ai_message(last_msg)
    
    update_session_title(username, sid)
    return db.get_session(username, sid)
