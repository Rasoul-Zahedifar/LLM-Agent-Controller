import yaml
from tools._ReasonerTool import reasoner_tools
from langchain.agents import initialize_agent
from langchain_openai import ChatOpenAI
import config.variables as var

llm = ChatOpenAI(model='gpt-3.5-turbo', openai_api_key=var.api_key)

with open('config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


reasoner_prefix = agents_config['reasoner']['prefix']
reasoner_suffix = agents_config['reasoner']['suffix']


reasoner_agent = initialize_agent(llm=llm, tools=[*reasoner_tools], agent_kwargs={'prefix':reasoner_prefix}, verbose=True, handle_parsing_errors=True, return_intermediate_steps=True)
