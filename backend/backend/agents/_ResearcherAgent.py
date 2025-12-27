# backend/backend/agents/_ResearcherAgent.py

import yaml
from backend.tools._ResearcherTool import researcher_tools
from langchain_classic.agents import initialize_agent
from common.utils.make_llm import llm

with open('common/config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


researcher_prefix = agents_config['researcher']['prefix']
researcher_suffix = agents_config['researcher']['suffix']


researcher_agent = initialize_agent(llm=llm, tools=[*researcher_tools], agent_kwargs={'prefix':researcher_prefix, 'suffix':researcher_suffix}, verbose=False, handle_parsing_errors=True, return_intermediate_steps=True)
