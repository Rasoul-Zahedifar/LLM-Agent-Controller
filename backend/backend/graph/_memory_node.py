from common.config.config import State
from common.config.config import verbose_writer
from langchain_core.messages import HumanMessage
from agents._MemoryAgent import memory_agent
from langgraph.types import Command
import common.config.config as cfg
import common.config.variables as var
from typing_extensions import TypedDict
from typing import Literal
from langchain_openai import ChatOpenAI
from common.config.constants import MEMORY_NODE_INPUT_1, MEMORY_NODE_INPUT_2

llm = ChatOpenAI(model='gpt-3.5-turbo', openai_api_key=cfg.api_key)

def memory_node(state: State):
    
    last_agent = state['messages'][-1].name
    
    if last_agent is "supervisor":

      input = MEMORY_NODE_INPUT_1.format(input_query=state['messages'][0].content)
      result = memory_agent.invoke(input)

      if var.flag_memory == 1:
        goto = "supervisor"
      if var.flag_memory == 0:
        class Router(TypedDict):
          next: Literal["communicator", "__end__"]
        goto = llm.with_structured_output(Router).invoke(result["input"]+"\n"+result["output"])["next"]

    else:

      input = MEMORY_NODE_INPUT_2.format(input_query=state['messages'][0].content, msg_list=(msg.content[0] for msg in state['messages'][1:] if isinstance(msg, HumanMessage)), controller_verbose=var.controller_verbose)

      class Router(TypedDict):
        next: Literal["communicator", "__end__"]
      result = memory_agent.invoke(input)
      goto = llm.with_structured_output(Router).invoke(result["input"]+"\n"+result["output"])["next"]

    verbose = verbose_writer(result)
    return Command(
        update={
            "messages": [
                HumanMessage(content=[result['output'], verbose], name="memory")
            ],
            "next": goto
        },
        goto=goto,
    )