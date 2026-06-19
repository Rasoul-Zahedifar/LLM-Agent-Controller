# backend/routers/controller.py

from fastapi import APIRouter, HTTPException, Depends, UploadFile, File
from fastapi.responses import StreamingResponse
from openai import AsyncOpenAI
from typing import List
import common.config.variables as var
import uuid
import db.sessions as db
import os
import asyncio
import functools
import json
from pydantic import BaseModel
from sqlalchemy.orm import Session
from common.utils.auth import get_current_active_user
from common.utils.database import get_db
import models.schemas as schemas
import models.models as models
from common.utils.controller import (
    getSessionsTitle,
    handle_user_test,
    format_uploadedFiles)
import base64
import common.config.config as cfg
from db.education_store import get_context_for_query, search as edu_search
from common.utils.make_llm import get_llm_from_context
from common.prompts.teacher import NODE_INTRO

router = APIRouter()

openAIClient = AsyncOpenAI(api_key=cfg.api_key)

@router.get("/sidebar")
async def sidebar_data(
    username: str = Depends(get_current_active_user),
    db_session: Session = Depends(get_db)
):
    sessions = db.load_user_sessions(username)
    titles = getSessionsTitle(sessions)
    
    # Get user preferences
    db_user = db_session.query(models.User).filter(models.User.username == username).first()
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Get or create user preferences
    preferences = db_session.query(models.UserPreference).filter(
        models.UserPreference.username == username
    ).first()
    
    if not preferences:
        # Create default preferences
        preferences = models.UserPreference(
            username=username,
            llm_type="gpt-4o",
            llm_temperature=0.0,
            answering_mode="result-only"
        )
        db_session.add(preferences)
        db_session.commit()
        db_session.refresh(preferences)
    
    return {
        "models": {
            "list": [
                { "title": "GPT-5", "value": "gpt-5" },
                { "title": "GPT-4o", "value": "gpt-4o" },
                { "title": "DeepSeek Chat", "value": "deepseek-chat" },
                { "title": "Claude 3.5 Sonnet", "value": "claude-3.5-sonnet-20240620" }
            ],
            "active_model": preferences.llm_type or "gpt-4o"
        },
        "session_titles": titles,
        "temperature": preferences.llm_temperature if preferences.llm_temperature is not None else 0.0,
        "answering_mode": preferences.answering_mode or "result-only",
    }
    
@router.get("/sessions/{session_id}")
async def get_session(
    session_id,
    username: str = Depends(get_current_active_user),
    db_session: Session = Depends(get_db),
):
    session = db.get_session(username, session_id)

    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    if "answering_mode" not in session or session["answering_mode"] is None:
        preferences = db_session.query(models.UserPreference).filter(
            models.UserPreference.username == username
        ).first()
        fallback = (preferences.answering_mode or "result-only") if preferences else "result-only"
        session = {**session, "answering_mode": fallback}
    return session
    
class MessageBase(BaseModel):
    id: str
    message: str
    page_data: dict = {}  # Optional page context with default empty dict
    answering_mode: str | None = None  # Used only for the first message in a session to set the session's mode

@router.put("/sessions/messages")
async def handle_user_message(
    data: MessageBase, 
    username: str = Depends(get_current_active_user),
    db_session: Session = Depends(get_db)
):
    preferences = db_session.query(models.UserPreference).filter(
        models.UserPreference.username == username
    ).first()
    
    if not preferences:
        # Create default preferences
        preferences = models.UserPreference(
            username=username,
            llm_type="gpt-4o",
            llm_temperature=0.0,
            answering_mode="result-only"
        )
        db_session.add(preferences)
        db_session.commit()
        db_session.refresh(preferences)
    
    # Use this session's answering_mode (fixed per session after first message)
    session = db.get_session(username, data.id)
    message_list = session.get("message_list") or [] if session else []
    if not message_list and data.answering_mode:
        # First message: set session mode from request
        sessions = db.load_user_sessions(username)
        if session and data.id in sessions:
            sessions[data.id]["answering_mode"] = data.answering_mode
            db.save_user_sessions(username, sessions)
            session = sessions[data.id]
    if session and session.get("answering_mode"):
        answering_mode = session["answering_mode"]
    else:
        answering_mode = preferences.answering_mode or "result-only"
    mode = "TEACHING" if answering_mode == "teaching" else "RESULT-ONLY"
    
    # Map LLM type to provider (user-specific settings passed via context)
    llm_type = preferences.llm_type or "gpt-4o"
    llm_temperature = preferences.llm_temperature if preferences.llm_temperature is not None else 0.0
    
    # Determine provider based on model name
    provider = "openai"
    if "deepseek" in llm_type.lower():
        provider = "deepseek"
    elif "claude" in llm_type.lower():
        provider = "anthropic"
    
    user_text = data.message

    # Bind any staged (pending) files to this specific user message so the UI can
    # display them as attachments on the message itself (not the whole session).
    pending_files = db.get_uploaded_files(username, data.id)
    user_message = {"role": "user", "content": data.message}
    if pending_files:
        user_message["attachments"] = [
            {"name": f.get("filename"), "id": f.get("file_id")}
            for f in pending_files
        ]
    db.add_message(username, data.id, user_message)  # Store original message

    # A file-only message has no typed text; give the LLM a sensible instruction
    # while keeping the stored/displayed message empty (the attachment chip speaks for itself).
    llm_user_text = user_text.strip() or ("Please review the attached file(s)." if pending_files else user_text)

    memory_mode = "teaching" if mode == "TEACHING" else "result-only"
    memory = db.get_memmory(username, data.id, memory_mode, llm_type=llm_type, llm_temperature=llm_temperature)

    async def event_stream():
        # handle_user_test runs the multi-agent graph synchronously and can take a
        # while; running it in a worker thread lets us send keep-alive bytes on the
        # open connection so it isn't dropped for being idle, and stops it from
        # blocking the event loop for every other request in the meantime.
        task = asyncio.get_event_loop().run_in_executor(
            None,
            functools.partial(
                handle_user_test, username, data.id, mode, llm_user_text, memory,
                llm_model=llm_type,
                llm_temperature=llm_temperature,
                llm_provider=provider,
            ),
        )
        try:
            while True:
                try:
                    result_session = await asyncio.wait_for(asyncio.shield(task), timeout=15)
                    break
                except asyncio.TimeoutError:
                    yield b": keep-alive\n\n"
            yield f"data: {json.dumps(result_session, default=str)}\n\n".encode()
        except Exception as e:
            print(f"[handle_user_message] ERROR: {e}")
            yield f"data: {json.dumps({'error': str(e)})}\n\n".encode()

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@router.get("/sessions/{session_id}/graph/{node_id}")
async def select_graph_node(
    session_id: str,
    node_id: str,
    username: str = Depends(get_current_active_user),
    db_session: Session = Depends(get_db),
):
    """Called when user clicks a node in the learning graph.
    Sets the active learning step and generates a teaching introduction."""
    session = db.get_session(username, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    learning_graph = session.get("learning_graph")
    if not learning_graph:
        raise HTTPException(status_code=404, detail="No learning graph found for this session")

    node = next((n for n in learning_graph.get("nodes", []) if n["id"] == node_id), None)
    if not node:
        raise HTTPException(status_code=404, detail="Node not found in learning graph")

    # Persist the active step so subsequent messages know which node the student is on
    db.set_active_node(username, session_id, node_id)

    # Resolve user's LLM preferences
    preferences = db_session.query(models.UserPreference).filter(
        models.UserPreference.username == username
    ).first()
    llm_type = (preferences.llm_type if preferences else None) or "gpt-4o"
    llm_temperature = (preferences.llm_temperature if preferences and preferences.llm_temperature is not None else 0.0)
    provider = "openai"
    if "deepseek" in llm_type.lower():
        provider = "deepseek"
    elif "claude" in llm_type.lower():
        provider = "anthropic"

    # Retrieve relevant course notes / question-bank entries for this node.
    # Call search() directly so we can also inspect the matched lesson_id.
    edu_context = ""
    matched_lesson_id = ""
    try:
        hits = edu_search(f"{node['title']} {node.get('description', '')}", n_results=1)
        if hits:
            matched_lesson_id = hits[0].get("lesson_id", "")
        edu_context = get_context_for_query(f"{node['title']} {node.get('description', '')}")
    except Exception as e:
        print(f"[select_graph_node] Education context error: {e}")

    # Build the intro prompt (not stored as a user turn – only the AI reply is saved)
    intro_prompt = NODE_INTRO.format(
        title=node["title"],
        description=node.get("description", ""),
        edu_context=f"{edu_context}\n\n" if edu_context else "",
    )

    try:
        llm_instance = get_llm_from_context({
            "llm_model": llm_type,
            "llm_temperature": llm_temperature,
            "llm_provider": provider,
        })
        raw = llm_instance.invoke(intro_prompt)
        intro_content = raw.content if hasattr(raw, "content") else str(raw)
    except Exception as e:
        print(f"[select_graph_node] LLM error: {e}")
        intro_content = (
            f"Let's dive into **{node['title']}**!\n\n"
            f"{node.get('description', '')}\n\n"
            "Feel free to ask any questions about this topic."
        )

    # Append lesson resource links when a matching static lesson exists.
    # lesson_ids from the JSON content files are plain slugs (e.g. "bode-plot");
    # content-table entries have IDs like "content_42" – skip those.
    # NOTE: MarkdownRenderer renders each line in a separate <Markdown> instance,
    # so keep links on a single line to ensure correct rendering.
    if matched_lesson_id and not matched_lesson_id.startswith("content_"):
        slug = matched_lesson_id
        resources = (
            f"\n\n---\n"
            f"**📚 Lesson Resources:** "
            f"[📖 Notes](/education/course/{slug}/notes) · "
            f"[❓ Question Bank](/education/course/{slug}/question-bank) · "
            f"[🎬 Video](/education/course/{slug}/video) · "
            f"[📝 Quiz](/education/course/{slug}/quiz)"
        )
        intro_content = intro_content.rstrip() + resources

    # Persist the assistant intro to the session message list and memory
    db.add_message(username, session_id, {"role": "assistant", "content": intro_content})
    memory = db.get_memmory(username, session_id, "teaching", llm_type=llm_type, llm_temperature=llm_temperature)
    memory.chat_memory.add_ai_message(intro_content)

    return db.get_session(username, session_id)


@router.get("/preferences")
async def get_preferences(
    username: str = Depends(get_current_active_user),
    db_session: Session = Depends(get_db)
):
    """Get user preferences"""
    preferences = db_session.query(models.UserPreference).filter(
        models.UserPreference.username == username
    ).first()
    
    if not preferences:
        # Create default preferences
        preferences = models.UserPreference(
            username=username,
            llm_type="gpt-4o",
            llm_temperature=0.0,
            answering_mode="result-only"
        )
        db_session.add(preferences)
        db_session.commit()
        db_session.refresh(preferences)
    
    return {
        "llm_type": preferences.llm_type or "gpt-4o",
        "llm_temperature": preferences.llm_temperature if preferences.llm_temperature is not None else 0.0,
        "answering_mode": preferences.answering_mode or "result-only",
    }

@router.put("/preferences")
async def update_preferences(
    preference_update: schemas.UserPreferenceUpdate,
    username: str = Depends(get_current_active_user),
    db_session: Session = Depends(get_db)
):
    """Update user preferences"""
    preferences = db_session.query(models.UserPreference).filter(
        models.UserPreference.username == username
    ).first()
    
    if not preferences:
        # Create new preferences
        preferences = models.UserPreference(username=username)
        db_session.add(preferences)
    
    # Update only provided fields
    if preference_update.llm_type is not None:
        preferences.llm_type = preference_update.llm_type
    if preference_update.llm_temperature is not None:
        preferences.llm_temperature = preference_update.llm_temperature
    if preference_update.answering_mode is not None:
        preferences.answering_mode = preference_update.answering_mode
    
    db_session.commit()
    db_session.refresh(preferences)
    
    return {
        "llm_type": preferences.llm_type or "gpt-4o",
        "llm_temperature": preferences.llm_temperature if preferences.llm_temperature is not None else 0.0,
        "answering_mode": preferences.answering_mode or "result-only",
    }

@router.delete("/sessions/{session_id}")
async def delete_session(
    session_id, 
    username: str = Depends(get_current_active_user),
    db_session: Session = Depends(get_db)
):
    sessions = db.delete_session(username, session_id)
    titles = getSessionsTitle(sessions)
    
    # Get user preferences for response
    preferences = db_session.query(models.UserPreference).filter(
        models.UserPreference.username == username
    ).first()
    
    active_model = preferences.llm_type if preferences else "gpt-4o"
    temperature = preferences.llm_temperature if preferences and preferences.llm_temperature is not None else 0.0
    
    return {
        "models": {
            "list": [
                { "title": "GPT-5", "value": "gpt-5" },
                { "title": "GPT-4o", "value": "gpt-4o" },
                { "title": "DeepSeek Chat", "value": "deepseek-chat" },
                { "title": "Claude 3.5 Sonnet", "value": "claude-3.5-sonnet-20240620" }
            ],
            "active_model": active_model
        },
        "session_titles": titles,
        "temperature": temperature,
        "answering_mode": (preferences.answering_mode or "result-only") if preferences else "result-only",
    }

@router.post("/sessions")
async def add_session(
    username: str = Depends(get_current_active_user),
    db_session: Session = Depends(get_db)
):
    preferences = db_session.query(models.UserPreference).filter(
        models.UserPreference.username == username
    ).first()
    answering_mode = (preferences.answering_mode or "result-only") if preferences else "result-only"
    sessions = db.add_session(username, answering_mode=answering_mode)
    titles = getSessionsTitle(sessions)

    active_model = preferences.llm_type if preferences else "gpt-4o"
    temperature = preferences.llm_temperature if preferences and preferences.llm_temperature is not None else 0.0

    return {
        "models": {
            "list": [
                { "title": "GPT-5", "value": "gpt-5" },
                { "title": "GPT-4o", "value": "gpt-4o" },
                { "title": "DeepSeek Chat", "value": "deepseek-chat" },
                { "title": "Claude 3.5 Sonnet", "value": "claude-3.5-sonnet-20240620" }
            ],
            "active_model": active_model
        },
        "session_titles": titles,
        "temperature": temperature,
        "answering_mode": answering_mode,
    }

@router.get("/sessions/{session_id}/uploaded_files")
async def get_uploadedFiles(session_id, username: str = Depends(get_current_active_user)):
    return {
        "files": format_uploadedFiles(db.get_uploaded_files(username, session_id))
    }

@router.post("/sessions/{session_id}/upload_file")
async def upload_files(
    session_id: str,
    files: List[UploadFile] = File(...),
    username: str = Depends(get_current_active_user)
):
    # Allowed file extensions
    allowed_extensions = {".pdf", ".jpg", ".jpeg", ".png"}
    
    for file in files:
        # Get file extension
        file_ext = os.path.splitext(file.filename.lower())[1]
        
        if file_ext not in allowed_extensions:
            raise HTTPException(
                400, 
                "File type not allowed. Allowed types: PDF, JPG, JPEG, and PNG"
            )

        file_id = str(uuid.uuid4())
        # Preserve original file extension
        local_path = os.path.join(var.USER_FILES_PATH, session_id, f"{file_id}{file_ext}")

        os.makedirs(os.path.dirname(local_path), exist_ok=True)
        content = await file.read()
        with open(local_path, "wb") as out:
            out.write(content)

        # Determine MIME type
        mime_type = file.content_type
        if not mime_type:
            if file_ext in [".jpg", ".jpeg"]:
                mime_type = "image/jpeg"
            elif file_ext == ".png":
                mime_type = "image/png"
            elif file_ext == ".pdf":
                mime_type = "application/pdf"

        # Only upload PDFs to OpenAI Files API
        openai_id = None
        if file_ext == ".pdf":
            try:
                openai_file = await openAIClient.files.create(
                    file=open(local_path, "rb"),
                    purpose="user_data"
                )
                openai_id = openai_file.id
            except Exception as e:
                raise HTTPException(500, f"OpenAI upload failed: {str(e)}")

        db.add_uploaded_file(
            username=username,
            sid=session_id,
            file_id=file_id,
            filename=file.filename,
            local_path=local_path,
            openai_id=openai_id,
            mime_type=mime_type
        )

    return {
        "message": "Files uploaded successfully.",
        "files": format_uploadedFiles(db.get_uploaded_files(username, session_id))
    }

class FileBase(BaseModel):
    file_id: str

@router.post("/sessions/{session_id}/delete_file")
async def delete_file(session_id, data: FileBase, username: str = Depends(get_current_active_user)
):
    file_record = db.get_uploaded_files(username, session_id)

    file_record = next((f for f in file_record if f["file_id"] == data.file_id), None)
    if(file_record is None):
        return HTTPException(404, "File not found.")
    
    try:
        if os.path.exists(file_record["local_path"]):
            os.remove(file_record["local_path"])
    except Exception as e:
        raise HTTPException(500, f"Failed to delete local file: {str(e)}")

    # Only delete from OpenAI if openai_id exists (images don't have openai_id)
    if file_record.get("openai_id"):
        try:
            await openAIClient.files.delete(file_record["openai_id"])
        except Exception as e:
            print("Warning: Failed to delete OpenAI file:", e)

    db.delete_uploaded_file(
        username=username,
        sid=session_id,
        file_id=file_record["file_id"]
    )

    return {
        "message": "File deleted successfully.",
        "files": format_uploadedFiles(db.get_uploaded_files(username, session_id))
    }

@router.post("/sessions/{session_id}/process_paint_image")
async def process_paint_image(
    session_id: str,
    image: UploadFile = File(...),
    username: str = Depends(get_current_active_user)
):
    """Process an image using OCR/vision to extract text."""
    try:
        # Read image data
        image_data = await image.read()
        
        # Convert to base64 for OpenAI API
        image_base64 = base64.b64encode(image_data).decode('utf-8')
        
        # Determine image format
        content_type = image.content_type or "image/png"
        if content_type == "image/jpeg" or content_type == "image/jpg":
            image_format = "jpeg"
        elif content_type == "image/png":
            image_format = "png"
        else:
            image_format = "png"  # default
        
        # Use OpenAI vision API to extract text
        try:
            response = await openAIClient.chat.completions.create(
                model="gpt-4o",
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {
                                "type": "text",
                                "text": "Extract all text from this image. If there are any questions, mathematical equations, or problems written, transcribe them exactly as they appear. Return only the text content, no explanations."
                            },
                            {
                                "type": "image_url",
                                "image_url": {
                                    "url": f"data:image/{image_format};base64,{image_base64}"
                                }
                            }
                        ]
                    }
                ],
                max_tokens=1000
            )
            
            extracted_text = response.choices[0].message.content.strip()
            
            if not extracted_text or extracted_text.lower() in ["no text found", "no text", ""]:
                return {
                    "text": "I couldn't find any text in your drawing. Please make sure your writing is clear and try again."
                }
            
            return {
                "text": extracted_text
            }
            
        except Exception as e:
            print(f"OpenAI vision API error: {e}")
            raise HTTPException(
                status_code=500,
                detail=f"Failed to process image: {str(e)}"
            )
            
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error processing image: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Error processing image: {str(e)}"
        )
