from langchain_community.tools import WikipediaQueryRun, DuckDuckGoSearchRun
from langchain.agents import Tool
from langchain_community.utilities import WikipediaAPIWrapper
from langchain_community.utilities import StackExchangeAPIWrapper


#Researcher Tool
search = DuckDuckGoSearchRun()
search_tool = Tool(
    name="search_tool",
    description="Use this tool to search the web using DuckDuckGo. Provide relevant keywords or queries to retrieve up-to-date information.",
    func=search.run)

wikipedia = WikipediaQueryRun(api_wrapper=WikipediaAPIWrapper())
wikipedia_tool = Tool(
    name="wikipedia_tool",
    description="Use this tool to search Wikipedia for summaries of topics. Provide a topic name to retrieve relevant information.",
    func=wikipedia.run)

stackexchange = StackExchangeAPIWrapper()
stackexchange_tool = Tool(
    name="stackexchange_tool",
    description="A StackExchange API wrapper tool. Use this to query StackExchange for information. Input should be a valid query string. The tool will return relevant results from StackExchange sites.",
    func=stackexchange.run)

researcher_tools = [search_tool, wikipedia_tool, stackexchange_tool]