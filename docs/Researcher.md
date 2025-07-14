# 🧠 LLM-Agent-Controller — Execution Tools and Capabilities

<div align="justify">
This document describes the tools for Researcher Agent used within the system and its capabilities.
</div>

---

## 🔹 Agent 2: `Researcher Agent`

**Primary Role:** <div align="justify">
The Researcher Agent is responsible for searching the internet to find relevant, up-to-date information related to the user’s query by leveraging multiple external tools such as web search, Wikipedia, and StackExchange.
</div>

**Prompt:** <div align="justify">
```text
You are the researcher agent. You have access to the following tools:
{researcher_tools}.
Use the tools strategically to gather accurate, up-to-date, and well-sourced information from the external resources.

Begin!

Question: {input}
Thought:{agent_scratchpad}
```
</div>

---

### 🛠 Tools Used by This Agent:

#### 1. `Search`

- **Type:** External API (DuckDuckGo Search)

- **Purpose:** <div align="justify">
To perform broad web searches to retrieve up-to-date information from across the internet relevant to the user's query.
</div>

- **Discription:** <div align="justify">
Use this tool to search the web using DuckDuckGo. Provide relevant keywords or queries to retrieve up-to-date information.
</div>

- **Function:** search.run(query: str) -> List[SearchResult]

---

#### 2. `Wikipedia`

- **Type:** External API (Wikipedia)

- **Purpose:** <div align="justify">
To retrieve concise summaries and detailed information about specific topics from Wikipedia.
</div>

- **Discription:** <div align="justify">
Use this tool to search Wikipedia for summaries of topics. Provide a topic name to retrieve relevant information.
</div>

- **Function:** wikipedia.run(topic: str) -> str

---

#### 3. `Stack Exchange`

- **Type:** External API (StackExchange API)

- **Purpose:** <div align="justify">
To search for technical and community-generated knowledge from StackExchange sites relevant to the user's query.
</div>

- **Discription:** <div align="justify">
A StackExchange API wrapper tool. Use this to query StackExchange for information. Input should be a valid query string. The tool will return relevant results from StackExchange sites.
</div>

- **Function:** stackexchange.run(query: str) -> List[Answer]

---