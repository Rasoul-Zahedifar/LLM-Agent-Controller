# backend/backend/agents/_ControllerAgent.py

from common.config.agents import get_agents_config
from backend.tools._ControllerTool import controller_tools
from langchain.agents import create_agent
from models.schemas import GraphContext

agents_config = get_agents_config()

controller_prompt = agents_config['controller']['prompt']

def get_controller_agent(llm_instance):
    agent = create_agent(model=llm_instance,
                        tools=controller_tools,
                        system_prompt=controller_prompt,
                        context_schema=GraphContext,
                        debug=False)
    return agent
