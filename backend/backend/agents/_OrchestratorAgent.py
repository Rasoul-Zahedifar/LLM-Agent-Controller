# backend/backend/agents/_OrchestratorAgent.py

import yaml
from common.utils.make_llm import get_llm, get_llm_from_context, get_llm_cache_key
from langchain.agents.middleware import wrap_model_call, ModelRequest, ModelResponse
from typing import Literal, TypedDict
from langchain.agents import create_agent

with open('common/config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']

orchestrator_prompt: str = agents_config['orchestrator']['prompt']

class ModelContext:
    mode: Literal["TEACHING", "RESULT-ONLY"]

class OrchestratorTeacherOutput(TypedDict):
    message: str
    next: Literal["teacher", "__end__"]

class OrchestratorResultOnlyOutput(TypedDict):
    message: str
    next: Literal["controller", "__end__"]

@wrap_model_call
def dynamic_model_selection(request: ModelRequest, handler) -> ModelResponse:
    mode = request.runtime.context.get("mode", "RESULT-ONLY")
    
    # Get LLM from context (user preferences) or fallback to config
    llm_instance = get_llm_from_context(request.runtime.context)

    if mode=="TEACHING":
        prompt = orchestrator_prompt.format(controller_node="teacher")
        model = llm_instance.with_structured_output(OrchestratorTeacherOutput)
    else:
        prompt = orchestrator_prompt.format(controller_node="controller")
        model = llm_instance.with_structured_output(OrchestratorResultOnlyOutput)

    return handler(request.override(model=model, system_prompt=prompt))

@wrap_model_call
def orchestrator_postprocess(request: ModelRequest, handler) -> ModelResponse:
    response = handler(request)
    structuredMsg = response.result[-1]

    message = {
        "role": "assistant",
        "content": structuredMsg["message"],
        "metadata": {
            "next": structuredMsg["next"]
        }
    }

    response.result[-1] = message
    return response

# Cache for orchestrator agents: key is (model, temperature, provider)
_orchestrator_agent_cache: dict[tuple[str, float, str], any] = {}

def get_orchestrator_agent(context=None):
    """Get orchestrator agent with LLM from context or fresh from config. Uses caching."""
    # Get cache key from context or config
    cache_key = get_llm_cache_key(context)
    
    # Return cached agent if available
    if cache_key in _orchestrator_agent_cache:
        return _orchestrator_agent_cache[cache_key]
    
    # Get LLM instance (which is also cached)
    llm_instance = get_llm_from_context(context) if context else get_llm()
    
    # Create new agent
    agent = create_agent(
        model=llm_instance,
        system_prompt=orchestrator_prompt,
        middleware=[dynamic_model_selection, orchestrator_postprocess],
        debug=False
    )
    
    # Cache the agent
    _orchestrator_agent_cache[cache_key] = agent
    return agent

# For backward compatibility, create with default LLM
orchestrator_agent = get_orchestrator_agent()
