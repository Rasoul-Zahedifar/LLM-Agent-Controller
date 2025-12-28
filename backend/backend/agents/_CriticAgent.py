# backend/backend/agents/_CriticAgent.py

from common.config.agents import get_agents_config
from backend.tools._CriticTool import critic_tools
from langchain_classic.agents import initialize_agent
from common.utils.make_llm import llm

agents_config = get_agents_config()

critic_prefix = agents_config['critic']['prefix']
critic_suffix = agents_config['critic']['suffix']


critic_agent = initialize_agent(llm=llm, tools=[*critic_tools], agent_kwargs={'prefix':critic_prefix}, verbose=False, handle_parsing_errors=True, return_intermediate_steps=True)
