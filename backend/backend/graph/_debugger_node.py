# backend/backend/graph/_debugger_node.py

from common.config.config import State
from common.config.config import verbose_writer
from langchain_core.messages import HumanMessage
from backend.agents._DebuggerAgent import debugger_agent
from langgraph.types import Command
from common.config.constants import DEBUGGER_NODE_INPUT

def debugger_node(state: State):
    global successful_debugging, result_store, result_store2, flag
    result_store = []
    result_store2 = []
    flag = 0
    input = DEBUGGER_NODE_INPUT.format(input_query=state['messages'][0].content, msg_list=(msg.content[0] for msg in state['messages'][1:] if isinstance(msg, HumanMessage)))
    result = debugger_agent.invoke(input)
    successful_debugging = True
    goto = "controller"
    verbose = verbose_writer(result)
    return Command(
        update={
            "messages": [
                HumanMessage(content=[result['output'], verbose], name="debugger")
            ],
            "next": goto
        },
        goto=goto,
    )