# backend/backend/graph/_orchestrator_node.py

from common.config.config import State
from langchain_core.messages import HumanMessage
from backend.agents._OrchestratorAgent import orchestrator_agent
from common.config.constants import ORCHESTRATOR_NODE_INPUT
from common.config.config import verbose_writer
from langgraph.types import Command
from services.openai_LLM import llm
from typing import Literal, TypedDict

def orchestrator_node(state: State):
    """
    Orchestrator node that chats with the user until they ask a control question.
    When a control question is detected, it routes to the supervisor.
    """
    class Router(TypedDict):
        next: Literal["supervisor", "__end__"]
    input = ORCHESTRATOR_NODE_INPUT.format(history=state['messages'], user_query=state['messages'][0].content)
    result = orchestrator_agent.invoke(input)
    goto = llm.with_structured_output(Router).invoke(result["input"]+"\n"+result["output"])["next"]
    verbose = verbose_writer(result)
    return Command(
        update={
            "messages": [
                HumanMessage(content=[result['output'], verbose], name="orchestrator")
            ],
            "next": goto
        },
        goto=goto,
    )
