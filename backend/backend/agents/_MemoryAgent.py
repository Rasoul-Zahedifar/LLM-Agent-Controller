# backend/backend/agents/_MemoryAgent.py

import yaml
from backend.tools._MemoryTool import memory_tools
from langchain_classic.agents import initialize_agent
from common.utils.make_llm import llm

with open('common/config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


memory_prefix = agents_config['memory']['prefix']
memory_suffix = agents_config['memory']['suffix']


memory_agent = initialize_agent(llm=llm, tools=[*memory_tools], agent_kwargs={'prefix':memory_prefix, 'suffix':memory_suffix}, verbose=False, handle_parsing_errors=True, return_intermediate_steps=True)
