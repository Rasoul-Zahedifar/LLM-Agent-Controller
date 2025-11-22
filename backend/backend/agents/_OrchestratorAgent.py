# backend/backend/agents/_OrchestratorAgent.py

import yaml
from langchain_core.prompts import ChatPromptTemplate
from common.utils.make_llm import llm

with open('common/config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']

# The prompt from YAML already contains {history} and {user_query} placeholders
orchestrator_prompt = ChatPromptTemplate.from_template(
    agents_config['orchestrator']['prompt']
)

# Create a simple LLM chain without agent framework
orchestrator_chain = orchestrator_prompt | llm
