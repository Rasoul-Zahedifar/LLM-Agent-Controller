from common.config.config import State
from backend.agents._PlannerAgent import planner_agent
from common.config.config import verbose_writer
from langgraph.types import Command
from langchain_core.messages import HumanMessage
import common.config.variables as var
from common.config.constants import PLANNER_NODE_INPUT

def planner_node(state: State):
    
    input = PLANNER_NODE_INPUT.format(input_query=state['messages'][0].content)

    var.input_query = input
    result = planner_agent.invoke(input)

    goto = "controller"
    verbose = verbose_writer(result)
    var.obs_planner = result["intermediate_steps"][-1][1]
    return Command(
        update={
            "messages": [
                HumanMessage(content=[result['output'], verbose], name="planner")
            ],
            "next": goto
        },
        goto=goto,
    )