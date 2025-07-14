# 🧠 LLM-Agent-Controller — Execution Tools and Capabilities

<div align="justify">
This document describes the tools for Debugger Agent used within the system and its capabilities.
</div>

---

## 🔹 Agent 6: `Debugger Agent`

**Primary Role:** <div align="justify">
The Debugger Agent is responsible for analyzing Python error messages, categorizing the type of error, and offering specific, actionable hints to fix the issue. It is designed to help identify issues in code execution and guide the repair process by pairing semantic error classification with code-testing tools.
</div>

**Prompt:** <div align="justify">
```text
You are the debugger agent, responsible for detecting errors and providing solutions to resolve them.
For this purpose, you have access to the following tools:
{debugger_tools}.
```
</div>

---

### 🛠 Tools Used by This Agent:

#### 1. `Error Analysis`

- **Type:** Error Diagnostic Tool

- **Purpose:** <div align="justify">
To analyze textual Python error explanations, categorize the type of issue, and provide human-readable guidance on how to resolve it.
</div>

- **Discription:** <div align="justify">
A tool that analyzes Python error explanations, categorizes them, and provides detailed insights along with hints on how to resolve the issues. It identifies common error types such as Syntax Errors, Type Errors, Input Errors, and Attribute Errors, offering guidance for debugging and correction.
</div>

- **Function:** ErrorAnalysisTool()._run(error_explanation: str) -> Dict[str, str>

---

#### 2. `Python-REPL`

- **Type:** Code Execution Tool

- **Purpose:** <div align="justify">
To run Python code in a sandboxed REPL environment for real-time debugging, validation, or testing of code changes.
</div>

- **Discription:** <div align="justify">
Executes Python code in a REPL environment and returns the output.
</div>

- **Function:** python_repl.run(code: str) -> str

---

**Typical Flow:** <div align="justify">
1. Receive a Python error explanation from a failing execution or user complaint.
2. Use `error_analysis_tool` to classify and understand the error.
3. Suggest a correction with a hint and optionally modify the code.
4. Use `repl_tool` to test the fix and confirm that the code executes without errors.
5. Return a final answer with improved code and assurance of successful execution.
</div>
---