# backend/backend/graph/_teacher_node.py

from common.config.config import State
from langchain_core.messages import HumanMessage
from backend.agents._TeacherAgent import teacher_chain
from common.config.constants import TEACHER_NODE_INPUT
from langgraph.types import Command
from services.openai_LLM import llm
from typing import Literal, TypedDict

def teacher_node(state: State):
    """
    Teacher node that teaches the user the concept.
    """
    class Router(TypedDict):
        next: Literal["planner", "__end__"]
    
    # Direct LLM invocation without agent framework - pass variables directly
    result = teacher_chain.invoke({
        "history": state['messages'],
        "user_query": state['messages'][0].content
    })
    
    # Extract content from the LLM response
    output = result.content if hasattr(result, 'content') else str(result)
    
    # Determine routing
    input_text = TEACHER_NODE_INPUT.format(history=state['messages'], user_query=state['messages'][0].content)
    goto = llm.with_structured_output(Router).invoke(f"Go to planner if teaching is done and the user wants a solution, otherwise go to __end__.\nInput: {input_text}\nOutput: {output}")["next"]
    
    return Command(
        update={
            "messages": [
                HumanMessage(content=output, name="teacher")
            ],
        },
        goto=goto,
    )
