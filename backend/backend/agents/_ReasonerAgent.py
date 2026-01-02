# backend/backend/agents/_ReasonerAgent.py

import yaml
from backend.tools._ReasonerTool import reasoner_tools
from langchain_classic.agents import initialize_agent
from common.utils.make_llm import llm

with open('common/config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


reasoner_prefix = agents_config['reasoner']['prefix']
reasoner_suffix = agents_config['reasoner']['suffix']


reasoner_agent = initialize_agent(llm=llm, tools=[*reasoner_tools], agent_kwargs={'prefix':reasoner_prefix}, verbose=False, handle_parsing_errors=True, return_intermediate_steps=True)
