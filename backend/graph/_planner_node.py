from config.variables import State
from agents._PlannerAgent import planner_agent
from config.config import verbose_writer, metrics
from langgraph.types import Command
from langchain_core.messages import HumanMessage
import config.variables as var

def planner_node(state: State):
    
    #The following is for the planner agent to use considering the commenting of previous lines
    input = state['messages'][0].content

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