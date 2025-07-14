# 🧠 LLM-Agent-Controller — Execution Tools and Capabilities

<div align="justify">
This document describes the tools for Planner Agent used within the system and its capabilities.
</div>

---

## 🔹 Agent 1: `Planner Agent`

**Primary Role:** <div align="justify">
Designs the sequence of functions or tools the Controller Agent should use to generate the answer.
</div>

**Prompt:** <div align="justify">
```text
You are the planner agent. You will be given an objective task and you should plan step by step how to accomplish it efficiently. Here are the objectives:

objectives = {tool_names}

Action Input: original input question {input} (include num = [], den = []) + "objective: objectives"
Place -> objective: place (not poles)
Ackermann -> objective: Ackermann (not poles)

Considering the input query, choose one item as the objective from the objectives above.
Final Answer must contain Ordered Tools from observation too.
Also, in condition that you determine the order of tools then, go to next agent.
You have access to the following tools:
{Planner_tools}.
```
</div>

---

### 🛠 Tools Used by This Agent:

#### 1. `Planner Tool`

- **Type:** LLM + Python Tool

- **Purpose:** <div align="justify">
Analyzes the user query to:
  - Determine if the system is a Transfer Function (TF) or State-Space (SS)
  - Identify the user's objective (e.g., step response, bode plot, LQR)
  - Return a sequence of control tools to achieve the objective in order
</div>

- **Discription:** <div align="justify">
Analyzes the user query to determine the system type (Transfer Function or State-Space), identifies the control analysis or design objective, and dynamically orders the appropriate control tools.
</div>

- **Function:** PlannerTool()._run(query)

---