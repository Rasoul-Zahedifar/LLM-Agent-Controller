# backend/backend/agents/_TeacherAgent.py

from common.config.agents import get_agents_config
from langchain.agents import create_agent
from models.schemas import GraphContext
from backend.tools._TeacherTool import teacher_tools

agents_config = get_agents_config()

teacher_prompt = agents_config['teacher']['prompt']

def get_teacher_agent(llm_instance):
    agent = create_agent(model=llm_instance,
                        tools=teacher_tools,
                        system_prompt=teacher_prompt,
                        context_schema=GraphContext,
                        debug=False)
    return agent