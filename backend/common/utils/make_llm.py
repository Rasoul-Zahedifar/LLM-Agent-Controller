# backend/common/utils/make_llm.py

import os
from langchain_openai import ChatOpenAI
from common.config.config import get_llm_config

def get_llm():

    cfg = get_llm_config()
    model = cfg["model"]
    temperature = cfg.get("temperature", 0.0)
    provider = cfg.get("provider", "openai").lower()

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

    return llm

llm = get_llm()