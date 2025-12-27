# backend/backend/agents/_DebuggerAgent.py

import yaml
from backend.tools._DebuggerTool import debugger_tools
from langchain_classic.agents import initialize_agent
from common.utils.make_llm import llm

with open('common/config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


debugger_prefix = agents_config['debugger']['prefix']
debugger_suffix = agents_config['debugger']['suffix']


debugger_agent = initialize_agent(llm=llm, tools=[*debugger_tools], agent_kwargs={'prefix':debugger_prefix}, verbose=False, handle_parsing_errors=True, return_intermediate_steps=True)
