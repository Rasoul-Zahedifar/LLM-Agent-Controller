from agents._Supervisor import State
from config.config import verbose_writer, metrics
from langchain_core.messages import HumanMessage
from agents._CriticAgent import critic_agent
from langgraph.types import Command
from typing import Literal
from typing_extensions import TypedDict
import config.variables as var
from langchain_openai import ChatOpenAI

api_key = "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"
llm = ChatOpenAI(model='gpt-3.5-turbo', openai_api_key=api_key)

def critic_node(state: State):

    input = f"""Here is the input query:
    {state['messages'][0].content}

    And here is the output result:
    {state['messages'][-1].content[0]}

    If you verify the result, pass your confirmation to the memory agent, otherwise pass it to the controller agent to revise its answer.
    """
    result = critic_agent.invoke(input)
    class Router(TypedDict):
        next: Literal["memory", "controller"]
    goto = llm.with_structured_output(Router).invoke(result["input"]+"\n"+result["output"])["next"]
    if goto == "memory":
      metrics ["Efficiency"]["score"] += 1
      if var.successful_debugging is True:
        metrics ["Self_Correcting"]["score"] += 1
        var.successful_debugging = False
    metrics ["Critique"]["count"] += 1
    verbose = verbose_writer(result)
    return Command(
        update={
            "messages": [
                HumanMessage(content=[result['output'], verbose], name="critic")
            ],
            "next": goto
        },
        goto=goto,
    )