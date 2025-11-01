from fastapi import APIRouter, HTTPException
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from fastapi.responses import StreamingResponse
from models.schemas import ChatQuery
from backend.parser._SubtitleParser import parse_vtt
<<<<<<< HEAD
from common.prompts.prompt import CHATBOT_SYSTEM_PROMPT, CHATBOT_INSTRUCT_CONCISE, FULL_SYSTEM_PROMPT
from langchain_openai import ChatOpenAI
import os
=======
from common.prompts.prompt import chatbot_system_prompt, chatbot_instruct_concise
from common.config.variables import get_llm
>>>>>>> ade25a5a4280c9fe13065b27d75434c71708cf89

router = APIRouter()

llm = get_llm()

def get_page_description(pathname: str) -> str:
    common_suffix = "\nUse this context to guide the user on navigation, features, or issues. Always be helpful and reference Linear Control Systems where relevant."
    
    if pathname == "/":
        return """This is the Home page (components/layout/Home.jsx). It displays three interactive cards:
- Flash Cart: Navigates to a page where you can choose from available topics, then access a section with educational flashcards for the selected topic.
- LLM-Agent-Controller: Takes you to a page where you can submit linear control system problems, and the program will provide step-by-step solutions, final answers, or generate plots, and more.
- Education: Leads to a menu where you can select a control systems topic. Choosing a topic provides access to notes, educational videos, a question bank, quizzes, and other resources to aid in the learning process.
Each card animates its text every 3 seconds and can be selected on click to navigate.""" + common_suffix
    elif pathname == "/education":
        return """This is the Education page (components/education/EducationCourses.jsx or CourseMenu.jsx). [""" + common_suffix
    elif pathname == "/education/course":
        return """This is the Course Material page (components/education/CourseMaterial.jsx). []""" + common_suffix
    elif pathname == "/education/video":
        return """This is the Video page (components/education/Video.jsx). []""" + common_suffix
    elif pathname == "/education/notes":
        return """This is the Notes page (components/education/Notes.jsx). []""" + common_suffix
    elif pathname == "/education/questionbank":
        return """This is the Question Bank page (components/education/QuestionBank.jsx). []""" + common_suffix
    elif pathname == "/flashcard":
        return """This is the Flashcard Topics page (components/flashcards/FlashCardTopics.jsx). []""" + common_suffix
    elif pathname == "/flashcard/carousel":
        return """This is the Flashcard Carousel page (components/flashcards/FlashCardCarousel.jsx). []""" + common_suffix
    elif pathname == "/quiz":
        return """This is the Quiz page (components/quiz/Quiz.jsx). []""" + common_suffix
    else:
        return """Unknown page. [Add general fallback description here.]""" + common_suffix

def get_page_data(pagedata: dict) -> str:
    data = pagedata.get("data", None)
    answers = pagedata.get("answers", None)

    data_str = str(data) if data is not None else ""
    answers_str = str(answers) if answers is not None else None

    if answers_str:
        return f"""The following is the questions: {data_str}
and the following is the answer of the user which the keys are the id of the questions and the values are the index of the options: {answers_str}
"""
    elif "video" in pagedata.get("page"):
        parsed_text = parse_vtt(data.get("slug"), data.get("currentTime"))
        return f"""The following is the text of the video up to the current time: {parsed_text}
"""
    else:
        return data_str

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