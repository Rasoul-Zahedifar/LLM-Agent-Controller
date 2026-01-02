# backend/backend/graph/_orchestrator_node.py

from common.config.config import State
from backend.agents._OrchestratorAgent import get_orchestrator_agent
from langgraph.types import Command
from langgraph.runtime import Runtime
from models.schemas import GraphContext
from common.utils.make_llm import llm


def orchestrator_node_supervisor(state: State, runtime: Runtime[GraphContext] | None = None):
    """
    Orchestrator node that chats with the user until they ask a control question.
    When a control question is detected, it routes to the planner, or teacher in teaching mode.
    """
    
    llm_instance = runtime.context.get("llm_instance", llm)
    agent = get_orchestrator_agent(llm_instance)
    result = agent.invoke({"messages": state['messages']}, context=runtime.context)
    messages = result['messages']
    goto = messages[-1].additional_kwargs.get("metadata", {}).get("next", "__end_")    
    
    return Command(
        update={"messages": messages,},
        goto=goto,
    )

def orchestrator_node_teacher(state: State, runtime: Runtime[GraphContext] | None = None):
    """
    Orchestrator node that chats with the user until they ask a control question.
    When a control question is detected, it routes to the planner, or teacher in teaching mode.
    """

    llm_instance = runtime.context.get("llm_instance", llm)    
    agent = get_orchestrator_agent(llm_instance)
    result = agent.invoke({"messages": state['messages']}, context=runtime.context)
    messages = result['messages']
    goto = messages[-1].additional_kwargs.get("metadata", {}).get("next", "__end_")    
    
    return Command(
        update={"messages": messages},
        goto=goto,
    )
