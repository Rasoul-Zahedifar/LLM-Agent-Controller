from fastapi import APIRouter, HTTPException
from db.sessions import load_user_data

router = APIRouter()

mock_SidebarData = {
    "models": [
        { "title": "GPT-4o", "value": "gpt-4o" },
        { "title": "GPT-3.5-turbo", "value": "gpt-3.5-turbo" },
        { "title": "DeepSeek Chat", "value": "deepseek-chat" },
        { "title": "Claude 3.5 Sonnet", "value": "claude-3.5-sonnet-20240620" }
    ],
    "sessionsTitle": load_user_data('t')[1],
    "temperature": 0.2,
}

@router.get("/sidebar")
async def sidebar_data():
    return mock_SidebarData
    
