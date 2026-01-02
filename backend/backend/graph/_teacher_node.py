# backend/backend/graph/_teacher_node.py

from langchain.messages import AIMessage
from common.utils.formatter import markdown_formatter
from common.utils.make_llm import llm
from common.config.config import State
from langgraph.types import Command
from models.schemas import GraphContext
from langgraph.runtime import Runtime
from backend.agents._TeacherAgent import get_teacher_agent

def teacher_node(state: State, runtime: Runtime[GraphContext]):
    """
    Teacher node that teaches the user the concept.
    """
    llm_instance = runtime.context.get("llm_instance", llm)
    agent = get_teacher_agent(llm_instance)
    result = agent.invoke({"messages": state['messages']},
                          context=runtime.context)
    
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
