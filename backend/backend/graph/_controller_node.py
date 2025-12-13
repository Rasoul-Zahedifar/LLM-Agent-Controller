# backend/backend/graph/_controller_node.py

from typing import TypedDict, List
from common.utils.make_llm import get_llm_from_context, get_llm
from common.config.config import State
from backend.agents._ControllerAgent import get_controller_agent
from langgraph.graph import END
from langgraph.types import Command
from models.schemas import GraphContext
from langgraph.runtime import Runtime
from common.config.variables import backend_url
import db.sessions as db
import os

controllerSuggestionPrompt = """
Rewrite the message below so it starts by stating what analysis was completed (do not include results), 
then provide 1–3 next action suggestions.

Return the output as a structured json with fields:
- summary: a concise statement of the analysis completed
- suggestions: a list of suggested next actions (strings)

Message to process:
\"\"\"{message}\"\"\"
"""

class ControllerSuggestionOutput(TypedDict):
    summary: str
    suggestions: List[str]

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
    
    llm_instance = get_llm_from_context(runtime.context) if runtime.context else get_llm()
    response = llm_instance.with_structured_output(ControllerSuggestionOutput).invoke(controllerSuggestionPrompt.format(message=result['messages'][-1].content))
    print("response:", response)
    formattedResponse = f"{response['summary']}\n\nWhat would you like to do next?\n"
    for i, suggestion in enumerate(response["suggestions"], 1):
        formattedResponse += f"{i}. {suggestion}\n"
    result["messages"].append({"role": "assistant", "content": formattedResponse})

    goto = END
    return Command(
        update={
            "messages": result["messages"],
        },
        goto=goto,
    )
