# backend/tools/_PlannerTool.py
from langchain.tools import BaseTool
from pydantic import BaseModel
import common.config.constants as constants  
from common.prompts.prompt import OBJECTIVES, PREPROMPT
from backend.services.openai_client import parse_llm_response  

class ParserOutputFormat(BaseModel):
    input: str
    normalized_input: str
    objective: str
    ordered_tools: list[str]
    how_to: str

class ParserOutputFormatList(BaseModel):
    tools: list[ParserOutputFormat]

# Use the imported general function 
def planning_parse_llm_response(
    text_input: str,
    preprompt: str,
    text_format: BaseModel
):
    return parse_llm_response(
        preprompt=preprompt,
        text_input=text_input,
        text_format=text_format
    )

# Precompute PREPROMPT with OBJECTIVES 
PREPROMPT_FORMATTED = PREPROMPT.format(OBJECTIVES=OBJECTIVES)

class PlannerTool(BaseTool):
    name: str = constants.PLANNERTOOL_NAME 
    description: str = constants.PLANNERTOOL__DESCRIPTION

    def _run(self, query: str):

        return planning_parse_llm_response(
            text_input=query,
            preprompt=PREPROMPT_FORMATTED,
            text_format=ParserOutputFormatList
        )

planner_tools = [PlannerTool()]