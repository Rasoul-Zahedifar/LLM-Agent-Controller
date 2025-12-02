# backend/backend/agents/_ControllerAgent.py

import yaml
from backend.tools._ControllerTool import controller_tools
from langchain.agents import create_agent
from models.schemas import GraphContext

from common.utils.make_llm import llm

with open('common/config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


controller_prompt = agents_config['controller']['prompt']
                                    
controller_agent = create_agent(model=llm,
                                tools=controller_tools,
                                system_prompt=controller_prompt,
                                context_schema=GraphContext,
                                debug=True)