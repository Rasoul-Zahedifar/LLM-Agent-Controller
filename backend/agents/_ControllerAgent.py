import yaml
from tools._ControllerTool import controller_tools
from langchain.agents import AgentExecutor
from langchain.agents import create_react_agent, AgentType, initialize_agent
from langchain.schema import AgentAction, AgentFinish
import config.variables as var
from langchain_core.prompts import PromptTemplate
from langchain_openai import ChatOpenAI

llm = ChatOpenAI(model='gpt-4o', openai_api_key=var.api_key)

with open('config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


controller_template = agents_config['controller']['prompt']
controller_prompt = PromptTemplate.from_template(controller_template)

controller_agent = initialize_agent(llm=llm, tools=[*controller_tools], agent=AgentType.OPENAI_MULTI_FUNCTIONS, verbose=True, handle_parsing_errors=True, return_intermediate_steps=True)

