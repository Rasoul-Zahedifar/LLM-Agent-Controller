import yaml
from tools._ResearcherTool import researcher_tools
from langchain.agents import initialize_agent
from langchain_openai import ChatOpenAI
import config.variables as var

llm = ChatOpenAI(model='gpt-3.5-turbo', openai_api_key=var.api_key)

with open('config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


researcher_prefix = agents_config['researcher']['prefix']
researcher_suffix = agents_config['researcher']['suffix']


researcher_agent = initialize_agent(llm=llm, tools=[*researcher_tools], agent_kwargs={'prefix':researcher_prefix, 'suffix':researcher_suffix}, verbose=True, handle_parsing_errors=True, return_intermediate_steps=True)
