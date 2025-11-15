# backend/routers/chatbot.py

from fastapi import APIRouter, HTTPException, Depends
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from fastapi.responses import StreamingResponse
from models.schemas import ChatQuery
from backend.parser._SubtitleParser import parse_vtt
from common.prompts.prompt import CHATBOT_SYSTEM_PROMPT, CHATBOT_INSTRUCT_CONCISE, FULL_SYSTEM_PROMPT
from common.config.constants import CHATBOT_PAGE_DESCRIPTIONS, CHATBOT_UNKNOWN_PAGE_DESCRIPTION, CHATBOT_COMMON_PAGE_SUFFIX

from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

router = APIRouter()

from common.utils.make_llm import llm

from sqlalchemy.orm import Session
import common.utils.auth as auth
from common.utils.database import get_db
import models.models as models

def get_page_description(pathname: str) -> str:
    return CHATBOT_PAGE_DESCRIPTIONS.get(pathname, CHATBOT_UNKNOWN_PAGE_DESCRIPTION) + CHATBOT_COMMON_PAGE_SUFFIX

def get_page_data(pagedata: dict) -> str:
    data = pagedata.get("data", None)
    answers = pagedata.get("answers", None)
    page_type = pagedata.get("page", "")

    if answers is not None:
        data_str = str(data) if data is not None else ""
        answers_str = str(answers) if answers is not None else ""
        return (
            f"The following is the questions: {data_str}\n"
            f"and the following is the answer of the user which the keys are the id of the questions and the values are the index of the options: {answers_str}\n"
        )
    elif "video" in page_type:
        if not isinstance(data, dict):
            return ""
        slug = data.get("slug")
        current_time = data.get("currentTime")
        parsed_text = parse_vtt(slug, current_time)
        return f"The following is the text of the video up to the current time: {parsed_text}\n"
    else:
        return str(data) if data is not None else ""

@router.post("/chat")
async def chat(query: ChatQuery, current_user: str = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    try:
        # Load user profile if available
        db_user = db.query(models.User).filter(models.User.username == current_user).first()
        if db_user:
            user_profile = {
                "grade_level": db_user.grade_level or "unknown",
                "courses": db_user.courses or [],
                "interests": db_user.interests or []
            }
            grade_level = user_profile['grade_level']
            level_str = f"{grade_level.get('label', 'Unknown')} year {grade_level.get('year', 'N/A')}" if grade_level else 'Unknown'
            profile_str = f"Adapt response to user profile: {level_str}. Completed courses: {', '.join(user_profile['courses'])}. Interests: {', '.join(user_profile['interests'])}."
        else:
            profile_str = ""

        page_desc = get_page_description(query.current_page)
        page_data = get_page_data(query.page_data)

        full_system_prompt = FULL_SYSTEM_PROMPT.format(CHATBOT_SYSTEM_PROMPT=CHATBOT_SYSTEM_PROMPT, query_current_page=query.current_page, page_desc=page_desc, page_data=page_data, CHATBOT_INSTRUCT_CONCISE=CHATBOT_INSTRUCT_CONCISE) + (f"\n\n{profile_str}" if profile_str else "")

        history_messages = []
        for msg in query.history:
            if msg['sender'] == 'user':
                history_messages.append(HumanMessage(content=msg['text']))
            elif msg['sender'] == 'bot':
                history_messages.append(AIMessage(content=msg['text']))

        prompt = ChatPromptTemplate.from_messages([
            SystemMessage(content=full_system_prompt),
            MessagesPlaceholder(variable_name="history"),
            HumanMessage(content=query.query)
        ])

        chain = prompt | llm

        async def stream_response():
            async for chunk in chain.astream({"history": history_messages}):
                yield chunk.content.encode("utf-8")

        return StreamingResponse(stream_response(), media_type="text/event-stream")
    except Exception:
        raise HTTPException(status_code=500, detail="An error occurred in chat processing")