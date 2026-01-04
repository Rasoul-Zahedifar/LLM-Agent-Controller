# backend/routers/controller.py

from fastapi import APIRouter, HTTPException, Depends, UploadFile, File
from openai import AsyncOpenAI
from typing import List
import common.config.variables as var
import uuid
import db.sessions as db
import os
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
async def get_session(session_id, username: str = Depends(get_current_active_user)):
    session = db.get_session(username, session_id)

    if session:
        return session
    else:
        raise HTTPException(status_code=404, detail="Session not found")
    
class MessageBase(BaseModel):
    id: str
    message: str
    page_data: dict = {}  # Optional page context with default empty dict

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
    
    # Always use answering_mode from database (not from request)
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
    page_data = data.page_data  # Extract page_data from request
    db.add_message(username, data.id, {"role": "user", "content": data.message})  # Store original message
    
    memory_mode = "teaching" if mode == "TEACHING" else "result-only"
    # Sync llm_type and llm_temperature from UserPreference to ChatMessage
    memory = db.get_memmory(username, data.id, memory_mode, llm_type=llm_type, llm_temperature=llm_temperature)
    session = handle_user_test(username, data.id, mode, user_text, memory,
                              llm_model=llm_type, 
                              llm_temperature=llm_temperature, 
                              llm_provider=provider,
                              page_data=page_data)  # Pass page_data to handler
    return session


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
    }

@router.post("/sessions")
async def add_session(
    username: str = Depends(get_current_active_user),
    db_session: Session = Depends(get_db)
):
    sessions = db.add_session(username)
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
# backend/routers/controller.py

from fastapi import APIRouter, HTTPException, Depends, UploadFile, File
from openai import AsyncOpenAI
from typing import List
from common.utils.make_llm import get_llm_from_context
import common.config.variables as var
import uuid
import db.sessions as db
import os
from pydantic import BaseModel
from sqlalchemy.orm import Session
from common.utils.auth import get_current_user
from common.utils.database import get_db
import models.schemas as schemas
import models.models as models
from backend.tools._TeacherTool import get_course_material
from common.utils.controller import (
    getSessionsTitle,
    handle_user_test,
    format_uploadedFiles)
import base64
import common.config.config as cfg

router = APIRouter()

openAIClient = AsyncOpenAI(api_key=cfg.api_key)

@router.get("/sidebar")
async def sidebar_data(
    username: str = Depends(get_current_user),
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
async def get_session(session_id, username: str = Depends(get_current_user)):
    session = db.get_session(username, session_id)

    if session:
        return session
    else:
        raise HTTPException(status_code=404, detail="Session not found")
    
class MessageBase(BaseModel):
    id: str
    message: str
    page_data: dict = {}  # Optional page context with default empty dict

@router.put("/sessions/messages")
async def handle_user_message(
    data: MessageBase, 
    username: str = Depends(get_current_user),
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
    
    # Always use answering_mode from database (not from request)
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
    page_data = data.page_data  # Extract page_data from request
    db.add_message(username, data.id, {"role": "user", "content": data.message})  # Store original message
    
    memory_mode = "teaching" if mode == "TEACHING" else "result-only"
    # Sync llm_type and llm_temperature from UserPreference to ChatMessage
    memory = db.get_memmory(username, data.id, memory_mode, llm_type=llm_type, llm_temperature=llm_temperature)
    session = handle_user_test(username, data.id, mode, user_text, memory,
                              llm_model=llm_type, 
                              llm_temperature=llm_temperature, 
                              llm_provider=provider,
                              page_data=page_data)  # Pass page_data to handler
    return session


@router.get("/preferences")
async def get_preferences(
    username: str = Depends(get_current_user),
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
    username: str = Depends(get_current_user),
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
    username: str = Depends(get_current_user),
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
    }

@router.post("/sessions")
async def add_session(
    username: str = Depends(get_current_user),
    db_session: Session = Depends(get_db)
):
    sessions = db.add_session(username)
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
    }

@router.get("/sessions/{session_id}/uploaded_files")
async def get_uploadedFiles(session_id, username: str = Depends(get_current_user)):
    return {
        "files": format_uploadedFiles(db.get_uploaded_files(username, session_id))
    }

@router.post("/sessions/{session_id}/upload_file")
async def upload_files(
    session_id: str,
    files: List[UploadFile] = File(...),
    username: str = Depends(get_current_user)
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
async def delete_file(session_id, data: FileBase, username: str = Depends(get_current_user)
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
    username: str = Depends(get_current_user)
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

@router.get("/sessions/{session_id}/graph/{node_id}")
async def process_paint_image(
    session_id: str,
    node_id:  str,
    username: str = Depends(get_current_user),
):
    graph = db.get_learning_graph(username, session_id)
    if not graph:
        raise HTTPException(
            status_code=404,
            detail=f"No learning graph found"
        )
    
    node = next(
            (n for n in graph.get("nodes", []) if n.get("id") == node_id),
            None,
        )

    if not node:
        raise HTTPException(
            status_code=404,
            detail=f"Node '{node_id}' not found in learning graph",
        )
    
    cached_material = db.load_node_material(
        username=username,
        session_id=session_id,
        node_title=node["title"],
    )

    if cached_material:
        content = "### " + node["title"] + "\n\n" + cached_material
    else:
        try:
            llm_instance = get_llm_from_context()
            material = get_course_material(llm_instance, node)
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Failed to generate course material: {str(e)}",
            )
        db.save_node_material(username=username,
                              session_id=session_id,
                              node_title=node["title"],
                              material=material["text"])
        content = "### " + node["title"] + "\n\n" + material["text"]
        
    session = db.add_message(
        username,
        session_id,
        {
            "role": "assistant",
            "content": content,
        },
    )

    return session
