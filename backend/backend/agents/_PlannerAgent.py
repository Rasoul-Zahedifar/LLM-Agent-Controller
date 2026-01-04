# backend/backend/agents/_PlannerAgent.py

from common.config.agents import get_agents_config
from backend.tools._PlannerTool import planner_tools
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_classic.agents import initialize_agent
from common.utils.make_llm import llm

agents_config = get_agents_config()

planner_prompt = ChatPromptTemplate.from_messages([
        ("system", agents_config['planner']["prompt"]),
        MessagesPlaceholder(variable_name="agent_scratchpad")
    ])

planner_agent = initialize_agent(llm=llm, tools=[*planner_tools],
                                 system_message=planner_prompt,
                                 verbose=False, handle_parsing_errors=True,
                                 return_intermediate_steps=True)
