# backend/backend/agents/_TeacherAgent.py

import yaml
from langchain.agents import create_agent
from models.schemas import GraphContext
from backend.tools._TeacherTool import teacher_tools

with open('common/config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']

teacher_prompt = agents_config['teacher']['prompt']

def get_teacher_agent(llm_instance):
    agent = create_agent(model=llm_instance,
                        tools=teacher_tools,
                        system_prompt=teacher_prompt,
                        context_schema=GraphContext,
                        debug=False)
    return agent