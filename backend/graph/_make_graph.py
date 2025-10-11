
from langgraph.graph import StateGraph, MessagesState, START, END
from agents._Supervisor import State
from langgraph.checkpoint.memory import MemorySaver
from graph._communicator_node import communicator_node
from graph._controller_node import controller_node
from graph._critic_node import critic_node
from graph._debugger_node import debugger_node
from graph._memory_node import memory_node
from graph._planner_node import planner_node
from graph._reasoner_node import reasoner_node
from graph._researcher_node import researcher_node
from graph._retriever_node import retriever_node
from agents._Supervisor import supervisor_node

supervisor_builder = StateGraph(State)
# supervisor_builder.add_node("supervisor", supervisor_node)
supervisor_builder.add_node("planner", planner_node)
# supervisor_builder.add_node("reasoner", reasoner_node)
# supervisor_builder.add_node("researcher", researcher_node)
# supervisor_builder.add_node("retriever", retriever_node)
supervisor_builder.add_node("controller", controller_node)
# supervisor_builder.add_node("debugger", debugger_node)
# supervisor_builder.add_node("critic", critic_node)
# supervisor_builder.add_node("memory", memory_node)
# supervisor_builder.add_node("communicator", communicator_node)

# supervisor_builder.add_edge(START, "supervisor")
supervisor_builder.add_edge(START, "planner")
supervisor_builder.add_edge("planner", "controller")
# supervisor_builder.add_edge("reasoner", "planner")
# supervisor_builder.add_edge("researcher", "planner")
# supervisor_builder.add_edge("retriever", "planner")
# supervisor_builder.add_edge("debugger", "controller")
# supervisor_builder.add_edge("communicator", END)
supervisor_builder.add_edge("controller", END)
# supervisor_builder.add_edge("memory", END)

supervisor_graph = supervisor_builder.compile(checkpointer=MemorySaver())
# display(IPyImage(supervisor_graph.get_graph().draw_mermaid_png(draw_method=MermaidDrawMethod.API)))