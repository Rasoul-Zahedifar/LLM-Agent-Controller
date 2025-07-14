# 🧠 LLM-Agent-Controller — Execution Tools and Capabilities

<div align="justify">
This document describes the tools for Communicator Agent used within the system and its capabilities.
</div>

---

## 🔹 Agent 7: `Communicator Agent`

**Primary Role:** <div align="justify">
The Communicator Agent is responsible for facilitating multimodal communication between the user and the system. It can escalate complex or ambiguous situations to a human operator, generate audio responses via text-to-speech, convert session logs into PDF reports, and translate outputs into different languages. It acts as the bridge between AI-generated output and human understanding, offering accessibility, localization, and human-in-the-loop escalation capabilities.
</div>

**Prompt:** <div align="justify">
```text
You are the communicator agent. Your role is to convert the output result into the favorite format of the user (pdf, speech, translate) determined in the input query.
You have access to the following tools:
{communicator_tools}.
```
</div>

---

### 🛠 Tools Used by This Agent:

#### 1. `Human-in-the-loop`

- **Type:** Escalation Tool

- **Purpose:** <div align="justify">
Enables the agent to communicate with a human operator in cases where automated processing is insufficient, ambiguous, or sensitive to user intent.
</div>

- **Discription:** <div align="justify">
Use this tool to communicate with a human operator for guidance or additional input.
</div>

- **Function:** load_tools(["human"])[0].run()

---

#### 2. `Text-to-PDF`

- **Type:** Report Generation Tool

- **Purpose:** <div align="justify">
Converts textual session logs or user data into a structured PDF document.
</div>

- **Discription:** <div align="justify">
Converts provided text into a PDF file write all the messages into pdf.
</div>

- **Function:** text_to_pdf(text: str, filename: str = "result.pdf")

---

#### 3. `Translator`

- **Type:** Language Translation Tool

- **Purpose:** <div align="justify">
Translates text results or logs from one language to another for international users.
</div>

- **Discription:** <div align="justify">
Translates text from one language to another. It needs the abreviation form of the language name. only give the values, without keys, in the order of text, src_lang, tgt_lang.
</div>

- **Function:** translate_text(text: str, src_lang: str, tgt_lang: str) -> Dict

---

#### 4. `Text-to-Speech`

- **Type:** Accessibility Tool

- **Purpose:** <div align="justify">
Converts textual responses into spoken audio for improved accessibility or voice-based feedback.
</div>

- **Discription:** <div align="justify">
Converts text into speech and returns the audio file path.
</div>

- **Function:** TextToSpeech()._run(text: str, filename: str = "result") -> Dict

---