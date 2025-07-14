# 🧠 LLM-Agent-Controller — Execution Tools and Capabilities

<div align="justify">
This document describes the tools for Critic Agent used within the system and its capabilities.
</div>

---

## 🔹 Agent 5: `Critic Agent`

**Primary Role:** <div align="justify">
The Critic Agent serves as a semantic verifier. It checks whether the generated output aligns with the original input by comparing their semantic representations using embedding-based cosine similarity. Its goal is to ensure the coherence, accuracy, and relevance of the output before finalizing it or routing it to another agent.
</div>

**Prompt:** <div align="justify">
```text
You are the critic agent. You should verify whether the output result aligns with the input query or not. You have access to the following tool:
{critic_tools}.
```
</div>

---

### 🛠 Tools Used by This Agent:

#### 1. `Critic Tool`

- **Type:** Embedding-based Evaluation Tool

- **Purpose:** <div align="justify">
Validates the semantic alignment between a user's input and the system-generated output using embedding similarity.
</div>

- **Discription:** <div align="justify">
Validates whether the generated output aligns with the given input using semantic similarity analysis.
Use the following format to verify the output result:
    Question: the input user query and output result you must verify their alignment.
    Thought: you should always think about what to do.
    Action: the action to take, should be critic_tool.
    Action Input: It must be 'input query. + output result'.
    Observation: the result of the action.
    ... (this Thought/Action/Action Input/Observation can repeat N times).
    Thought: I now know the final answer.
    Final Answer: the final answer to the original input question.
</div>

- **Function:** CriticTool()._run(combined_input: str) -> str

---