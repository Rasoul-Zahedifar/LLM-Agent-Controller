import yaml
from tools._MemoryTool import memory_tools
from langchain.agents import initialize_agent
from langchain_openai import ChatOpenAI
import config.variables as var

llm = ChatOpenAI(model='gpt-3.5-turbo', openai_api_key=var.api_key)

with open('config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


memory_prefix = agents_config['memory']['prefix']
memory_suffix = agents_config['memory']['suffix']


memory_agent = initialize_agent(llm=llm, tools=[*memory_tools], agent_kwargs={'prefix':memory_prefix, 'suffix':memory_suffix}, verbose=True, handle_parsing_errors=True, return_intermediate_steps=True)
