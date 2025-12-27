# backend/backend/agents/_CommunicatorAgent.py

import yaml
from backend.tools._CommunicatorTool import communicator_tools
from langchain_classic.agents import initialize_agent
from common.utils.make_llm import llm

with open('common/config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


communicator_prefix = agents_config['communicator']['prefix']
communicator_suffix = agents_config['communicator']['suffix']

communicator_agent = initialize_agent(llm=llm, tools=[*communicator_tools], agent_kwargs={'prefix':communicator_prefix}, verbose=False, handle_parsing_errors=True, return_intermediate_steps=True)
