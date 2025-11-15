# backend/backend/agents/_ControllerAgent.py

import yaml
from backend.tools._ControllerTool import controller_tools
from langchain_classic.agents import initialize_agent
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
import os

from services.openai_LLM import llm

current_dir = os.path.dirname(__file__)    
project_root = os.path.abspath(os.path.join(current_dir, "../.."))
target_path = os.path.join(project_root, "common", "config", "agents.yaml")
with open(target_path, 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


controller_prompt = ChatPromptTemplate.from_messages([
        ("system", agents_config['controller']['prompt']),
        MessagesPlaceholder(variable_name="agent_scratchpad")
    ])
                                    
controller_agent = initialize_agent(llm=llm, tools=[*controller_tools],
                                 system_message=controller_prompt,
                                 verbose=True, handle_parsing_errors=True,
                                 return_intermediate_steps=True)