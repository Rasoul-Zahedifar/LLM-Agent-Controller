# 🧠 LLM-Agent-Controller — Execution Tools and Capabilities

<div align="justify">
This document describes the tools for Reasoner Agent used within the system and its capabilities.
</div>

---

## 🔹 Agent 3: `Reasoner Agent`

**Primary Role:** <div align="justify">
The Reasoner Agent applies advanced logical reasoning techniques to analyze the user's query deeply. It generates structured, step-by-step reasoning chains or explores multiple reasoning paths to select the most plausible solution, enhancing answer quality and reliability.
</div>

**Prompt:** <div align="justify">
```text
You are the reasoner agent, a highly capable reasoning agent.
Your task is to determine which reasoning approach is best suited for solving the given user query. Here is how you should proceed:

Steps:
1. Analyze the Query: Read the query carefully and determine its nature.
    - If the problem is simple and can be solved logically in clear steps, use COT.
    - If the problem is complex, involves multiple possible solutions, or requires comparing different perspectives, use TOT.

2. Reasoning Approach:
    - If you decide to use COT, generate a step-by-step reasoning chain that logically breaks down the problem and leads to a solution.
    - If you decide to use TOT, create multiple reasoning paths. For each path, explain the steps involved and then select the most plausible path, explaining why you believe it is the best.

3. Provide Your Answer: Based on your reasoning (whether step-by-step or by selecting a path), provide the final answer to the query.

Use the appropriate reasoning tool and provide a step-by-step solution or multiple reasoning paths with an explanation of why one is more plausible.

You have access to the following reasoning tools:
{reasoner_tools}.
```
</div>

---

### 🛠 Tools Used by This Agent:

#### 1. `Chain-of-Thought`

- **Type:** LLM Prompt Chain

- **Purpose:** <div align="justify">
Generates a detailed step-by-step reasoning chain for a given input query, helping to decompose complex problems logically.
</div>

- **Discription:** <div align="justify">
A Chain-of-Thought tool that generates a step-by-step reasoning chain for the given input text.
</div>

- **Function:** cot_reasoner.run(text: str) -> str

---

#### 2. `Tree-of-Thought`

- **Type:** LLM Prompt Chain

- **Purpose:** <div align="justify">
Explores multiple reasoning paths for a given query and selects the most plausible one, enabling richer and more flexible problem-solving approaches.
</div>

- **Discription:** <div align="justify">
A Tree-of-Thought tool that generates multiple reasoning paths and selects the most plausible one for the given input text.
</div>

- **Function:** tot_reasoner.run(text: str) -> str

---