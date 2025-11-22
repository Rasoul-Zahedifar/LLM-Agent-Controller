# backend/backend/graph/_teacher_node.py

from common.config.config import State
from langchain_core.messages import HumanMessage
from common.config.constants import TEACHER_NODE_INPUT
from langgraph.types import Command
from models.schemas import GraphContext
from langgraph.runtime import Runtime
import db.sessions as db
from common.utils.teaching import create_teaching_plan, handle_user_with_plan

def teacher_node(state: State, runtime: Runtime[GraphContext]):
    """
    Teacher node that teaches the user the concept.
    """

    input_text = TEACHER_NODE_INPUT.format(history=state['messages'], user_query=state['messages'][0].content)

    username = runtime.context['username']
    sid = runtime.context['session_id']
    plan = db.get_plan(username, sid)

    goto = "__end__"
    if plan is None:
        create_teaching_plan(username, sid, input_text)
        output = "Created teaching plan."
    else:
        isTeachingDone = handle_user_with_plan(username, sid, input_text, plan)
        output = "User step answer checked."
        if(isTeachingDone): 
            output = "Going to planner."
            goto = "planner"
    
    return Command(
        update={
            "messages": [
                HumanMessage(content=output, name="teacher")
            ],
        },
        goto=goto,
    )
