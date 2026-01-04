# backend/backend/agents/_MemoryAgent.py

from common.config.agents import get_agents_config
from backend.tools._MemoryTool import memory_tools
from langchain_classic.agents import initialize_agent
from common.utils.make_llm import llm

agents_config = get_agents_config()

memory_prefix = agents_config['memory']['prefix']
memory_suffix = agents_config['memory']['suffix']


memory_agent = initialize_agent(llm=llm, tools=[*memory_tools], agent_kwargs={'prefix':memory_prefix, 'suffix':memory_suffix}, verbose=False, handle_parsing_errors=True, return_intermediate_steps=True)
