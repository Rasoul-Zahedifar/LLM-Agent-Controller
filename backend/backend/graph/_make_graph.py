# backend/backend/graph/_make_graph.py

from common.config.config import State
from langgraph.graph import StateGraph, START, END
from langgraph.checkpoint.memory import MemorySaver
from backend.graph._controller_node import controller_node
from backend.graph._planner_node import planner_node
from backend.graph._orchestrator_node import orchestrator_node

supervisor_builder = StateGraph(State)
supervisor_builder.add_node("orchestrator", orchestrator_node)
supervisor_builder.add_node("planner", planner_node)
supervisor_builder.add_node("controller", controller_node)

supervisor_builder.add_edge(START, "orchestrator")
supervisor_builder.add_edge("orchestrator", END)
supervisor_builder.add_edge("orchestrator", "planner")
supervisor_builder.add_edge("planner", "controller")
supervisor_builder.add_edge("controller", END)

supervisor_graph = supervisor_builder.compile(checkpointer=MemorySaver())
# display(IPyImage(supervisor_graph.get_graph().draw_mermaid_png(draw_method=MermaidDrawMethod.API)))