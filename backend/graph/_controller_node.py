from config.variables import State
from config.config import verbose_writer, metrics
# from agents._ControllerAgent import controller_prompt, CustomAgentExecutor
from agents._ControllerAgent import controller_agent
import agents._ControllerAgent
from langgraph.graph import END
from langchain_core.messages import HumanMessage
from tools._ControllerTool import controller_tools
from langchain.agents import create_react_agent
from control import TimeResponseData
from control.ctrlplot import ControlPlot
import matplotlib.pyplot as plt
from langgraph.types import Command
import config.variables as var
from langchain_openai import ChatOpenAI

def controller_node(state: State):
  
  for i in range(3):
    # try:
      
        result = controller_agent.invoke({"input": f"{var.input}" + f" Use appropriate order of tools based on: {var.obs_planner}"})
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