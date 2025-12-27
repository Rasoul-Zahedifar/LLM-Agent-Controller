# backend/backend/agents/_TeacherAgent.py

import yaml
from langchain.agents import create_agent
from models.schemas import GraphContext
from common.utils.make_llm import get_llm_cache_key, get_llm, get_llm_from_context
from backend.tools._TeacherTool import teacher_tools

with open('common/config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']

teacher_prompt = agents_config['teacher']['prompt']

_teacher_agent_cache: dict[tuple[str, float, str], any] = {}

def get_teacher_agent(context=None):
    """Get teacher agent with LLM from context or fresh from config. Uses caching."""
    # Get cache key from context or config
    cache_key = get_llm_cache_key(context)
    
    # Return cached agent if available
    if cache_key in _teacher_agent_cache:
        return _teacher_agent_cache[cache_key]
    
    # Get LLM instance (which is also cached)
    llm_instance = get_llm_from_context(context) if context else get_llm()
    
    # Create new agent
    agent = create_agent(model=llm_instance,
                        tools=teacher_tools,
                        system_prompt=teacher_prompt,
                        context_schema=GraphContext,
                        debug=False)
    
    # Cache the agent
    _teacher_agent_cache[cache_key] = agent
    return agent