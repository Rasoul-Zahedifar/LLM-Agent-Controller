# backend/backend/graph/_teacher_node.py

from langchain.messages import AIMessage
from common.utils.formatter import markdown_formatter
from common.utils.make_llm import llm
from common.config.config import State
from langgraph.types import Command
from models.schemas import GraphContext
from langgraph.runtime import Runtime
from db.sessions import get_learning_graph, set_learning_graph
from backend.tools._TeacherTool import create_learning_path, get_course_material
from backend.agents._TeacherAgent import get_teacher_agent

def teacher_node(state: State, runtime: Runtime[GraphContext]):
    llm_instance = runtime.context.get("llm_instance", llm)
    username = runtime.context.get("username")
    sid = runtime.context.get("session_id")

    learning_graph = get_learning_graph(username, sid)
    if not learning_graph:
        learning_graph = create_learning_path(llm_instance, state["messages"][-1].content)
        set_learning_graph(username, sid, learning_graph)
        output = "I created a learning path for you. Whenever you are ready click on a topic to get started."
    else:
        agent = get_teacher_agent(llm_instance)
        result = agent.invoke({"messages": state['messages']},
                              context=runtime.context)
        
        output = result["messages"][-1].content
        
    goto = "__end__"
    return Command(
        update={
            "messages": [
                AIMessage(content=output)
            ],
        },
        goto=goto,
    )
