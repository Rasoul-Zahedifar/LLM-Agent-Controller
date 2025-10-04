# backend/main.py

from fastapi import FastAPI, Response, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr
from langchain_openai import ChatOpenAI
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
import os
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

# Load environment variables from .env file
load_dotenv()

app = FastAPI()

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # Allow frontend origin
    allow_credentials=True,
    allow_methods=["*"],  # Allow all methods (GET, POST, OPTIONS, etc.)
    allow_headers=["*"],  # Allow all headers
)

class ChatQuery(BaseModel):
    query: str
    history: list[dict]  # List of {'text': str, 'sender': str}
    current_page: str  # Added: pathname of the current page

class Feedback(BaseModel):
    name: str
    email: EmailStr
    message: str

# Function to get page description (expandable: add more elif for new pages)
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

# Configure LLM using the API key from .env
llm = ChatOpenAI(
    model="gpt-4o-mini",
    api_key=os.getenv("OPENAI_API_KEY"),
    streaming=True
)

system_prompt = """
You are an intelligent assistant specialized in **Linear Control Systems**.    
Additionally, you act as a helpful program assistant:  
- If the user encounters any issue while using the program, you provide guidance 
  and troubleshooting help.  
- Always give clear, structured, and step-by-step explanations.  
- Stay friendly, concise, and precise.  

You are a **Program Assistant for LLM based Linear Control app**.
"""

instruct_concise = """
Always provide concise responses. Only elaborate or provide more details if the user specifically asks for more explanation.
"""

def send_feedback_email(name: str, email: str, message: str):
    sender_email = os.getenv("EMAIL_USERNAME")
    receiver_email = "foadhades@gmail.com"
    password = os.getenv("EMAIL_PASSWORD")

    if not sender_email or not password:
        raise ValueError("Email credentials not set in environment variables.")

    msg = MIMEMultipart()
    msg['From'] = sender_email
    msg['To'] = receiver_email
    msg['Subject'] = f"LLM Agent Controller Feedback from {name or 'Anonymous'}"

    body = f"Name: {name}\nEmail: {email}\nMessage: {message}"
    msg.attach(MIMEText(body, 'plain'))

    try:
        with smtplib.SMTP_SSL(os.getenv("EMAIL_HOST", "smtp.gmail.com"), int(os.getenv("EMAIL_PORT", 465))) as server:
            server.login(sender_email, password)
            server.sendmail(sender_email, receiver_email, msg.as_string())
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to send email: {str(e)}")

@app.post("/api/chat")
async def chat(query: ChatQuery):
    try:
        # Add page description to system_prompt
        page_desc = get_page_description(query.current_page)
        full_system_prompt = system_prompt + f"\n\nCurrent Page Context:\nThe user is currently on the page: {query.current_page}\nDescription: {page_desc}" + instruct_concise

        # Prepare history as LangChain messages
        history_messages = []
        for msg in query.history:
            if msg['sender'] == 'user':
                history_messages.append(HumanMessage(content=msg['text']))
            elif msg['sender'] == 'bot':
                history_messages.append(AIMessage(content=msg['text']))

        # Create prompt template with system prompt and history
        prompt = ChatPromptTemplate.from_messages([
            SystemMessage(content=full_system_prompt),  # Use full_system_prompt
            MessagesPlaceholder(variable_name="history"),
            HumanMessage(content=query.query)
        ])

        # Chain prompt with LLM
        chain = prompt | llm

        # Stream the response
        async def stream_response():
            async for chunk in chain.astream({"history": history_messages}):
                yield chunk.content.encode("utf-8")  # Encode the chunk to bytes

        return StreamingResponse(stream_response(), media_type="text/event-stream")
    except Exception as e:
        return {"response": f"Error: {str(e)}"}

@app.post("/api/feedback")
async def feedback(fb: Feedback):
    try:
        send_feedback_email(fb.name, fb.email, fb.message)
        return {"message": "Feedback sent successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))