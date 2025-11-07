import yaml
from backend.tools._ControllerTool import controller_tools
from langchain.agents import AgentType, initialize_agent
import common.config.config as cfg
from langchain_core.prompts import PromptTemplate
from langchain_openai import ChatOpenAI
import os

llm = ChatOpenAI(model='gpt-4o', openai_api_key=cfg.api_key)

current_dir = os.path.dirname(__file__)    
project_root = os.path.abspath(os.path.join(current_dir, "../.."))
target_path = os.path.join(project_root, "common", "config", "agents.yaml")
with open(target_path, 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


controller_template = agents_config['controller']['prompt']
controller_prompt = PromptTemplate.from_template(controller_template)

controller_agent = initialize_agent(llm=llm, tools=[*controller_tools], agent=AgentType.OPENAI_MULTI_FUNCTIONS, verbose=True, handle_parsing_errors=True, return_intermediate_steps=True)
