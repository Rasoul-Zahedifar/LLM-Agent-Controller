# backend/backend/tools/_ResearcherTool.py

from langchain_community.tools import WikipediaQueryRun, DuckDuckGoSearchRun
from langchain.agents import Tool
from langchain_community.utilities import WikipediaAPIWrapper
from langchain_community.utilities import StackExchangeAPIWrapper
from common.config.constants import SEARCH_TOOL_NAME, SEARCH_TOOL_DESCRIPTION, WIKIPEDIA_TOOL_NAME, WIKIPEDIA_TOOL_DESCRIPTION, STACKEXCHANGE_TOOL_NAME, STACKEXCHANGE_TOOL_DESCRIPTION

#Researcher Tool
search = DuckDuckGoSearchRun()
search_tool = Tool(
    name=SEARCH_TOOL_NAME,
    description=SEARCH_TOOL_DESCRIPTION,
    func=search.run)

wikipedia = WikipediaQueryRun(api_wrapper=WikipediaAPIWrapper())
wikipedia_tool = Tool(
    name=WIKIPEDIA_TOOL_NAME,
    description=WIKIPEDIA_TOOL_DESCRIPTION,
    func=wikipedia.run)

stackexchange = StackExchangeAPIWrapper()
stackexchange_tool = Tool(
    name=STACKEXCHANGE_TOOL_NAME,
    description=STACKEXCHANGE_TOOL_DESCRIPTION,
    func=stackexchange.run)

researcher_tools = [search_tool, wikipedia_tool, stackexchange_tool]