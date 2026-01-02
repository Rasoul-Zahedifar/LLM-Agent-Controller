# backend/backend/graph/_researcher_node.py

from common.config.config import State
from common.config.config import verbose_writer
from langchain_core.messages import HumanMessage
from backend.agents._ResearcherAgent import researcher_agent
from langgraph.types import Command
from common.config.constants import RESEARCHER_NODE_INPUT

def researcher_node(state: State):

    input = RESEARCHER_NODE_INPUT.format(input_query=state['messages'][0].content)
    result = researcher_agent.invoke(input)
    goto = "planner"
    verbose = verbose_writer(result, agent_name="Researcher")
    return Command(
        update={
            "messages": [
                HumanMessage(content=[result['output'], verbose], name="researcher")
            ],
        },
        goto=goto,
    )