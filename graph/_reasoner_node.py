from agents._Supervisor import State
from config.config import verbose_writer, metrics
from langchain_core.messages import HumanMessage
from agents._ReasonerAgent import reasoner_agent
from langgraph.types import Command



def reasoner_node(state: State):
    result = reasoner_agent.invoke(state['messages'][0].content)
    metrics ["Inquiry"]["reasoner"]["count"] += 1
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