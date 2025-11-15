# backend/backend/agents/_OrchestratorAgent.py

import yaml
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_classic.agents import initialize_agent
from common.utils.make_llm import llm

with open('common/config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']

orchestrator_prompt = ChatPromptTemplate.from_messages([
        ("system", agents_config['orchestrator']['prompt']),
        MessagesPlaceholder(variable_name="agent_scratchpad")
    ])

orchestrator_agent = initialize_agent(tools=[], llm=llm, system_message=orchestrator_prompt, 
                                    agent="chat-zero-shot-react-description", 
                                    verbose=True, handle_parsing_errors=True, 
                                    return_intermediate_steps=True)
