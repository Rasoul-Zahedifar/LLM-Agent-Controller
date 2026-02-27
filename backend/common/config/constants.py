# backend/common/config/constants.py
"""
Centralized constants for the backend application.
All constants are organized by category for better maintainability.
"""

import os
import re
import control

# ============================================================================
# TOOL NAMES AND DESCRIPTIONS
# ============================================================================

# Human Interaction Tools
HUMAN_TOOL_NAME = "human_tool"
HUMAN_TOOL_DESCRIPTION = "Use this tool to communicate with a human operator for guidance or additional input."

# Output Format Tools
TEXT_TO_PDF_TOOL_NAME = "text_to_pdf_tool"
TEXT_TO_PDF_TOOL_DESCRIPTION = "Converts provided text into a PDF file write all the messages into pdf."


TRANSLATE_TOOL_NAME = "translate_tool"
TRANSLATE_TOOL_DESCRIPTION = "Translates text from one language to another. It needs the abreviation form of the language name. only give the values, without keys, in the order of text, src_lang, tgt_lang."

# Critic Tools
CRITIC_TOOL_NAME_INIT = "critic_tool"
CRITIC_TOOL_DESCRIPTION_INIT = "A tool for the Critic to validate if the output aligns with the input"
CRITIC_TOOL_NAME = "critic_tool"
CRITIC_TOOL_DESCRIPTION = """Validates whether the generated output aligns with the given input using semantic similarity analysis.

    Use the following format to verify the output result:

    Question: the input user query and output result you must verify their alignment.
    Thought: you should always think about what to do.
    Action: the action to take, should be critic_tool.
    Action Input: It must be '`input query`. + `output result`'.
    Observation: the result of the action.
    ... (this Thought/Action/Action Input/Observation can repeat N times).
    Thought: I now know the final answer.
    Final Answer: the final answer to the original input question.
    """
CRITIC_TOOL_THRESHOLD = 0.2

# Error Analysis and REPL Tools
ERRORANALYSIS_TOOL_NAME = "error_analysis_tool"
ERRORANALYSIS_TOOL_DESCRIPTION = "Analyzes Python error explanations based on the error category, provide details and hints on how to solve them."
REPL_TOOL_NAME = "repl_tool"
REPL_TOOL_DESCRIPTION = "Executes Python code in a REPL environment and returns the output."
ERROR_ANALYSIS_TOOL_NAME = "error_analysis_tool"
ERROR_ANALYSIS_TOOL_DESCRIPTION = "A tool that analyzes Python error explanations, categorizes them, and provides detailed insights along with hints on how to resolve the issues. It identifies common error types such as Syntax Errors, Type Errors, Input Errors, and Attribute Errors, offering guidance for debugging and correction."

# Memory Tools
STORAGE_TOOL_NAME = "storage_memory_tool"
STORAGE_TOOL__DESCRIPTION = "Stores and saves conversation memory for later recall and usage."
RECALL_TOOL_NAME = "recall_memory_tool"
RECALL_TOOL_DESCRIPTION = "Recalls stored memory based on a query, allowing access to previously saved information."
RECALL_MEMORY_LLM_INVOKE = "Is this text related to this query for sure (be strict)? (just yes or no)\n  text: {recall_conv}\n  query: {query}"
RECALL_SCORE = 0.6

# Planning Tools
PLANNERTOOL_NAME = "planner_tool"
PLANNERTOOL__DESCRIPTION = "Planning the order of the tools being used by the controller agent based on the user query"

# Reasoning Tools
COT_TOOL_NAME = "cot_tool"
COT_TOOL_DESCRIPTION = "A Chain-of-Thought tool that generates a step-by-step reasoning chain for the given input text."
TOT_TOOL_NAME = "tot_tool"
TOT_TOOL_DESCRIPTION = "A Tree-of-Thought tool that generates multiple reasoning paths and selects the most plausible one for the given input text."

# Search Tools
SEARCH_TOOL_NAME = "search_tool"
SEARCH_TOOL_DESCRIPTION = "Use this tool to search the web using DuckDuckGo. Provide relevant keywords or queries to retrieve up-to-date information."
WIKIPEDIA_TOOL_NAME = "wikipedia_tool"
WIKIPEDIA_TOOL_DESCRIPTION = "Use this tool to search Wikipedia for summaries of topics. Provide a topic name to retrieve relevant information."
STACKEXCHANGE_TOOL_NAME = "stackexchange_tool"
STACKEXCHANGE_TOOL_DESCRIPTION = "A StackExchange API wrapper tool. Use this to query StackExchange for information. Input should be a valid query string. The tool will return relevant results from StackExchange sites."

# Retriever Tools
RETRIEVER_TOOL_NAME = "retriever_tool"
RETRIEVER_TOOL_DESCRIPTION = """
      description = You are the Retriever Agent, responsible for fetching information from external knowledge databases such as PDFs or URLs.

      **Guidelines**:

      1. Only call `retriever_tool` when you need external data from a PDF or URL.
      2. **Action Input** must include both:
        - The **specific** question or topic you need to retrieve from that file
        - The **exact** filename or URL (e.g., `a2.pdf` or `https://example.com/page`)
        (for example, `"Detailed explanation about Bode plots from a2.pdf"`).
      3. **Observation** is the raw content returned by `retriever_tool`. Include it exactly as given.
      4. **Final Answer** Query that must pass to the planner Include the query, system info, etc."""


# ============================================================================
# AGENT CONFIGURATION
# ============================================================================

AGENT_NAMES = [
    "planner", "controller", "critic", "memory",
    "researcher", "reasoner", "retriever",
    "communicator", "debugger", "orchestrator"
]
SUPERVISOR_MEMBERS = ["planner"]
MSG_NODE_SUPERVISOR = "{msg} \nHere is the user query:\n {input_query} \nand here is the memory data recall:\n {last_msg}"

ORCHESTRATOR_NODE_INPUT = "History: {history} \nUser: {user_query}"

TEACHER_NODE_INPUT = "History: {history} \nUser: {user_query}"

# ============================================================================
# NODE INPUT TEMPLATES
# ============================================================================

COMMUNICATOR_NODE_INPUT = """Here is the input query:
    {input_query}

    Also, here is the answer:
    {answer}

    Ask user in human_tool to identify format of output file.
    Convert the answer into the format asked in the user query.
    then,
    if pdf use: text_to_pdf_tool
    if translate use: translate_tool
    """

CONTROLLER_NODE_INPUT = "Here is the input query: {input}\n Use appropriate order of tools to answer the query."

CRITIC_NODE_INPUT = """Here is the input query:
    {input_query}

    And here is the output result:
    {result}

    If you verify the result, pass your confirmation to the memory agent, otherwise pass it to the controller agent to revise its answer.
    """

DEBUGGER_NODE_INPUT = "Here is the message list that lead to the error:\n {input_query} {msg_list}"

MEMORY_NODE_INPUT_1 = "This is the user query: {input_query}\nYou need to only use recall tool memory (not storage tool memory) the previous conversation based on the user query."

MEMORY_NODE_INPUT_2 = "Here is the conversation:\n{input_query} {msg_list}\nwith its final result: {controller_verbose} And the conversation ends here."

PLANNER_NODE_INPUT = "{input_query}"

REASONER_NODE_INPUT = "{input_query}"

RESEARCHER_NODE_INPUT = "{input_query}"

RETRIEVER_NODE_INPUT = "{input_query}"


# ============================================================================
# CHATBOT CONFIGURATION
# ============================================================================

CHATBOT_COMMON_PAGE_SUFFIX = (
    "\nUse this context to guide the user on navigation, features, or issues. "
    "Always be helpful and reference Linear Control Systems where relevant."
)

CHATBOT_PAGE_DESCRIPTIONS = {
    "/": (
        "This is the Home page (components/layout/Home/Home.jsx). It displays three interactive cards:\n"
        "- Flash Cart: Navigates to a page where you can choose from available topics, then access a section with educational flashcards for the selected topic.\n"
        "- LLM-Agent-Controller: Takes you to a page where you can submit linear control system problems, and the program will provide step-by-step solutions, final answers, or generate plots, and more.\n"
        "- Education: Leads to a menu where you can select a control systems topic. Choosing a topic provides access to notes, educational videos, a question bank, quizzes, and other resources to aid in the learning process.\n"
        "Each card animates its text every 3 seconds and can be selected on click to navigate."
    ),
    "/login": "This is the Login page (components/layout/Login.jsx). Users authenticate here to access the application.",
    "/learning": "This is the Delta Learning Path page (components/layout/DeltaLearningPath/DeltaLearningShell.jsx). It provides a structured learning journey with lessons, videos, notes, quizzes, and suggested content.",
    "/controller": "This is the LLM-Agent-Controller page (components/controller/Controller.tsx). Users can submit linear control system problems and receive step-by-step solutions, final answers, plots, and more.",
    "/education": "This is the Education page (components/education/EducationCourses.jsx). It displays available control systems courses that users can select.",
    "/education/course/:slug": "This is the Course Menu page (components/education/CourseMenu.jsx). It shows menu options for a specific course including question bank, notes, quiz, video, and comprehensive course access.",
    "/education/course/:slug/question-bank": "This is the Question Bank page (components/education/QuestionBank.jsx). It provides practice questions for the selected course.",
    "/education/course/:slug/notes": "This is the Notes page (components/education/Notes.jsx). It displays detailed lecture notes and materials for the selected course.",
    "/education/course/:slug/quiz": "This is the Quiz page (components/education/Quiz.jsx). It provides interactive quizzes to test knowledge for the selected course.",
    "/education/course/:slug/video": "This is the Video page (components/education/Video.jsx). It displays educational videos for the selected course.",
    "/education/course/:slug/comprehensive": "This is the Comprehensive Course page (components/education/Comprehensive.jsx). It provides a full learning experience combining all course materials.",
    "/flashcard": "This is the Flashcard Topics page (components/flashcards/FlashCardTopics.jsx). Users can choose from available flashcard topics.",
    "/flashcard/system-characteristics": "This is the Flashcard Carousel page (components/flashcards/FlashCardCarousel.jsx). It displays flashcards in a carousel format for interactive learning.",
    "/feedback": "This is the Feedback page (components/layout/Feedback.jsx). Users can provide feedback about their experience.",
    "/courses": "This is the Courses Workspace page. Users can view joined teacher courses, search class content, open components, submit work, and follow teacher updates.",
    "/teacher-courses": "This is the Teacher Courses page. Teachers can manage classes, sections, components, assignments, student submissions, grading, and class communication.",
    "/content-creation": "This is the Content Creation page. Users can create, edit, review, and manage educational content and related files.",
    "/forum": "This is the Forum page. Users can browse, create, and participate in community discussions.",
    "/profile": "This is the Profile page. Users can review and edit account details and preferences.",
    "/settings": "This is the Settings page. Users can configure UI, notifications, and personalization options.",
}

CHATBOT_UNKNOWN_PAGE_DESCRIPTION = (
    "Unknown or dynamic page. Provide safe navigation help based on the current route and user intent."
)


# ============================================================================
# AUTHENTICATION & SECURITY
# ============================================================================

# Note: SECRET_KEY is loaded from environment variable in auth.py
# ALGORITHM and ACCESS_TOKEN_EXPIRE_MINUTES are defined here as constants
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 48


# ============================================================================
# DATABASE CONFIGURATION
# ============================================================================

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_DIR = os.path.join(os.path.dirname(BASE_DIR), "db")
DB_PATH = os.path.join(DB_DIR, "app.db")
CHROMA_PERSIST_DIR = os.path.join(DB_DIR, "chroma_education")
SQLALCHEMY_DATABASE_URL = f"sqlite:///{DB_PATH}"


# ============================================================================
# FILE PATHS
# ============================================================================

USER_IMAGE_PATH = "static/user_images/"
USER_FILES_PATH = "static/user_uploaded_files/"
BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")


# ============================================================================
# PARSER CONFIGURATION
# ============================================================================

ALLOWED_KEYS = ("num", "den", "A", "B", "C", "D", "P", "poles", "K")

SINGLE_SYSTEM_OBJECT_FUNCS = {
    control.step_response,
    control.impulse_response,
    control.initial_response,
    control.forced_response,
    control.bode,
    control.nyquist,
    control.freqresp,
    control.poles,
    control.zeros,
    control.pzmap,
    control.damp,
    control.rlocus,
    control.dcgain,
    control.evalfr,
    control.ctrb,
    control.obsv,
    control.lyap,
    control.dlyap,
}

# Ensure compatibility across control versions (drop None or missing attrs)
SINGLE_SYSTEM_OBJECT_FUNCS = {f for f in SINGLE_SYSTEM_OBJECT_FUNCS if f is not None}


# ============================================================================
# CONFIRMATION PATTERNS
# ============================================================================

POS_PAT = re.compile(r"\b(yes|ok(?:ay)?|yep|yeah|sure|correct|go ahead|sounds good|do it|proceed|confirmed)\b|[👍✅✔️]\Z", re.I)
NEG_PAT = re.compile(r"\b(no|nope|nah|don'?t|stop|cancel|not now|hold on|wait|incorrect|wrong)\b|[❌🚫]\Z", re.I)
LATER_PAT = re.compile(r"\b(later|after|tomorrow|next time|not now|soon|minute|hour|week|month)\b", re.I)

# ============================================================================
# LATEX PATTERN
# ============================================================================

_LATEX_PATTERN = re.compile(
    r"(\$\$.*?\$\$|\$[^$]+\$|\\\([^\)]+\\\)|\\\[[^\]]+\\\])",
    re.DOTALL
)


# ============================================================================
# CURRICULUM
# ============================================================================

FALLBACK_CURRICULUM_STEPS = [
    {
        "title": "What is step input?",
        "concept": "Unit step definition and role as standard test input.",
        "explainer_md": "We use the unit step u(t) to probe system dynamics. It jumps from 0 to 1 at t=0, exciting modes clearly.",
        "check_question": "What is the mathematical definition of a unit step u(t)?",
        "expected_answer": "u(t)=0 for t<0 and u(t)=1 for t≥0.",
        "acceptance_criteria": ["mentions 0 before 0", "mentions 1 after 0", "calls it unit step"]
    },
    {
        "title": "First-order template",
        "concept": "Time constant and exponential response.",
        "explainer_md": "A first-order system responds with a single exponential governed by the time constant τ.",
        "check_question": "Write the typical first-order step response form.",
        "expected_answer": "y(t)=1−e^{−t/τ}.",
        "acceptance_criteria": ["exponential form", "includes τ", "t→∞ gives 1"]
    },
    {
        "title": "Second-order template",
        "concept": "Natural frequency and damping ratio control speed/overshoot.",
        "explainer_md": "A standard second-order system shows under/critical/over-damped behavior depending on ζ.",
        "check_question": "What parameters shape a standard second-order step response?",
        "expected_answer": "Natural frequency ω_n and damping ratio ζ.",
        "acceptance_criteria": ["mentions ω_n", "mentions ζ", "ties them to response shape"]
    }
]

# ============================================================================
# PATH LEARNING PATHS AND LESSON TITLES
# ============================================================================

LESSON_TITLES = {
    "ackermann": "Ackermann's Formula",
    "step-response": "Step Response",
    "pole-placement": "Pole Placement",
    "bode-plot": "Bode Plot",
    "nyquist": "Nyquist",
    "what-is-a-control-system": "What Is A Control System",
    "open-vs-closed-loop": "Open-loop vs Closed-loop Systems",
    "differential-to-transfer": "Differential Equation to Transfer Function",
    "block-diagram": "Block Diagram Representation",
    "block-diagram-reduction": "Block Diagram Reduction",
    "impulse-response": "Impulse Response",
    "state-space-representation": "State-space Representation",
    "routh-hurwitz": "Routh-Hurwitz Stability Criterion",
    "steady-state-error": "Steady State Error",
    "root-locus": "Root Locus",
}

EDUCATION_COLLECTION = "education_content"
EMBEDDING_MODEL = "BAAI/bge-small-en-v1.5"

LEARNING_PATHS = {
    "ackermann": [],
    "step-response": [],
    "pole-placement": [],
    "bode-plot": [],
    "nyquist": [],
    "what-is-a-control-system": [],
    "open-vs-closed-loop": [],
    "differential-to-transfer": [],
    "block-diagram": [],
    "block-diagram-reduction": [],
    "impulse-response": [],
    "state-space-representation": [],
    "routh-hurwitz": [],
    "steady-state-error": [],
    "root-locus": [],
}
