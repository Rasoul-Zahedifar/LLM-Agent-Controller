#backend/main.py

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
        # Prepare history as LangChain messages
        history_messages = []
        for msg in query.history:
            if msg['sender'] == 'user':
                history_messages.append(HumanMessage(content=msg['text']))
            elif msg['sender'] == 'bot':
                history_messages.append(AIMessage(content=msg['text']))

        # Create prompt template with system prompt and history
        prompt = ChatPromptTemplate.from_messages([
            SystemMessage(content=system_prompt),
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