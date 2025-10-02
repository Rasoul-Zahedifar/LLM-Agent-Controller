# Project Structure

```
LLM-AGENT-CONTROLLER-V2
├── .venv/
├── backend/
│ ├── agents/
│ │ ├── pycache/
│ │ ├── init.py
│ │ ├── _CommunicatorAgent.py
│ │ ├── _ControllerAgent.py
│ │ ├── _CriticAgent.py
│ │ ├── _DebuggerAgent.py
│ │ ├── _MemoryAgent.py
│ │ ├── _PlannerAgent.py
│ │ ├── _ReasonerAgent.py
│ │ ├── _ResearcherAgent.py
│ │ ├── _RetrieverAgent.py
│ │ └── _Supervisor.py
│ 
│ ├── config/
│ │ ├── pycache/
│ │ ├── init.py
│ │ ├── agents.yaml
│ │ ├── config.py
│ │ └── variables.py
│
│ ├── graph/
│ │ ├── pycache/
│ │ ├── init.py
│ │ ├── _communicator_node.py
│ │ ├── _controller_node.py
│ │ ├── _critic_node.py
│ │ ├── _debugger_node.py
│ │ ├── _make_graph.py
│ │ ├── _memory_node.py
│ │ ├── _planner_node.py
│ │ ├── _reasoner_node.py
│ │ ├── _researcher_node.py
│ └── _retriever_node.py
│
│ ├── parser/
│ │ ├── pycache/
│ │ ├── init.py
│ │ └── _ControllerParser.py
│
│ ├── tools/
│ │ ├── pycache/
│ │ ├── init.py
│ │ ├── _CommunicatorTool.py
│ │ ├── _ControllerTool.py
│ │ ├── _CriticTool.py
│ │ ├── _DebuggerTool.py
│ │ ├── _MemoryTool.py
│ │ ├── _PlannerTool.py
│ │ ├── _ReasonerTool.py
│ │ ├── _ResearcherTool.py
│ └── _RetrieverTool.py
│
│ ├── .env
│ └── app.py
│
├── frontend/
│   ├── node_modules/
│   ├── public/
│   │   ├── assets/
│   │   └── content/
│   ├── src/
│   │   ├── assets/
│   │   │   ├── static/
│   │   │   └── style/
│   │   └── components/
│   │       ├── CourseMaterial.jsx
│   │       ├── EducationCourses.jsx
│   │       ├── FlashCardCarousel.jsx
│   │       ├── FlashCardTopics.jsx
│   │       └── Home.jsx
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── eslint.config.js
│   ├── index.html
│   ├── package-lock.json
│   ├── package.json
│   └── vite.config.js
├── .gitignore
├── requirements.txt
└── run.py
```
