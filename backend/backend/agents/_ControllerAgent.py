# backend/backend/agents/_ControllerAgent.py

import yaml
from backend.tools._ControllerTool import controller_tools
from langchain.agents import create_agent
from models.schemas import GraphContext

from common.utils.make_llm import get_llm, get_llm_from_context, get_llm_cache_key

with open('common/config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


controller_prompt = agents_config['controller']['prompt']

# Cache for controller agents: key is (model, temperature, provider)
_controller_agent_cache: dict[tuple[str, float, str], any] = {}

def get_controller_agent(context=None):
    """Get controller agent with LLM from context or fresh from config. Uses caching."""
    # Get cache key from context or config
    cache_key = get_llm_cache_key(context)
    
    # Return cached agent if available
    if cache_key in _controller_agent_cache:
        return _controller_agent_cache[cache_key]
    
    # Get LLM instance (which is also cached)
    llm_instance = get_llm_from_context(context) if context else get_llm()
    
    # Create new agent
    agent = create_agent(model=llm_instance,
                        tools=controller_tools,
                        system_prompt=controller_prompt,
                        context_schema=GraphContext,
                        debug=False)
    
    # Cache the agent
    _controller_agent_cache[cache_key] = agent
    return agent

# For backward compatibility, create with default LLM
controller_agent = get_controller_agent()
