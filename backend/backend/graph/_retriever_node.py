# backend/backend/graph/_retriever_node.py

from common.config.config import State
from common.config.config import verbose_writer
from langchain_core.messages import HumanMessage
from backend.agents._RetrieverAgent import retriever_agent
from langgraph.types import Command
from common.config.constants import RETRIEVER_NODE_INPUT

def retriever_node(state: State):

    input = RETRIEVER_NODE_INPUT.format(input_query=state['messages'][0].content)
    result = retriever_agent.invoke(input)
    goto = "planner"
    verbose = verbose_writer(result)
    return Command(
        update={
            "messages": [
                HumanMessage(content=[result['output'], verbose], name="retriever")
            ],
            "next": goto
        },
        goto=goto,
    )