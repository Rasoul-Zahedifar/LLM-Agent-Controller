# backend/backend/graph/_controller_node.py

from common.config.config import State
from common.config.config import verbose_writer
from backend.agents._ControllerAgent import controller_agent
from langgraph.graph import END
from langchain_core.messages import HumanMessage
from langgraph.types import Command
from common.config.constants import CONTROLLER_NODE_INPUT

class ControllerState(State):
    text: str
    obs_planner: str

def controller_node(state: ControllerState, config):
  for i in range(3):
    # try:
        user_input = CONTROLLER_NODE_INPUT.format(input=state['messages'][0].content, obs_planner=state['obs_planner'])
        result = controller_agent.invoke(
            {"input": user_input},
            context=config)
        goto = END
        controller_verbose = verbose_writer(result)

        return Command(
            update={
                "messages": [
                    HumanMessage(content=[result['output'], controller_verbose], name="controller")
                ],
                "next": goto
            },
            goto=goto,
        )
  
    # except Exception as e:
    #
    #   print("\n\nTry Again!!!\n\n")
    #   # goto = "debugger"
    #   var.memory_saved = f"An error has been ocuured. So, Debuger agent must be called.\nInput query is: {state['messages'][0].content}"
    #   er = f"An error has been ocuured. So, Debuger agent must be called.\nInput query is: {state['messages'][0].content}"
    #   # return Command(
    #   #     update={
    #   #         "messages": [
    #   #             HumanMessage(content=[er, controller_verbose], name="controller")
    #   #         ],
    #   #         "next": goto
    #   #     },
    #   #     goto=goto,
    #   # )