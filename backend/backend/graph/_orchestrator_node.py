# backend/backend/graph/_orchestrator_node.py

from common.config.config import State
from langchain_core.messages import HumanMessage
from backend.agents._OrchestratorAgent import orchestrator_agent
from langgraph.types import Command

def orchestrator_node_supervisor(state: State):
    """
    Orchestrator node that chats with the user until they ask a control question.
    When a control question is detected, it routes to the planner, or teacher in teaching mode.
    """
    
    result = orchestrator_agent.invoke({"messages": state['messages']}, context={"mode": "RESULT-ONLY"})
    messages = result['messages']
    goto = messages[-1].additional_kwargs.get("metadata", {}).get("next", "__end_")    
    
    return Command(
        update={"messages": messages,},
        goto=goto,
    )

def orchestrator_node_teacher(state: State):
    """
    Orchestrator node that chats with the user until they ask a control question.
    When a control question is detected, it routes to the planner, or teacher in teaching mode.
    """
    
    result = orchestrator_agent.invoke({"messages": state['messages']}, context={"mode": "TEACHING"})
    messages = result['messages']
    goto = messages[-1].additional_kwargs.get("metadata", {}).get("next", "__end_")    
    
    
    return Command(
        update={"messages": messages},
        goto=goto,
    )
