from common.config.config import State
from common.config.config import verbose_writer
from backend.agents._ControllerAgent import controller_agent
from langgraph.graph import END
from langchain_core.messages import HumanMessage
from langgraph.types import Command
import common.config.variables as var
from common.config.constants import CONTROLLER_NODE_INPUT

def controller_node(state: State, config):
  
  for i in range(3):
    # try:
      
        result = controller_agent.invoke({"input": CONTROLLER_NODE_INPUT.format(input=var.input, obs_planner=var.obs_planner)}, config=config)
        goto = END
        var.controller_verbose = verbose_writer(result)
        var.memory_saved = var.controller_verbose + f" Output_dir/Images/img_{var.index_image} "
        return Command(
            update={
                "messages": [
                    HumanMessage(content=[result['output'], var.controller_verbose], name="controller")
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