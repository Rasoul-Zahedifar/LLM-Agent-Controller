import yaml
from backend.tools._PlannerTool import planner_tools
from langchain.agents import initialize_agent
import common.config.config as cfg
import common.config.variables as var
import os

llm = cfg.get_llm()

current_dir = os.path.dirname(__file__)    
project_root = os.path.abspath(os.path.join(current_dir, "../.."))
target_path = os.path.join(project_root, "common", "config", "agents.yaml")
with open(target_path, 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


planner_prefix_1 = agents_config['planner']['prefix_1']
planner_prefix_2 = agents_config['planner']['prefix_2']
planner_prefix_3 = agents_config['planner']['prefix_3']
planner_suffix = agents_config['planner']['suffix']

planner_prefix = f"{planner_prefix_1} {var.tool_names} {planner_prefix_2} {var.input} {planner_prefix_3}"

planner_agent = initialize_agent(llm=llm, tools=[*planner_tools], agent_kwargs={'prefix':planner_prefix}, verbose=True, handle_parsing_errors=True, return_intermediate_steps=True)
