from langchain_core.prompts import PromptTemplate
from langchain.chains import LLMChain
from langchain.agents import Tool
from langchain_openai import ChatOpenAI

api_key = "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"
llm = ChatOpenAI(model='gpt-3.5-turbo', openai_api_key=api_key)

#Reasoner Tool
class COTReasoner:
    """Chain-of-Thought (COT) Reasoner that generates a step-by-step reasoning chain."""

    def __init__(self):
        self.prompt_template = PromptTemplate(
            input_variables=["text"],
            template="""You are an expert reasoner. Given the following query, generate a logical step-by-step reasoning chain to solve it.

Query: {text}

Step-by-step reasoning:"""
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
            template="""You are an expert reasoner using the Tree-of-Thought method. Given the following query, generate multiple reasoning paths and select the most plausible one.

Query: {text}

Multiple reasoning paths:
1. Path A: ...
2. Path B: ...
3. Path C: ...

Now, analyze and select the best reasoning path, explaining why it is the most plausible.

Final selected reasoning path:"""
        )
        self.chain = LLMChain(llm=llm, prompt=self.prompt_template)

    def run(self, text: str) -> str:
        """Generate multiple reasoning paths and select the most plausible one."""
        return self.chain.run(text)

cot_reasoner = COTReasoner()
tot_reasoner = TOTReasoner()

cot_tool = Tool(
    name="cot_tool",
    description="A Chain-of-Thought tool that generates a step-by-step reasoning chain for the given input text.",
    func=cot_reasoner.run
)

tot_tool = Tool(
    name="tot_tool",
    description="A Tree-of-Thought tool that generates multiple reasoning paths and selects the most plausible one for the given input text.",
    func=tot_reasoner.run
)

reasoner_tools = [cot_tool, tot_tool]