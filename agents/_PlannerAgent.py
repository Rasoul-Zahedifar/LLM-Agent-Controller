import yaml
from tools._PlannerTool import planner_tools
from langchain.agents import initialize_agent
import config.variables as var

from langchain_openai import ChatOpenAI

api_key = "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"
llm = ChatOpenAI(model='gpt-3.5-turbo', openai_api_key=api_key)

with open('config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


planner_prefix_1 = agents_config['planner']['prefix_1']
planner_prefix_2 = agents_config['planner']['prefix_2']
planner_prefix_3 = agents_config['planner']['prefix_3']
planner_suffix = agents_config['planner']['suffix']

planner_prefix = f"{planner_prefix_1} {var.tool_names} {planner_prefix_2} {var.input} {planner_prefix_3}"

planner_agent = initialize_agent(llm=llm, tools=[*planner_tools], agent_kwargs={'prefix':planner_prefix}, verbose=True, handle_parsing_errors=True, return_intermediate_steps=True)
