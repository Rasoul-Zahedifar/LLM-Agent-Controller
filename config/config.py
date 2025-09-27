from langchain_openai import ChatOpenAI
import torch
import tiktoken


device = torch.device("cuda" if torch.cuda.is_available() else "cpu")


def verbose_writer(result):
  verbose = ""
  for i, step in enumerate(result["intermediate_steps"]):
    agent_action = step[0]
    if i != 0:
        verbose += 'Thought: '
    verbose += f"{agent_action.log}\n"
    verbose += f"Observation: {step[1]}\n"
  return verbose

metrics = {
    "Efficiency": {"score": 0, "count": 0},
    "Inquiry": {
        "retriever": {"score": 0, "count": 0},
        "researcher": {"score": 0, "count": 0},
        "reasoner": {"score": 0, "count": 0},
    },
    "Routing": {
        "supervisor": {"score": "TBD", "count": 0},
        "controller": {"score": "TBD", "count": 0},
        "critic": {"score": "TBD", "count": 0},
        "memory": {"score": "TBD", "count": 0},
    },
    "Arrangement": {"score": "TBD", "count": 0},
    "Planning": {"score": 0, "count": 0},
    "Critique": {"score": "TBD", "count": 0},
    "Delivery": {"score": "TBD", "count": 0},
    "Nostalgia": {"score": "TBD", "count": 0},
    "Self_Correcting": {"score": 0, "count": 0},
    "Trial": {"score": "TBD", "count": 0}
}

def Token_counter(text, model="gpt-3.5-turbo"):

    encoding = tiktoken.encoding_for_model(model)

    return len(encoding.encode(text))

def Pricing(input, output):

    input_token = Token_counter(input)
    output_token = Token_counter(output)

    # gpt-3.5-turbo
    input_cost = input_token * 0.5e-6
    output_cost = output_token * 1.5e-6

    # gpt-4o
    # input_cost = input_token * 5.0e-6
    # output_cost = output_token * 15.0e-6

    # deepseek-chat  gpt-4
    # input_cost = input_token * 0.27e-6
    # output_cost = output_token * 1.1e-6

    # claude-3-7-sonnet-20250219  gpt-4
    # input_cost = input_token * 3.0e-6
    # output_cost = output_token * 15.0e-6

    return input_cost + output_cost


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