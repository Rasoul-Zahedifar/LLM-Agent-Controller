# backend/backend/agents/_Supervisor.py

from langgraph.graph import MessagesState
from langchain_core.language_models.chat_models import BaseChatModel
from langgraph.types import Command
from langchain_core.messages import FunctionMessage
from common.utils.make_llm import llm
import common.config.variables as var
from typing import Literal, TypedDict
from common.prompts.prompt import SUPERVISOR_PROMPT, NODE_MSG_SUPERVISOR
from common.config.constants import AGENT_NAMES, SUPERVISOR_MEMBERS, MSG_NODE_SUPERVISOR

agents_dict = {}
agent_names = AGENT_NAMES

for name in agent_names:
    tools_var = f"{name}_tools"
    prefix_var = f"{name}_prefix"
    tools = globals().get(tools_var, [])
    tools_list = [{"name": tool.name, "description": tool.description} for tool in tools]
    agents_dict[f"{name}_agent"] = {
        "tools": tools_list,
        "prefix": globals().get(prefix_var, None)
    }

supervisor_members = SUPERVISOR_MEMBERS

tools_name = "\n".join(
    f"- {member} has access to: {', '.join(tool['name'] for tool in agents_dict[f'{member}_agent']['tools']) if agents_dict[f'{member}_agent']['tools'] else 'No tools'}"
    for member in supervisor_members
)
SUPERVISOR_PROMPT = SUPERVISOR_PROMPT.format(supervisor_members=supervisor_members, tools_name=tools_name)

class State(MessagesState):
    next: str

def make_node(llm: BaseChatModel, members: list[str], prompt = " ") -> str:

    system_prompt = " " + prompt

    def node(state: State):
        """An LLM-based router."""
        if not state['messages'][-1].name:
          goto = "memory"
          var.store_memory_flag = False
        else:
          msg = NODE_MSG_SUPERVISOR
          messages = [
              {"role": "system", "content": system_prompt}] + [MSG_NODE_SUPERVISOR.format(msg=msg, input_query=state["messages"][0].content, last_msg=state["messages"][-1].content[0])]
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

supervisor_node = make_node(llm, supervisor_members, SUPERVISOR_PROMPT)