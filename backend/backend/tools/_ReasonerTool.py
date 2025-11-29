# backend/backend/tools/_ReasonerTool.py

from langchain_core.prompts import PromptTemplate
from langchain.chains import LLMChain
from langchain.agents import Tool
from common.config.constants import COT_TOOL_NAME, COT_TOOL_DESCRIPTION, TOT_TOOL_NAME, TOT_TOOL_DESCRIPTION
from common.prompts.prompt import COTREASONER_TEMPLATE, TOTREASONER_TEMPLATE

from common.utils.make_llm import llm

#Reasoner Tool
class COTReasoner:
    """Chain-of-Thought (COT) Reasoner that generates a step-by-step reasoning chain."""

    def __init__(self):
        self.prompt_template = PromptTemplate(
            input_variables=["text"],
            template=COTREASONER_TEMPLATE
        )
        self.chain = LLMChain(llm=llm, prompt=self.prompt_template)

    def run(self, text: str) -> str:
        """Generate a step-by-step reasoning chain for the given input."""
        return self.chain.run(text)

class TOTReasoner:
    """Tree-of-Thought (TOT) Reasoner that explores multiple reasoning paths and selects the best one."""

    def __init__(self):
        self.prompt_template = PromptTemplate(
            input_variables=["text"],
            template=TOTREASONER_TEMPLATE
        )
        self.chain = LLMChain(llm=llm, prompt=self.prompt_template)

    def run(self, text: str) -> str:
        """Generate multiple reasoning paths and select the most plausible one."""
        return self.chain.run(text)

cot_reasoner = COTReasoner()
tot_reasoner = TOTReasoner()

cot_tool = Tool(
    name=COT_TOOL_NAME,
    description=COT_TOOL_DESCRIPTION,
    func=cot_reasoner.run
)

tot_tool = Tool(
    name=TOT_TOOL_NAME,
    description=TOT_TOOL_DESCRIPTION,
    func=tot_reasoner.run
)

reasoner_tools = [cot_tool, tot_tool]