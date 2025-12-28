# backend/backend/agents/_RetrieverAgent.py

from common.config.agents import get_agents_config
from backend.tools._RetrieverTool import retriever_tools
from langchain_classic.agents import initialize_agent
from common.utils.make_llm import llm

agents_config = get_agents_config()

retriever_prefix = agents_config['retriever']['prefix']
retriever_suffix = agents_config['retriever']['suffix']


retriever_agent = initialize_agent(llm=llm, tools=[*retriever_tools], agent_kwargs={'prefix':retriever_prefix}, verbose=False, handle_parsing_errors=True, return_intermediate_steps=True)
