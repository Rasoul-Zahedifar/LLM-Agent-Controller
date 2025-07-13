import yaml
from tools._ResearcherTool import researcher_tools
from langchain.agents import initialize_agent
from langchain_openai import ChatOpenAI

api_key = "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"
llm = ChatOpenAI(model='gpt-3.5-turbo', openai_api_key=api_key)

with open('config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


researcher_prefix = agents_config['researcher']['prefix']
researcher_suffix = agents_config['researcher']['suffix']


researcher_agent = initialize_agent(llm=llm, tools=[*researcher_tools], agent_kwargs={'prefix':researcher_prefix, 'suffix':researcher_suffix}, verbose=True, handle_parsing_errors=True, return_intermediate_steps=True)
