
from langgraph.graph import MessagesState
from langchain_core.language_models.chat_models import BaseChatModel
from langgraph.types import Command
from langchain_core.messages import FunctionMessage
from langchain_openai import ChatOpenAI
import config.variables as var
from agents._RetrieverAgent import retriever_agent

llm = ChatOpenAI(model='gpt-3.5-turbo', openai_api_key=var.api_key)

agents_dict = {}
agent_names = [
    "planner", "controller", "critic", "memory",
    "researcher", "reasoner", "retriever",
    "communicator", "debugger"
]

for name in agent_names:
    tools_var = f"{name}_tools"
    prefix_var = f"{name}_prefix"
    tools = globals().get(tools_var, [])
    tools_list = [{"name": tool.name, "description": tool.description} for tool in tools]
    agents_dict[f"{name}_agent"] = {
        "tools": tools_list,
        "prefix": globals().get(prefix_var, None)
    }

supervisor_members = ["planner", "reasoner", "researcher", "retriever", "memory"]

supervisor_prompt = f"""You are the supervisor of a team of agents. You have the following agents as the members of your team:

{', '.join(supervisor_members)}

Each agent has access to the following tools:
""" + "\n".join(
    f"- {member} has access to: {', '.join(tool['name'] for tool in agents_dict[f'{member}_agent']['tools']) if agents_dict[f'{member}_agent']['tools'] else 'No tools'}"
    for member in supervisor_members
) + """

### Your Role:
As the supervisor, you are responsible for:
- Overseeing all agents to ensure seamless operations.
- Ensuring alignment between user objectives and execution strategies.
- Maintaining coordination between decision-making, execution, and support functions.
- Monitoring performance, resolving conflicts, and optimizing workflows.
- Providing high-level guidance to maintain efficiency and accuracy.

Hints:
    Always call Planner at first to plan the order of the actions.
    do not call Researcher.
    Only call Reasoner if you are asked to reason to answer the question.
    Only call Retriever if you are asked to provide you with external knowledge database to retrieve information from.

Your role is essential in maintaining order, efficiency, and strategic coherence across the system."""

class State(MessagesState):
    next: str

from typing import Literal, TypedDict, get_type_hints
from typing_extensions import Annotated
from types import new_class

def make_node(llm: BaseChatModel, members: list[str], prompt = " ") -> str:

    system_prompt = " " + prompt

    def node(state: State):
        """An LLM-based router."""

        if not state['messages'][-1].name:
          goto = "memory"
          var.store_memory_flag = False
        else:
          msg = """Check the prompt for keywords:
                  - If it contains "research", route to the researcher.
                  - If it contains "retriever", route to the retriever.
                  - If it contains "reason", route to the reasoner."""
          messages = [
              {"role": "system", "content": system_prompt}] + [msg + "\nHere is the user query:\n" + state["messages"][0].content + "\nand here is the memory data recall:\n" + state["messages"][-1].content[0]]
          # Router = TypedDict("Router", {"next": Literal["planner", "reasoner", "researcher", "retriever"]})
          Router = TypedDict("Router", {"next": Literal["planner", "retriever"]})
          # response = llm.with_structured_output(Router).invoke(messages)
          # goto = response["next"]
        #   var.file_path = "uploaded_files/Sys_Control"
          var.store_memory_flag = True
          if not (var.file_path == ""):
            goto = "retriever"
          else:
            goto = "planner"

        return Command(
            update={"messages": [FunctionMessage(content=["", ""], name="supervisor")], "next": goto},
            goto=goto
        )

    return node


supervisor_node = make_node(llm, supervisor_members, supervisor_prompt)