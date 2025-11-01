import torch
import os
from langchain_openai import ChatOpenAI
from langgraph.graph import MessagesState

from dotenv import load_dotenv
load_dotenv()

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
api_key = os.getenv("OPENAI_API_KEY")

class State(MessagesState):
    next: str

def get_llm():
    """Return the active LLM instance, cached in session_state."""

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

def verbose_writer(result):
  verbose = ""
  for i, step in enumerate(result["intermediate_steps"]):
    agent_action = step[0]
    if i != 0:
        verbose += 'Thought: '
    verbose += f"{agent_action.log}\n"
    verbose += f"Observation: {step[1]}\n"
  return verbose


# LLM config manager
# Global in-memory config
_config = {
    "llm_gpt4": {
        "model": "gpt-4",
        "temperature": 0.0,
        "provider": "openai"
    },
    "llm_gpt4o": {
        "model": "gpt-4o",
        "temperature": 0.0,
        "provider": "openai"
    },
    # "llm_gemini": {
    #     "model": "gemini-1.5-flash",
    #     "temperature": 0.0,
    #     "provider": "google"
    # },
    "llm_deepseek": {
        "model": "deepseek-chat",
        "temperature": 0.0,
        "provider": "deepseek"
    },
    "llm_claude": {
        "model": "claude-3-7-sonnet-20250219",
        "temperature": 0.0,
        "provider": "anthropic"
    },
    "active_llm": "llm_gpt4"
}

def load_config():
    """Return a copy of the current config."""
    return dict(_config)


def get_llm_config():
    """Return the config of the currently active LLM."""
    active_key = _config["active_llm"]
    return _config[active_key]


def update_active_llm(active_key: str):
    """Switch which LLM is active."""
    if active_key not in _config:
        raise ValueError(f"Model '{active_key}' not found in config")
    _config["active_llm"] = active_key


def update_llm_params(active_key: str, model: str = None, temperature: float = None):
    """Update parameters for a specific LLM (in-memory)."""
    if active_key not in _config:
        raise ValueError(f"Model '{active_key}' not found in config")

    if model is not None:
        _config[active_key]["model"] = model
    if temperature is not None:
        _config[active_key]["temperature"] = temperature