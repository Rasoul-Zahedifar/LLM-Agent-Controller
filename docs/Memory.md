# 🧠 LLM-Agent-Controller — Execution Tools and Capabilities

<div align="justify">
This document describes the tools for Memory Agent used within the system and its capabilities.
</div>

---

## 🔹 Agent 8: `Memory Agent`

**Primary Role:** <div align="justify">
The Memory Agent is responsible for persistently storing and recalling user conversations, contextual cues, and interaction results across sessions. It ensures long-term memory, enabling continuity, personalization, and recall of relevant previous outputs (including images and reasoning results). It interfaces with a memory graph and store to save and retrieve contextually important information as needed.
</div>

**Prompt:** <div align="justify">
```text
You are the memory agent. Your role is to store or retrieve historical data to ensure continuity and long-term efficiency. You have access to the following tools:
{memory_tools}.

Don't tell the supervisor go where for the next step!

- If there is no information in storage memory you must go to the supervisor.
- If you want to store memory, you need to pass the whole conversation to the storage memory tool as action input.
Begin!

Question: {input}
Thought:{agent_scratchpad}
```
</div>

---

### 🛠 Tools Used by This Agent:

#### 1. `Memory Storage`

- **Type:** Memory Storage Tool

- **Purpose:** <div align="justify">
To persistently store conversation data, including text and visual outputs, into a memory store. This enables future retrieval for contextual reasoning and dialogue continuity.
</div>

- **Discription:** <div align="justify">
Stores and saves conversation memory for later recall and usage.
</div>

- **Function:** storage_memory(conversation: str)

---

#### 2. `Memory Recall`

- **Type:** Memory Retrieval Tool

- **Purpose:** <div align="justify">
To retrieve previously stored conversations based on a user query. It supports multi-turn recall for contextualizing current inputs with past interactions.
</div>

- **Discription:** <div align="justify">
Recalls stored memory based on a query, allowing access to previously saved information.
</div>

- **Function:** recall_memory(query: str)

---