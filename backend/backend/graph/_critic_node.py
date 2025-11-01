from common.config.config import State
from common.config.config import verbose_writer
from langchain_core.messages import HumanMessage
from agents._CriticAgent import critic_agent
from langgraph.types import Command
from typing import Literal
from typing_extensions import TypedDict
import common.config.config as cfg
from langchain_openai import ChatOpenAI
from common.config.constants import CRITIC_NODE_INPUT

llm = ChatOpenAI(model='gpt-3.5-turbo', openai_api_key=cfg.api_key)

def critic_node(state: State):

    input = CRITIC_NODE_INPUT.format(input_query=state['messages'][0].content, result=state['messages'][-1].content[0])
    result = critic_agent.invoke(input)
    class Router(TypedDict):
        next: Literal["memory", "controller"]
    goto = llm.with_structured_output(Router).invoke(result["input"]+"\n"+result["output"])["next"]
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