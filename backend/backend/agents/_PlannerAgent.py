# backend/backend/agents/_PlannerAgent.py

import yaml
from backend.tools._PlannerTool import planner_tools
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_classic.agents import initialize_agent
from common.utils.make_llm import llm
import os

current_dir = os.path.dirname(__file__)    
project_root = os.path.abspath(os.path.join(current_dir, "../.."))
target_path = os.path.join(project_root, "common", "config", "agents.yaml")
with open(target_path, 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


planner_prompt = ChatPromptTemplate.from_messages([
        ("system", agents_config['planner']["prompt"]),
        MessagesPlaceholder(variable_name="agent_scratchpad")
    ])

planner_agent = initialize_agent(llm=llm, tools=[*planner_tools],
                                 system_message=planner_prompt,
                                 verbose=True, handle_parsing_errors=True,
                                 return_intermediate_steps=True)
