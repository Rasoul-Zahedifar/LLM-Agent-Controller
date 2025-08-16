from agents._Supervisor import State
from config.config import verbose_writer, metrics
from langchain_core.messages import HumanMessage
from agents._ResearcherAgent import researcher_agent
from langgraph.types import Command



def researcher_node(state: State):
    result = researcher_agent.invoke(state['messages'][0].content)
    metrics ["Inquiry"]["retriever"]["count"] += 1
    goto = "planner"
    verbose = verbose_writer(result)
    return Command(
        update={
            "messages": [
                HumanMessage(content=[result['output'], verbose], name="researcher")
            ],
            "next": goto
        },
        goto=goto,
    )