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
    """
    Send combined preprompt and text input to OpenAI for completion and parse the response.
    
    This function is general and can be used across the application with different preprompts,
    inputs, and Pydantic models for structured output parsing.
    
    Args:
        preprompt (str): The initial prompt or system/user preprompt text.
        text_input (str): The main user input or query text to append.
        text_format (BaseModel): The Pydantic model for parsing the structured response.
        model (str, optional): The OpenAI model to use. Defaults to "gpt-4o".
    
    Returns:
        dict: The parsed response as a dictionary from the Pydantic model.
    """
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