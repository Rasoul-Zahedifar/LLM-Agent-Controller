from agents._Supervisor import State
from agents._PlannerAgent import planner_agent
from config.config import verbose_writer, metrics
from langgraph.types import Command
from langchain_core.messages import HumanMessage
import config.variables as var

def planner_node(state: State):
    
    # last_agent = state['messages'][-1].name
    # additional_info = f"""Here is additional information you may need for planning:
    # {state['messages'][-1].content[0]}
    # """
    # if last_agent in ["reasoner", "researcher"]:
    #   input = state['messages'][0].content + additional_info
    # elif last_agent == "retriever":
    #   input = additional_info
    # else:
    #   input = state['messages'][0].content

    #The following is for the planner agent to use considering the commenting of previous lines
    input = state['messages'][0].content

    var.input_query = input
    result = planner_agent.invoke(input)
    # if var.successful_planning is True:
    #   metrics ["Planning"]["score"] += 1
    #   if last_agent == "retriever":
    #     metrics ["Inquiry"]["retriever"]["score"] += 1
    #   elif last_agent == "researcher":
    #     metrics ["Inquiry"]["researcher"]["score"] += 1
    #   elif last_agent == "reasoner":
    #     metrics ["Inquiry"]["reasoner"]["score"] += 1
    # metrics ["Planning"]["count"] += 1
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