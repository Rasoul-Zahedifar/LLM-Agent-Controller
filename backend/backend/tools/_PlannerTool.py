#backend/tools/_PlannerTool.py
from langchain.tools import BaseTool
from openai import OpenAI
from pydantic import BaseModel
import common.config.config as cfg
from common.config.constants import PLANNERTOOL_NAME, PLANNERTOOL__DESCRIPTION
from common.prompts.prompt import OBJECTIVES, PREPROMPT

client = OpenAI(api_key=cfg.api_key)

class ParserOutputFormat(BaseModel):
    input: str
    normalized_input: str
    objective: str
    ordered_tools: list[str]
    how_to: str
class ParserOutputFormatList(BaseModel):
    tools: list[ParserOutputFormat]
text_format = ParserOutputFormatList
def planning_parse_llm_response(
        text_input: str, PREPROMPT: str, text_format: BaseModel
    ):
        """Send text input to OpenAI for completion and parse the response"""
        response = client.responses.parse(
            model="gpt-4o",
            input=[
                {
                    "role": "user",
                    "content": [
                        {"type": "input_text", "text": PREPROMPT},
                        {"type": "input_text", "text": text_input},
                    ],
                }
            ],
            text_format=text_format,
        )
        return response.output_parsed.model_dump()

OBJECTIVES = OBJECTIVES

PREPROMPT = PREPROMPT.format(OBJECTIVES=OBJECTIVES)

class PlannerTool(BaseTool):
    name: str = PLANNERTOOL_NAME
    description: str = (PLANNERTOOL__DESCRIPTION)

    def _run(self, query: str):
        return planning_parse_llm_response(query, PREPROMPT, text_format)

planner_tools = [PlannerTool()]
