# backend/backend/graph/_reasoner_node.py

from common.config.config import State
from common.config.config import verbose_writer
from langchain_core.messages import HumanMessage
from backend.agents._ReasonerAgent import reasoner_agent
from langgraph.types import Command
from common.config.constants import REASONER_NODE_INPUT

def reasoner_node(state: State):

    input = REASONER_NODE_INPUT.format(input_query=state['messages'][0].content)
    result = reasoner_agent.invoke(input)
    goto = "planner"
    verbose = verbose_writer(result)
    return Command(
        update={
            "messages": [
                HumanMessage(content=[result['output'], verbose], name="reasoner")
            ],
            "next": goto
        },
        goto=goto,
    )