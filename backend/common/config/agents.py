# backend/common/config/agents.py
import yaml

_AGENTS_CONFIG = None

def get_agents_config():
    global _AGENTS_CONFIG
    if _AGENTS_CONFIG is None:
        with open('common/config/agents.yaml', 'r') as f:
            _AGENTS_CONFIG = yaml.safe_load(f)["agents"]
        
    return _AGENTS_CONFIG