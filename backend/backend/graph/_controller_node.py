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
from common.prompts.prompt import CONTROLLER_SUGGESTION_PROMPT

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

    goto = END
    return Command(
        update={
            "messages": result["messages"],
        },
        goto=goto,
    )
