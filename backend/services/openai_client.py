# backend/services/openai_client.py
from openai import OpenAI
from pydantic import BaseModel
import common.config.config as cfg

client = OpenAI(api_key=cfg.api_key)

def parse_llm_response(
    preprompt: str,
    text_input: str,
    text_format: BaseModel,
    model: str = "gpt-4o"
) -> dict:

    response = client.responses.parse(
        model=model,
        input=[
            {
                "role": "user",
                "content": [
                    {"type": "input_text", "text": preprompt},
                    {"type": "input_text", "text": text_input},
                ],
            }
        ],
        text_format=text_format,
    )
    return response.output_parsed.model_dump()
