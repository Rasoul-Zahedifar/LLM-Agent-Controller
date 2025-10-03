# backend/main.py

from fastapi import FastAPI, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from langchain_openai import ChatOpenAI
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
import os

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

# Function to get page description (expandable: add more elif for new pages)
def get_page_description(pathname: str) -> str:
    if pathname == "/":
        return """This is the Home page. It displays three interactive cards:
- Flash Cart: Navigates to a page where you can choose from available topics, then access a section with educational flashcards for the selected topic.
- LLM-Agent-Controller: Takes you to a page where you can submit linear control system problems, and the program will provide step-by-step solutions, final answers, or generate plots, and more.
- Education: Leads to a menu where you can select a control systems topic. Choosing a topic provides access to notes, educational videos, a question bank, quizzes, and other resources to aid in the learning process.
Each card animates its text every 3 seconds and can be selected on click to navigate."""
    elif pathname.startswith("/education/course/"):
        # Extract slug (even if pathname is a subpage, like /education/course/slug/question-bank)
        slug = pathname.split("/education/course/")[1].split("/")[0]
        formatted_slug = slug.replace("-", " ").upper()
        return f"""This is the Course Menu page for the course with slug '{slug}'. The page includes:
- A back link to the Courses page: ← Back to Courses, linking to /education.
- A header with the course name: {formatted_slug} Menu.
- A description: Select a section to explore the course content.
- A grid of menu items, each as a card with icon, title, description, and link:
  - Question Bank: Access a comprehensive bank of questions for practice and assessment. Icon: /assets/static/question-bank-icon.png. Links to /education/course/{slug}/question-bank.
  - Notes: Detailed lecture notes and materials for in-depth study. Icon: /assets/static/notes-icon.png. Links to /education/course/{slug}/notes.
  - Quiz: Interactive quizzes to test your knowledge and understanding. Icon: /assets/static/quiz-icon.png. Links to /education/course/{slug}/quiz.
  - Educational Video: Watch instructional videos to enhance your learning experience. Icon: /assets/static/video-icon.png. Links to /education/course/{slug}/video."""
    else:
        return "This is an unknown page. The assistant does not have specific details about its content."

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

@app.post("/api/chat")
async def chat(query: ChatQuery):
    try:
        # Add page description to system_prompt
        page_desc = get_page_description(query.current_page)
        full_system_prompt = system_prompt + f"\n\nCurrent Page Context:\nThe user is currently on the page: {query.current_page}\nDescription: {page_desc}\nUse this context to assist the user with questions related to the current page, such as explaining elements, navigation, or troubleshooting issues on this page."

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