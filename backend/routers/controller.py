from typing import Literal
from fastapi import APIRouter, HTTPException
import db.sessions as db
from models.schemas import UserBase
from common.utils.controller import (
    getSessionsTitle,
    handle_user_with_plan,
    handle_user_without_plan)

router = APIRouter()

@router.post("/sidebar")
async def sidebar_data(data: UserBase):
    sessions = db.load_user_data(data.username)[0]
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


class SessionBase(UserBase):
    id: str
    
@router.post("/sessions/messages")
async def get_session(data: SessionBase):
    session = db.get_session(data.username, data.id)

    if(session == None):
        HTTPException(status_code=404, detail="Session not found")
    else:
        return session
    
class MessageBase(SessionBase):
    message: str
    mode: Literal["STEP", "AGENT"]

@router.put("/sessions/messages")
async def handle_user_message(data: MessageBase):
    user_text = data.message
    db.add_message(data.username, data.id, {"role": "user", "content": user_text})
    memory = db.get_memmory(data.username, data.id, data.mode)
    memory.chat_memory.add_user_message(user_text)
    
    plan = db.get_plan(data.username, data.id)

    if plan is None:
        session = handle_user_without_plan(data.username, data.id, user_text, memory)
        return session
    else:
        session = handle_user_with_plan(data.username, data.id, user_text, plan, memory)
        return session
    
@router.delete("/sessions")
async def delete_session(data: SessionBase):
    sessions = db.delete_session(data.username, data.id)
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
async def add_session(data: UserBase):
    sessions = db.add_session(data.username)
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