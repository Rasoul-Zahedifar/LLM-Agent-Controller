import yaml
from tools._CommunicatorTool import communicator_tools
from langchain.agents import initialize_agent
from langchain_openai import ChatOpenAI
import config.variables as var

llm = ChatOpenAI(model='gpt-3.5-turbo', openai_api_key=var.api_key)

with open('config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


communicator_prefix = agents_config['communicator']['prefix']
communicator_suffix = agents_config['communicator']['suffix']

communicator_agent = initialize_agent(llm=llm, tools=[*communicator_tools], agent_kwargs={'prefix':communicator_prefix}, verbose=True, handle_parsing_errors=True, return_intermediate_steps=True)
