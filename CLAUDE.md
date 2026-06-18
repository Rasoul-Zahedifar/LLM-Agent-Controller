# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

LLM-Agent-Controller (AIDACS) is an educational platform for Control Engineering. It combines:
- A **multi-agent LLM system** for solving control theory problems (the "Controller")
- A **learning management system** with courses, videos, notes, quizzes, forums, and teacher/student roles
- A **floating chatbot** for contextual in-app assistance

Stack: Python 3.11 + FastAPI + LangGraph (backend), React 19 + Vite (frontend), SQLite + ChromaDB.

---

## Commands

### Backend
```bash
# From repo root — activate venv first
.venv\Scripts\activate            # Windows
source .venv/bin/activate         # Linux

cd backend
python -m uvicorn main:app --port 8000 --reload
```

### Frontend
```bash
cd frontend
npm install       # first time only
npm run dev       # http://localhost:5173
npm run build
npm run lint
```

### Environment Variables
Create a `.env` file inside `backend/` (or repo root):
```
OPENAI_API_KEY=...
DEEPSEEK_API_KEY=...           # for DeepSeek models
CLAUDE_API_KEY=...             # for Anthropic Claude models
CORS_ORIGINS=http://localhost:5173
BACKEND_URL=http://localhost:8000
```

---

## Architecture

### Backend layout (`backend/`)

```
main.py                  FastAPI app; mounts routers, initialises ChromaDB on startup
routers/                 One file per feature area (controller, chatbot, login, forum, etc.)
common/
  config/
    constants.py         ALL shared constants: tool names, agent names, DB paths, prompts map
    config.py            LangGraph State class, global LLM config dict, verbose_writer
    variables.py         Global mutable state shared between graph nodes (flags, stores)
  utils/
    auth.py              JWT auth (HS256); get_current_active_user FastAPI dependency
    database.py          SQLAlchemy engine + get_db() dependency; DB at db/app.db
    make_llm.py          LLM factory with provider switching (openai/deepseek/anthropic)
    controller.py        Orchestrates the graph: handle_user_test → run_graph → extract response
models/
  models.py              SQLAlchemy ORM models (User, UserPreference, UISettings, ChatMessage, etc.)
  schemas.py             Pydantic request/response schemas
db/
  sessions.py            Session CRUD in user.sessions JSON column; ConversationBufferMemory
  education_store.py     ChromaDB wrapper for semantic search over course content
  education_loader.py    Populates ChromaDB from JSON content files + SQLite on startup
  custom_chat_history.py LangChain ChatMessageHistory backed by ChatMessage table
backend/                 The multi-agent graph package (note: nested inside backend/)
  agents/                One agent class per role (_OrchestratorAgent, _ControllerAgent, etc.)
  graph/
    _make_graph.py       Builds two LangGraph StateGraphs: supervisor_graph and teacher_graph
    *_node.py            Node functions wired into the graphs
  tools/                 Tool implementations (REPL, retriever, planner, critic, etc.)
  parser/                _SubtitleParser.py (VTT parsing), _ControlParser.py
services/
  openai_client.py       Thin wrapper for structured OpenAI completions (parse_llm_response)
  openai_LLM.py          Direct OpenAI API calls
```

### Key data flow (Controller / multi-agent)

1. `POST /api/controller/sessions/messages` → `routers/controller.py`
2. Loads user's `UserPreference` (LLM model, temperature, mode)
3. Calls `handle_user_test()` in `common/utils/controller.py`
4. RAG: `get_context_for_query()` searches ChromaDB (`db/education_store.py`) and prepends context
5. `run_graph()` invokes `supervisor_graph` (result-only) or `teacher_graph` (teaching mode)
6. Graph nodes: **orchestrator → controller → END** (supervisor); or **orchestrator → teacher/controller → END** (teacher)
7. Response extracted from messages with priority: `controller` node first, then `orchestrator`
8. Saved to session `message_list` + `ConversationBufferMemory` → `ChatMessage` table

### Two LangGraph graphs (`backend/backend/graph/_make_graph.py`)

| Graph | Mode | Nodes |
|---|---|---|
| `supervisor_graph` | `RESULT-ONLY` | orchestrator → controller |
| `teacher_graph` | `TEACHING` | orchestrator → teacher OR controller |

Both use `MemorySaver` checkpointer with `thread_id = f"thread_{session_id}"`.

### LLM Factory (`common/utils/make_llm.py`)

`get_llm_from_context(context)` selects provider from `context["llm_provider"]`:
- `openai` → `ChatOpenAI` with `OPENAI_API_KEY`
- `deepseek` → `ChatOpenAI` pointed at DeepSeek base URL with `DEEPSEEK_API_KEY`
- `anthropic` → `ChatOpenAI` pointed at Anthropic base URL with `CLAUDE_API_KEY`

The global `llm` singleton (module-level) uses the active config from `common/config/config.py`.

### Session storage

Sessions are stored as JSON in `users.sessions` column (SQLite). Each session has:
- `message_list` — full conversation history shown to frontend
- `learning_graph` — ReactFlow graph nodes/edges for TEACHING mode
- `active_node_id` — current learning step
- `node_materials` — per-node cached teaching material
- `uploaded_files` — file metadata (local path, OpenAI file ID, sent_to_llm flag)

Conversation memory (`ConversationBufferMemory`) is backed by `ChatMessage` table, keyed on `(username, session_id, mode)`.

### Education RAG (ChromaDB)

- Collection: `education_content` in `db/chroma_education/`
- Embedding model: `BAAI/bge-small-en-v1.5` (SentenceTransformer)
- Populated on startup from JSON content files (`frontend/public/content/*.json`) + SQLite content table
- `get_context_for_query(query)` returns formatted text block prepended to LLM input

### Floating Chatbot vs Controller

These are **two separate LLM paths**:
- **FloatingChatBot** (`POST /api/chat`): Simple page-aware assistant using a single `ChatPromptTemplate` chain — streaming SSE, no graph. Reads user context from DB to personalise responses.
- **Controller** (`PUT /api/controller/sessions/messages`): Full multi-agent LangGraph pipeline for solving control engineering problems.

### Frontend layout (`frontend/src/`)

```
App.jsx              Router; ProtectedRoute / TeacherProtectedRoute guards
PageDataContext.jsx  React context injecting current page data into FloatingChatBot
constants/
  constants.js       API_BASE_URL, ROUTES, STORAGE_KEYS, COURSE_FILES, VIDEO_URLS, LLM_MODELS
api/                 Axios API client functions
components/
  controller/        Chat UI, session sidebar, LLM settings panel, file upload, paint tool
  education/         Course list, notes, question bank, quiz, video, comprehensive views
  layout/
    FloatingChatBot/ Draggable/resizable chatbot overlay (uses /api/chat streaming)
    DeltaLearningPath/ Structured learning journey shell with sidebar + content area
    TeacherStudent/  Teacher course management + student course workspace
    ContentCreation/ Rich content editor
    Notifications/   Notification centre + forum discussion
    Profile/         User profile page
  flashcards/        Topic selector + carousel
  onboarding/        Multi-step onboarding flow
  avatar/            3D avatar renderer (Three.js)
  common/            Shared components (RouteTracker, etc.)
```

Auth tokens stored in `localStorage` under key `token`. User profile under `userProfile`.

### Admin panel

Separate admin login (`admin_token` in localStorage). Routes under `/admin/*` protected by `AdminProtectedRoute`. Admin router: `routers/admin.py`.

---

## Adding a new lesson / course

1. Add a JSON content file to `frontend/public/content/<slug>.json`
2. Add the slug to `COURSE_FILES` and `TITLES` in `frontend/src/constants/constants.js`
3. Add a video import and entry in `VIDEO_URLS` in the same file
4. Add the slug to `LESSON_TITLES` and `LEARNING_PATHS` in `backend/common/config/constants.py`
5. The ChromaDB store will be repopulated on next server startup (when collection is empty) or call `rebuild_store()` in `db/education_loader.py`

## Adding a new API route

Create a router file in `backend/routers/`, add it to `main.py` with `app.include_router(...)`.

## LLM / Agent changes

- Agent prompts live in `backend/common/prompts/` (not in each agent file)
- Agent node functions are in `backend/backend/graph/*_node.py`
- To add a new node/agent, add it to `_make_graph.py` and wire the edges; update `AGENT_NAMES` and `SUPERVISOR_MEMBERS` in `constants.py` if needed
- `variables.py` holds global mutable flags shared between nodes — prefer passing state through LangGraph `State` instead when possible
