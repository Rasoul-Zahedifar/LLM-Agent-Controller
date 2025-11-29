# backend/backend/agents/_ControllerAgent.py

import yaml
from backend.tools._ControllerTool import controller_tools
from langchain_classic.agents import initialize_agent
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_classic.agents.agent_types import AgentType

from common.utils.make_llm import llm

with open('common/config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


controller_prompt = ChatPromptTemplate.from_messages([
        ("system", agents_config['controller']['prompt']),
        MessagesPlaceholder(variable_name="agent_scratchpad")
    ])
                                    
controller_agent = initialize_agent(llm=llm, tools=[*controller_tools],
                                 system_message=controller_prompt,
                                agent=AgentType.STRUCTURED_CHAT_ZERO_SHOT_REACT_DESCRIPTION,
                                 verbose=True, handle_parsing_errors=True,
                                 return_intermediate_steps=True)
