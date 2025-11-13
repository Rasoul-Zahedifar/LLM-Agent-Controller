import yaml
from backend.tools._ControllerTool import controller_tools
from langchain_classic.agents import create_openai_functions_agent
from langchain_core.prompts import PromptTemplate
import os

from services.openai_LLM import llm

current_dir = os.path.dirname(__file__)    
project_root = os.path.abspath(os.path.join(current_dir, "../.."))
target_path = os.path.join(project_root, "common", "config", "agents.yaml")
with open(target_path, 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


controller_template = agents_config['controller']['prompt']
controller_prompt = PromptTemplate.from_template(controller_template)

controller_agent = create_openai_functions_agent(
    llm=llm,
    tools=controller_tools,
    prompt=controller_prompt,
    ).with_config({"verbose": True, "return_intermediate_steps": True, "handle_parsing_errors": True})
                                    

