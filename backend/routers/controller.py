from typing import Literal
from fastapi import APIRouter, HTTPException, Depends
import db.sessions as db
from pydantic import BaseModel
from common.utils.auth import get_current_user
from common.utils.controller import (
    getSessionsTitle,
    handle_user_with_plan,
    handle_user_without_plan)

router = APIRouter()

@router.get("/sidebar")
async def sidebar_data(username: str = Depends(get_current_user)):
    sessions = db.load_user_sessions(username)
    titles = getSessionsTitle(sessions)
    return {
        "models": {
            "list": [
                { "title": "GPT-4o", "value": "gpt-4o" },
                { "title": "GPT-3.5-turbo", "value": "gpt-3.5-turbo" },
                { "title": "DeepSeek Chat", "value": "deepseek-chat" },
                { "title": "Claude 3.5 Sonnet", "value": "claude-3.5-sonnet-20240620" }
            ],
            "active_model": "gpt-4o"
        },
        "session_titles": titles,
        "temperature": 0,
    }
    
@router.get("/sessions/{session_id}")
async def get_session(session_id, username: str = Depends(get_current_user)):
    session = db.get_session(username, session_id)

    if(session == None):
        HTTPException(status_code=404, detail="Session not found")
    else:
        return session
    
class MessageBase(BaseModel):
    id: str
    message: str
    mode: Literal["STEP", "AGENT"]

@router.put("/sessions/messages")
async def handle_user_message(data: MessageBase, username: str = Depends(get_current_user)):
    user_text = data.message
    db.add_message(username, data.id, {"role": "user", "content": user_text})
    memory = db.get_memmory(data.id, data.mode)
    memory.chat_memory.add_user_message(user_text)
    
    plan = db.get_plan(username, data.id)

    if plan is None:
        session = handle_user_without_plan(username, data.id, user_text, memory)
        return session
    else:
        session = handle_user_with_plan(username, data.id, user_text, plan, memory)
        return session
    
@router.delete("/sessions/{session_id}")
async def delete_session(session_id, username: str = Depends(get_current_user)):
    sessions = db.delete_session(username, session_id)
    titles = getSessionsTitle(sessions)
    return {
        "models": {
            "list": [
                { "title": "GPT-4o", "value": "gpt-4o" },
                { "title": "GPT-3.5-turbo", "value": "gpt-3.5-turbo" },
                { "title": "DeepSeek Chat", "value": "deepseek-chat" },
                { "title": "Claude 3.5 Sonnet", "value": "claude-3.5-sonnet-20240620" }
            ],
            "active_model": "gpt-4o"
        },
        "session_titles": titles,
        "temperature": 0,
    }

@router.post("/sessions")
async def add_session(username: str = Depends(get_current_user)):
    sessions = db.add_session(username)
    titles = getSessionsTitle(sessions)

    return {
        "models": {
            "list": [
                { "title": "GPT-4o", "value": "gpt-4o" },
                { "title": "GPT-3.5-turbo", "value": "gpt-3.5-turbo" },
                { "title": "DeepSeek Chat", "value": "deepseek-chat" },
                { "title": "Claude 3.5 Sonnet", "value": "claude-3.5-sonnet-20240620" }
            ],
            "active_model": "gpt-4o"
        },
        "session_titles": titles,
        "temperature": 0,
    }