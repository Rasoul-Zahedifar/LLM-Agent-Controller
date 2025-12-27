# backend/backend/graph/_teacher_node.py

from langchain.messages import AIMessage
from common.utils.formatter import markdown_formatter
from common.utils.make_llm import get_llm, get_llm_from_context
from common.config.config import State
from langgraph.types import Command
from models.schemas import GraphContext
from langgraph.runtime import Runtime
from backend.agents._TeacherAgent import get_teacher_agent

def teacher_node(state: State, runtime: Runtime[GraphContext]):
    """
    Teacher node that teaches the user the concept.
    """

    agent = get_teacher_agent(runtime.context)
    result = agent.invoke({"messages": state['messages']},
                          context=runtime.context)
    
    llm_instance = get_llm_from_context(runtime.context) if runtime.context else get_llm()
    formatted_output = markdown_formatter(llm_instance, result["messages"][-1].content)

    goto = "__end__"
    return Command(
        update={
            "messages": [
                AIMessage(content=formatted_output)
            ],
        },
        goto=goto,
    )
