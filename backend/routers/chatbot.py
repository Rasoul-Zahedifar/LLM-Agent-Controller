from fastapi import APIRouter, HTTPException
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from fastapi.responses import StreamingResponse
from models.schemas import ChatQuery
from backend.parser._SubtitleParser import parse_vtt
from common.prompts.prompt import CHATBOT_SYSTEM_PROMPT, CHATBOT_INSTRUCT_CONCISE, FULL_SYSTEM_PROMPT
from common.config.variables import get_llm
from common.config.constants import CHATBOT_PAGE_DESCRIPTIONS, CHATBOT_UNKNOWN_PAGE_DESCRIPTION, CHATBOT_COMMON_PAGE_SUFFIX

from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

router = APIRouter()

llm = get_llm()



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
async def chat(query: ChatQuery):
    try:
        page_desc = get_page_description(query.current_page)
        page_data = get_page_data(query.page_data)

        full_system_prompt = FULL_SYSTEM_PROMPT.format(CHATBOT_SYSTEM_PROMPT=CHATBOT_SYSTEM_PROMPT, query_current_page=query.current_page, page_desc=page_desc, page_data=page_data, CHATBOT_INSTRUCT_CONCISE=CHATBOT_INSTRUCT_CONCISE)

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