# backend/main.py

from fastapi import FastAPI, HTTPException, Request, Form, File, UploadFile, Depends, HTTPException, status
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
from email.mime.base import MIMEBase
from email import encoders
import bleach
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
import json
from backend.parser._SubtitleParser import parse_vtt

from sqlalchemy.orm import Session
from Login.database import engine, get_db, Base
import Login.models as models
import Login.schemas as schemas
import Login.auth as auth
from datetime import timedelta

# Load environment variables from .env file
load_dotenv()

app = FastAPI()

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure rate limiting
limiter = Limiter(key_func=get_remote_address)
app.state.limiter = limiter
app.add_exception_handler(429, _rate_limit_exceeded_handler)

class ChatQuery(BaseModel):
    query: str
    history: list[dict]
    current_page: str
    page_data: dict

class CourseQuery(BaseModel):
    query: str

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

# Load courses from JSON file
courses_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'frontend/public/content/courses.json')
with open(courses_path, 'r') as f:
    courses = json.load(f)

course_search_prompt = """
You are a course recommendation assistant. Be concise and flexible in matching user queries.

Available courses:
{courses_list}

User query: {query}

Your task:
- Search for a course that matches the user's query, considering synonyms, partial matches, or related terms (e.g., "روت لوکاس" should match "Root Locus Design").
- If an exact or close match is found, return the course's slug and a success message.
- If no match is found, suggest the most semantically relevant active course. Consider the topic's relation to what the user asked about, not just defaulting to introductory topics.
- Only consider courses where active: True.

Output exactly in this format:
If match: MATCH:slug:message (e.g., MATCH:root-locus-design:We found Root Locus Design! Redirecting...)
If no match: NO_MATCH:suggested_slug:suggested_title:message (e.g., NO_MATCH:root-locus-design:Root Locus Design:We couldn't find an exact match, but try Root Locus Design.)
"""

def send_feedback_email(name: str, email: str, message: str, image: UploadFile = None):
    # Sanitize inputs to prevent XSS
    name = bleach.clean(name, tags=[], strip=True)
    message = bleach.clean(message, tags=[], strip=True)

    # Validate input lengths
    if len(name) > 100:
        raise HTTPException(status_code=400, detail="Name must not exceed 100 characters")
    if len(message) > 1000:
        raise HTTPException(status_code=400, detail="Message must not exceed 1000 characters")

    sender_email = os.getenv("EMAIL_USERNAME")
    receiver_email = "foadhades@gmail.com"
    password = os.getenv("EMAIL_PASSWORD")

    if not sender_email or not password:
        raise HTTPException(status_code=500, detail="Email credentials not configured")

    msg = MIMEMultipart()
    msg['From'] = sender_email
    msg['To'] = receiver_email
    msg['Subject'] = f"Website Feedback from {name or 'Anonymous'}"

    body = f"Name: {name}\nEmail: {email}\nMessage: {message}"
    msg.attach(MIMEText(body, 'plain'))

    # Handle image attachment
    if image:
        if image.content_type not in ['image/png', 'image/jpeg', 'image/gif']:
            raise HTTPException(status_code=400, detail="Invalid image format")
        if image.size > 5 * 1024 * 1024:  # 5MB limit
            raise HTTPException(status_code=400, detail="Image size exceeds 5MB")

        part = MIMEBase('application', 'octet-stream')
        part.set_payload(image.file.read())
        encoders.encode_base64(part)
        part.add_header(
            'Content-Disposition',
            f'attachment; filename={image.filename}'
        )
        msg.attach(part)

    try:
        with smtplib.SMTP_SSL(os.getenv("EMAIL_HOST", "smtp.gmail.com"), int(os.getenv("EMAIL_PORT", 465))) as server:
            server.login(sender_email, password)
            server.sendmail(sender_email, receiver_email, msg.as_string())
    except Exception as e:
        raise HTTPException(status_code=500, detail="Failed to send email")

@app.post("/api/chat")
async def chat(query: ChatQuery):
    try:
        page_desc = get_page_description(query.current_page)
        page_data = get_page_data(query.page_data)

        full_system_prompt = system_prompt + f"\n\nCurrent Page Context:\nThe user is currently on the page: {query.current_page}\nDescription: {page_desc}" + f"\nand here is the data for the page:\n{page_data}" + instruct_concise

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

@app.post("/api/course_search")
async def course_search(query: CourseQuery):
    try:
        # Filter active courses
        active_courses = [c for c in courses if c.get('active', False)]
        
        if not active_courses:
            return {"match": False, "slug": "", "suggestion": "", "message": "No active courses available at this time."}
        
        courses_list = "\n".join([f"- {c['title']}: {c['description']} (slug: {c['slug']}, active: {c['active']})" for c in active_courses])
        full_prompt = course_search_prompt.format(courses_list=courses_list, query=query.query)
        
        response = llm.invoke(full_prompt)
        output = response.content.strip()
        
        if output.startswith("MATCH:"):
            parts = output.split(":", 2)
            return {"match": True, "slug": parts[1], "message": parts[2]}
        elif output.startswith("NO_MATCH:"):
            parts = output.split(":", 3)
            # Validate that the suggested slug is actually from an active course
            suggested_slug = parts[1]
            if not any(c['slug'] == suggested_slug for c in active_courses):
                # Fallback to first active course if LLM suggests invalid slug
                suggested_slug = active_courses[0]['slug']
                parts[1] = suggested_slug
                parts[2] = active_courses[0]['title']
            return {"match": False, "slug": parts[1], "suggestion": parts[2], "message": parts[3]}
        else:
            raise ValueError("Invalid output format")
    except Exception:
        raise HTTPException(status_code=500, detail="An error occurred in course search")

@app.post("/api/feedback")
@limiter.limit("5/minute")
async def feedback(request: Request, name: str = Form(...), email: EmailStr = Form(...), message: str = Form(...), image: UploadFile = File(None)):
    try:
        send_feedback_email(name, email, message, image)
        return {"message": "Feedback sent successfully"}
    except Exception:
        raise HTTPException(status_code=500, detail="An error occurred while sending feedback")
    
    # Create DB tables
Base.metadata.create_all(bind=engine)

@app.post("/register", response_model=schemas.User)
def register(user: schemas.UserCreate, db: Session = Depends(get_db)):
    db_user = db.query(models.User).filter(models.User.username == user.username).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Username already registered")
    hashed_password = auth.get_password_hash(user.password)
    new_user = models.User(username=user.username, hashed_password=hashed_password)
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user

@app.post("/login", response_model=schemas.Token)
def login(user: schemas.UserCreate, db: Session = Depends(get_db)):
    db_user = db.query(models.User).filter(models.User.username == user.username).first()
    if not db_user or not auth.verify_password(user.password, db_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token_expires = timedelta(minutes=auth.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = auth.create_access_token(
        data={"sub": user.username}, expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}
