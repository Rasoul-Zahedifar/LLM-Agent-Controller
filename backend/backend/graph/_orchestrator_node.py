# backend/backend/graph/_orchestrator_node.py

from common.config.config import State
from langchain_core.messages import HumanMessage
from backend.agents._OrchestratorAgent import orchestrator_chain
from common.config.constants import ORCHESTRATOR_NODE_INPUT
from langgraph.types import Command
from services.openai_LLM import llm
from typing import Literal, TypedDict

def orchestrator_node_supervisor(state: State):
    """
    Orchestrator node that chats with the user until they ask a control question.
    When a control question is detected, it routes to the planner, or teacher in teaching mode.
    """
    class Router(TypedDict):
        next: Literal["planner", "__end__"]
    
    # Direct LLM invocation without agent framework - pass variables directly
    result = orchestrator_chain.invoke({
        "history": state['messages'],
        "user_query": state['messages'][0].content
    })
    
    # Extract content from the LLM response
    output = result.content if hasattr(result, 'content') else str(result)
    
    # Determine routing
    input_text = ORCHESTRATOR_NODE_INPUT.format(history=state['messages'], user_query=state['messages'][0].content)
    goto = llm.with_structured_output(Router).invoke(f"Go to planner if the user asks a control theory question, otherwise go to __end__.\nInput: {input_text}\nOutput: {output}")["next"]

    return Command(
        update={
            "messages": [
                HumanMessage(content=output, name="orchestrator")
            ],
        },
        goto=goto,
    )

def orchestrator_node_teacher(state: State):
    """
    Orchestrator node that chats with the user until they ask a control question.
    When a control question is detected, it routes to the planner, or teacher in teaching mode.
    """
    class Router(TypedDict):
        next: Literal["planner", "teacher", "__end__"]
    
    # Direct LLM invocation without agent framework - pass variables directly
    result = orchestrator_chain.invoke({
        "history": state['messages'],
        "user_query": state['messages'][0].content
    })
    
    # Extract content from the LLM response
    output = result.content if hasattr(result, 'content') else str(result)
    
    # Determine routing
    input_text = ORCHESTRATOR_NODE_INPUT.format(history=state['messages'], user_query=state['messages'][0].content)
    goto = llm.with_structured_output(Router).invoke(f"Go to __end__ if the user asks an ordinary question, otherwise go to teacher if the user asks a control theory question that needs teaching, or go to planner if teaching is already done and the user wants a solution.\nInput: {input_text}\nOutput: {output}")["next"]
    print("goto orchestrator_teacher", goto)
    
    return Command(
        update={
            "messages": [
                HumanMessage(content=output, name="orchestrator")
            ]
        },
        goto=goto,
    )
