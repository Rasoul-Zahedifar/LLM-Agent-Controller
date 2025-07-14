# 🧠 LLM-Agent-Controller — Execution Tools and Capabilities

<div align="justify">
This document describes the tools for Retriever Agent used within the system and its capabilities.
</div>

---

## 🔹 Agent 4: `Retriever Agent`

**Primary Role:** <div align="justify">
The Retriever Agent efficiently fetches relevant information from external resources provided by the user by leveraging the Retrieval-Augmented Generation (RAG) technique. It identifies and retrieves precise data snippets that assist in answering the user's query.
</div>

**Prompt:** <div align="justify">
```text
You are the retriever Agent, responsible for fetching information from external knowledge databases such as PDFs or URLs. You have access to the following tools:
{retriever_tools}.
```
</div>

---

### 🛠 Tools Used by This Agent:

#### 1. `Retriever Tool`

- **Type:** LangChain Built-in Tool

- **Purpose:** <div align="justify">
To fetch and retrieve specific information from external knowledge sources (PDFs or URLs) using RAG techniques.
</div>

- **Discription:** <div align="justify">
You are the Retriever Agent, responsible for fetching information from external knowledge databases such as PDFs or URLs.
Guidelines:

1. Only call retriever_tool when you need external data from a PDF or URL.
2. Action Input must include both:
  - The specific question or topic you need to retrieve from that file
  - The exact filename or URL (e.g., a2.pdf or https://example.com/page)
  (for example, "Detailed explanation about Bode plots from a2.pdf").
3. Observation is the raw content returned by retriever_tool. Include it exactly as given.
4. Final Answer Query that must pass to the planner Include the query, system info, etc.
</div>

- **Function:** retriever_tool_sync(input_str: str) -> str

---

#### 2. `File Reader`

- **Type:** File System Tool

- **Purpose:** <div align="justify">
Reads the contents of a text-based file within the retriever agent's temporary working directory.
</div>

- **Discription:** <div align="justify">
Provides read access to files stored in a sandboxed temporary environment. It is useful for retrieving previously saved code, logs, or documents.
</div>

- **Function:** read_file.run(path: str)

---

#### 3. `Directory Finder`

- **Type:** File System Tool

- **Purpose:** <div align="justify">
Lists all the files and folders available in the current working directory.
</div>

- **Discription:** <div align="justify">
Returns a list of all files the agent can access within the sandboxed environment. Helps the agent understand what resources are available to read or write.
</div>

- **Function:** list_directory.run(path: str = ".")

---