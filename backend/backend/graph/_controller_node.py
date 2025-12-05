# backend/backend/graph/_controller_node.py

from common.config.config import State
from backend.agents._ControllerAgent import get_controller_agent
from langgraph.graph import END
from langgraph.types import Command
from models.schemas import GraphContext
from langgraph.runtime import Runtime
from common.config.variables import backend_url
import db.sessions as db
import os

class ControllerState(State):
    text: str
    obs_planner: str

def controller_node(state: ControllerState, runtime: Runtime[GraphContext]):
    temp_imgFiles = db.get_imageFiles(runtime.context.get("session_id"))

    # Get agent with LLM from context (user preferences)
    agent = get_controller_agent(runtime.context)
    result = agent.invoke({"messages": state['messages']},
                          context=runtime.context)
    
    new_imgFiles = db.get_imageFiles(runtime.context.get("session_id"))
    generated_images = [img for img in new_imgFiles if img not in temp_imgFiles]
    dbResult = {
        "message": result['messages'][-1].content,
        "images": [{"url": os.path.join(backend_url, imgPath)} for imgPath in generated_images],
    }
    db.add_result(runtime.context.get("username"),
                runtime.context.get("session_id"),
                dbResult)
    goto = END

    return Command(
        update={
            "messages": result["messages"],
        },
        goto=goto,
    )
