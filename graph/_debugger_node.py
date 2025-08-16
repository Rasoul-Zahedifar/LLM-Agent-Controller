from agents._Supervisor import State
from config.config import verbose_writer, metrics
from langchain_core.messages import HumanMessage
from agents._DebuggerAgent import debugger_agent
from langgraph.types import Command



def debugger_node(state: State):
    global successful_debugging, result_store, result_store2, flag
    result_store = []
    result_store2 = []
    flag = 0
    input = "Here is the message list that lead to the error:" + "\n" + f"{state['messages'][0].content}" + " ".join(
    msg.content[0] for msg in state['messages'][1:] if isinstance(msg, HumanMessage))
    result = debugger_agent.invoke(input)
    metrics ["Self_Correcting"]["count"] += 1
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