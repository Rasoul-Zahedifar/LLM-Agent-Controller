from agents._Supervisor import State
from config.config import verbose_writer, metrics
from langchain_core.messages import HumanMessage
from agents._CommunicatorAgent import communicator_agent
from langgraph.graph import END
from langgraph.types import Command



def communicator_node(state: State):
    input = f"""Here is the input query:
    {state['messages'][0].content}

    Also, here is the answer:
    {(msg.content[0] for msg in state['messages'][1:] if isinstance(msg, HumanMessage))}

    Ask user in human_tool to identify format of output file.
    Convert the answer into the format asked in the user query.
    then,
    if pdf use: text_to_pdf_tool
    if speech use: text_to_speech_tool
    if translate use: translate_tool
    """
    result = communicator_agent.invoke(input)
    metrics ["Delivery"]["count"] += 1
    goto = END
    verbose = verbose_writer(result)
    return Command(
        update={
            "messages": [
                HumanMessage(content=[result['output'], verbose], name="communicator")
            ],
            "next": goto
        },
        goto=goto,
    )