# backend/backend/graph/_controller_node.py

from typing import TypedDict, List
from common.utils.make_llm import get_llm, get_llm_from_context
from common.utils.formatter import markdown_formatter
from common.config.config import State
from backend.agents._ControllerAgent import get_controller_agent
from langgraph.graph import END
from langgraph.types import Command
from models.schemas import GraphContext
from langgraph.runtime import Runtime
from langchain.messages import AIMessage

class ControllerSuggestionOutput(TypedDict):
    summary: str
    suggestions: List[str]

class ControllerState(State):
    text: str
    obs_planner: str

def controller_node(state: ControllerState, runtime: Runtime[GraphContext]):
    agent = get_controller_agent(runtime.context)
    result = agent.invoke({"messages": state['messages']},
                          context=runtime.context)
    
    llm_instance = get_llm_from_context(runtime.context) if runtime.context else get_llm()
    formatted_output = markdown_formatter(llm_instance, result["messages"][-1].content)

    goto = END
    return Command(
        update={
            "messages": [
                AIMessage(content=formatted_output)
            ],
        },
        goto=goto,
    )
