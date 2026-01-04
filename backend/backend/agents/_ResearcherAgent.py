# backend/backend/agents/_ResearcherAgent.py

from common.config.agents import get_agents_config
from backend.tools._ResearcherTool import researcher_tools
from langchain_classic.agents import initialize_agent
from common.utils.make_llm import llm

agents_config = get_agents_config()

researcher_prefix = agents_config['researcher']['prefix']
researcher_suffix = agents_config['researcher']['suffix']


researcher_agent = initialize_agent(llm=llm, tools=[*researcher_tools], agent_kwargs={'prefix':researcher_prefix, 'suffix':researcher_suffix}, verbose=False, handle_parsing_errors=True, return_intermediate_steps=True)
