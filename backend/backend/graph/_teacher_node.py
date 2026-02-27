# backend/backend/graph/_teacher_node.py

from langchain.messages import AIMessage
from common.utils.make_llm import llm
from common.config.config import State
from langgraph.types import Command
from models.schemas import GraphContext
from langgraph.runtime import Runtime
from db.sessions import get_learning_graph, set_learning_graph, get_active_node, clear_learning_state
from backend.tools._TeacherTool import create_learning_path
from backend.agents._TeacherAgent import get_teacher_agent
from common.prompts.teacher import NEW_TOPIC_CHECK


def _is_new_topic_request(llm_instance, user_message: str, current_graph: dict) -> bool:
    """Return True if the user is asking to learn about a completely new topic
    that is not covered by the existing learning path nodes."""
    current_titles = [n.get("title", "") for n in current_graph.get("nodes", [])]
    titles_str = ", ".join(current_titles[:8]) if current_titles else "(none)"

    check_prompt = NEW_TOPIC_CHECK.format(
        current_topics=titles_str,
        user_message=user_message,
    )
    try:
        response = llm_instance.invoke(check_prompt)
        answer = (response.content if hasattr(response, "content") else str(response)).strip().lower()
        return answer.startswith("yes")
    except Exception:
        return False


def teacher_node(state: State, runtime: Runtime[GraphContext]):
    llm_instance = runtime.context.get("llm_instance", llm)
    username = runtime.context.get("username")
    sid = runtime.context.get("session_id")

    learning_graph = get_learning_graph(username, sid)
    active_node_id = get_active_node(username, sid)

    if not learning_graph:
        # No path yet – create one from the user's request
        learning_graph = create_learning_path(llm_instance, state["messages"][-1].content)
        set_learning_graph(username, sid, learning_graph)
        output = (
            "I've created a learning path for you! "
            "Click on any topic circle above to get started — "
            "I'll guide you through it step by step."
        )

    elif active_node_id:
        # Student is studying a specific step: answer their question in that context
        agent = get_teacher_agent(llm_instance)
        result = agent.invoke(
            {"messages": state["messages"]},
            context=runtime.context,
        )
        output = result["messages"][-1].content

    else:
        # Learning path exists but no step is selected yet.
        # Check whether the student wants to explore a brand-new topic.
        last_user_msg = state["messages"][-1].content
        if _is_new_topic_request(llm_instance, last_user_msg, learning_graph):
            # Reset and build a fresh learning path for the new topic
            clear_learning_state(username, sid)
            new_graph = create_learning_path(llm_instance, last_user_msg)
            set_learning_graph(username, sid, new_graph)
            output = (
                "Great — I've built a new learning path for that topic! "
                "Click any step above to begin."
            )
        else:
            # Continue as a normal teacher Q&A
            agent = get_teacher_agent(llm_instance)
            result = agent.invoke(
                {"messages": state["messages"]},
                context=runtime.context,
            )
            output = result["messages"][-1].content

    return Command(
        update={"messages": [AIMessage(content=output)]},
        goto="__end__",
    )
