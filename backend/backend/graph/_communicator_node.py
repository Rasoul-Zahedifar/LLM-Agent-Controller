# backend/backend/graph/_communicator_node.py

from common.config.config import State
from common.config.config import verbose_writer
from langchain_core.messages import HumanMessage
from backend.agents._CommunicatorAgent import communicator_agent
from langgraph.graph import END
from langgraph.types import Command
from common.config.constants import COMMUNICATOR_NODE_INPUT

def communicator_node(state: State):
    
    input = COMMUNICATOR_NODE_INPUT.format(input_query=state['messages'][0].content, answer=(msg.content[0] for msg in state['messages'][1:] if isinstance(msg, HumanMessage)))
    result = communicator_agent.invoke(input)
    goto = END
    verbose = verbose_writer(result, agent_name="Communicator")
    return Command(
        update={
            "messages": [
                HumanMessage(content=[result['output'], verbose], name="communicator")
            ],
        },
        goto=goto,
    )