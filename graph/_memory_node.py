from agents._Supervisor import State
from config.config import verbose_writer, metrics
from langchain_core.messages import HumanMessage
from agents._MemoryAgent import memory_agent
from langgraph.types import Command
import config.variables as var
from typing_extensions import TypedDict
from typing import Literal
from langchain_openai import ChatOpenAI

api_key = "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"
llm = ChatOpenAI(model='gpt-3.5-turbo', openai_api_key=api_key)


def memory_node(state: State):
    
    last_agent = state['messages'][-1].name
    if last_agent is "supervisor":
      input = f"This is the user query: {state['messages'][0].content}" + "\nYou need to only use recall tool memory (not storage tool memory) the previous conversation based on the user query."
      result = memory_agent.invoke(input)
      if var.flag_memory == 1:
        goto = "supervisor"
      if var.flag_memory == 0:
        class Router(TypedDict):
          next: Literal["communicator", "__end__"]
        goto = llm.with_structured_output(Router).invoke(result["input"]+"\n"+result["output"])["next"]
    else:
      input = "Here is the conversation:\n" + f"{state['messages'][0].content}" + " ".join(
      msg.content[0] for msg in state['messages'][1:] if isinstance(msg, HumanMessage)
      ) + f"\nwith its final result: {var.controller_verbose}" + "\nAnd the conversation ends here."

      class Router(TypedDict):
        next: Literal["communicator", "__end__"]
      result = memory_agent.invoke(input)
      goto = llm.with_structured_output(Router).invoke(result["input"]+"\n"+result["output"])["next"]

    metrics ["Nostalgia"]["count"] += 1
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