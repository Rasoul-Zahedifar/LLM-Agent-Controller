# backend/backend/graph/_planner_node.py

from common.config.config import State
from backend.agents._PlannerAgent import planner_agent
from common.config.config import verbose_writer
from langgraph.types import Command
from langchain_core.messages import HumanMessage
from common.config.constants import PLANNER_NODE_INPUT

class PlannerState(State):
    text: str
    obs_planner: str

def planner_node(state: PlannerState):
    
    input = PLANNER_NODE_INPUT.format(input_query=state['messages'][0].content)

    result = planner_agent.invoke({"input": input})

    goto = "controller"
    verbose = verbose_writer(result)

    return Command(
        update={
            "messages": [
                HumanMessage(content=[result['output'], verbose], name="planner")
            ],
            "obs_planner": result["intermediate_steps"][-1][1],
            "next": goto
        },
        goto=goto,
    )