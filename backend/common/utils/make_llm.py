# backend/common/utils/make_llm.py

import os
from langchain_openai import ChatOpenAI
from common.config.config import get_llm_config
from typing import Optional

# Cache for LLM instances: key is (model, temperature, provider)
_llm_cache: dict[tuple[str, float, str], ChatOpenAI] = {}

def get_llm(model: Optional[str] = None, temperature: Optional[float] = None, provider: Optional[str] = None):
    """
    Get LLM instance. If parameters are provided, use them. Otherwise, use global config.
    Returns cached instance if available, otherwise creates and caches a new one.
    """
    if model is None or temperature is None or provider is None:
        # Fall back to global config
        cfg = get_llm_config()
        model = model or cfg["model"]
        temperature = temperature if temperature is not None else cfg.get("temperature", 0.0)
        provider = provider or cfg.get("provider", "openai").lower()
    else:
        provider = provider.lower()

    # Create cache key
    cache_key = (model, temperature, provider)
    
    # Return cached instance if available
    if cache_key in _llm_cache:
        return _llm_cache[cache_key]
    
    # Create new instance
    if provider == "openai":
        api_key = os.getenv("OPENAI_API_KEY")
        llm = ChatOpenAI(model=model, temperature=temperature, openai_api_key=api_key)

    elif provider == "deepseek":
        api_key = os.getenv("DEEPSEEK_API_KEY")
        llm = ChatOpenAI(model=model, temperature=temperature, openai_api_base="https://api.deepseek.com/v1", openai_api_key=api_key)
    
    elif provider == "anthropic":
        api_key = os.getenv("CLAUDE_API_KEY")
        llm = ChatOpenAI(model=model, temperature=temperature, openai_api_base="https://api.anthropic.com/v1", openai_api_key=api_key)

    else:
        raise ValueError(f"Unsupported provider: {provider}")

    # Cache the instance
    _llm_cache[cache_key] = llm
    return llm

# For backward compatibility, create a function that returns fresh LLM
def get_llm_instance():
    """Get a fresh LLM instance from current config."""
    return get_llm()

# Helper to get LLM from context if available, otherwise from config
def get_llm_from_context(context: dict | None = None):
    """
    Get LLM instance, checking context first for user-specific config.
    If context has llm_model, llm_temperature, llm_provider, use those.
    Otherwise, use global config.
    Returns cached instance if available.
    """
    if context and context.get("llm_model") and context.get("llm_temperature") is not None and context.get("llm_provider"):
        return get_llm(
            model=context["llm_model"],
            temperature=context["llm_temperature"],
            provider=context["llm_provider"]
        )
    return get_llm()

def get_llm_cache_key(context: dict | None = None) -> tuple[str, float, str]:
    """
    Get cache key (model, temperature, provider) from context or config.
    """
    if context and context.get("llm_model") and context.get("llm_temperature") is not None and context.get("llm_provider"):
        return (context["llm_model"], context["llm_temperature"], context["llm_provider"].lower())
    
    # Fall back to global config
    cfg = get_llm_config()
    return (cfg["model"], cfg.get("temperature", 0.0), cfg.get("provider", "openai").lower())

# Cached instance for backward compatibility (but agents should use get_llm() or get_llm_from_context() for fresh instances)
llm = get_llm()
