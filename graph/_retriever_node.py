from agents._Supervisor import State
from config.config import verbose_writer, metrics
from langchain_core.messages import HumanMessage
from agents._RetrieverAgent import retriever_agent
from langgraph.types import Command


def retriever_node(state: State):

    result = retriever_agent.invoke(state['messages'][0].content)
    metrics ["Inquiry"]["retriever"]["count"] += 1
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