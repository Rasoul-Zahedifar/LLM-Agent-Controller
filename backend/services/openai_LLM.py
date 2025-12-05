# backend/services/openai_LLM.py
from langchain_openai import ChatOpenAI
import common.config.config as cfg 

llm = ChatOpenAI(model='gpt-4o', openai_api_key=cfg.api_key)
