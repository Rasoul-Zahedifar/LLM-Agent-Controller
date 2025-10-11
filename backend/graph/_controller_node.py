from agents._Supervisor import State
from config.config import verbose_writer, metrics
# from agents._ControllerAgent import controller_prompt, CustomAgentExecutor
from agents._ControllerAgent import controller_agent_executor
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

llm = ChatOpenAI(model='gpt-4o', openai_api_key=var.api_key)
# llm = var.get_llm()

def controller_node(state: State):
  
  for i in range(3):
    # try:
      
        # input = f"Here is the list of the messages:" + "\n" + f"{state['messages'][0].content}" + " ".join(
        # msg.content[0] for msg in state['messages'][1:] if isinstance(msg, HumanMessage)) + f"\nUse appropriate order of tools based on: {var.obs_planner}"
        # add_expl = "\nIf you come up with the answer successfully, pass it to the critic agent for further evaluation, " \
        # "else if you face an error during the procedure, pass the feedback to the debugger agent. " \
        # "If the critic does not approve your answer, it gives back to you to revise your answer." \
        # f"you must also pass this to tool: {state['messages'][0].content}"
        
        # controller_agent = create_react_agent(llm, controller_tools, controller_prompt)
        # controller_agent_executor = agents._ControllerAgent.CustomAgentExecutor(agent=controller_agent, tools=controller_tools, verbose=True, handle_parsing_errors=True, return_intermediate_steps=True)
        
        # if fl == 1:
        #   result = controller_agent_executor.invoke({"input": f"{control_sys}"})
        # else:
        # print({"input": {f"{var.input}" + f" Use appropriate order of tools based on: {var.obs_planner}"}})
        result = controller_agent_executor.invoke({"input": f"{var.input}" + f" Use appropriate order of tools based on: {var.obs_planner}"})
        # result = controller_agent_executor.invoke({"input": f"{state['messages'][0].content}" + f" Use appropriate order of tools based on: {var.obs_planner}"})
        # result = controller_agent_executor.invoke({"input": quer})

        if isinstance(var.result_store[0], ControlPlot):
            print("ControlPlot")
        if isinstance(var.result_store[0], TimeResponseData):
            time, response = var.result_store[0]
            fig = plt.figure()
            plt.plot(time, response)
            plt.title('Response of State-Space System')
            plt.xlabel('Time (s)')
            plt.ylabel('Output')
            plt.grid(True)
            print("TimeResponseData")
        global index_image
        # plt.savefig(f"Output_dir/Images/img_{index_image}");
        # plt.show();
        if plt.get_fignums():  # Checks if there are any open figures
            current_fig = plt.gcf()  # Get the current figure
            if len(current_fig.get_axes()) > 0 and len(current_fig.get_axes()[0].get_lines()) > 0:
                global index_image
                plt.savefig(f"{var.out_dir}/Images/img_{var.index_image}")
                plt.show()


        # class Router(TypedDict):
        #     next: Literal["critic", "debugger"]
        # goto = llm.with_structured_output(Router).invoke(input+"\n"+result["output"]+"\n"+add_expl)["next"]
        # goto = "critic"
        goto = END
        # metrics["Efficiency"]["count"] += 1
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