from langgraph.store.memory import InMemoryStore
from langchain_core.embeddings import Embeddings
from langchain.embeddings import init_embeddings
import os
from langchain.memory import ConversationBufferMemory
from langchain.chains import ConversationChain
from langchain.chat_models import ChatOpenAI
from langchain.prompts import PromptTemplate
from langchain.chains import LLMChain

from common.config.config import get_llm_config
import streamlit as st

from dotenv import load_dotenv
load_dotenv()

from langgraph.graph import MessagesState
class State(MessagesState):
    next: str

api_key = os.getenv("OPENAI_API_KEY")

def get_llm():
    """Return the active LLM instance, cached in session_state."""
    # with open("llm.txt", "w") as l:
    #     l.write("# active llm: test\n\n")
    # if "llm" not in st.session_state:
    cfg = get_llm_config()
    model = cfg["model"]
    temperature = cfg.get("temperature", 0.0)
    provider = cfg.get("provider", "openai").lower()

    if provider == "openai":
        api_key = os.getenv("OPENAI_API_KEY")
        st.session_state.llm = ChatOpenAI(model=model, temperature=temperature, openai_api_key=api_key)
        # with open("llm.txt", "w") as l:
        #     l.write(f"# active llm: {model}\n\n")

    elif provider == "deepseek":
        api_key = os.getenv("DEEPSEEK_API_KEY")
        st.session_state.llm = ChatOpenAI(model=model, temperature=temperature, openai_api_base="https://api.deepseek.com/v1", openai_api_key=api_key)
        # with open("llm.txt", "w") as l:
        #     l.write(f"# active llm: {model}\n\n")
    
    elif provider == "anthropic":
        api_key = os.getenv("CLAUDE_API_KEY")
        st.session_state.llm = ChatOpenAI(model=model, temperature=temperature, openai_api_base="https://api.anthropic.com/v1", openai_api_key=api_key)
        # with open("llm.txt", "w") as l:
        #     l.write(f"# active llm: {model}\n\n")

    else:
        raise ValueError(f"Unsupported provider: {provider}")

    return st.session_state.llm

flag_iter = 0

input_parser = " "
action_parser = " "

result_store = []
result_store2 = []
parser_flag = 0

index_image = 1
iteration = 1

Controller_message = " "
controller_verbose = " "

embeddings = init_embeddings("openai:text-embedding-3-small")
mem_store = InMemoryStore(index={"embed": embeddings, "dims": 1536})

quer = " "

flag_memory = 0
store_memory_flag = False

input_query = " "
obs_planner = " "
successful_debugging = False
successful_planning = False

write_memory = 0
text_memory_md = " "
img_memory_md = " "
text_memory_html = " "
img_memory_html = " "
memory_saved = " "
x = " "
x2 = " "

control_sys = " "
fl = 0

tool_names = " "
input = " "

html_log = " "
result_log = " "
md_log = " "

iterations = 1
trial_limit = 10

trial_iter = 0
executed_agents = []
text_conversation = " "
input_message = " "
quer = " "
final_result = " "


agent_type = " "
agent_message = " "
agent_verbose = " "
next_agent_type = " "

iter = 0

show_text = ""
fflag = 0

file_path = ""

out_dir = ""

memory = ConversationBufferMemory(return_messages=True)

# Step 2: Clarification Chain - Check if task is clear or needs clarification
clarify_prompt = PromptTemplate(
    input_variables=["chat_history"],
    template="""
You are an expert in control systems. From the chat history below, determine whether the user has fully specified a control-related task such as simulating or plotting a system.

If the user has provided everything (including the task and system parameters like numerator/denominator), return:
READY: <task summary> (be sure system explanation must be only in forms of num and den or state-space.)

If not, return:
ASK: <minimal clarifying question>

Chat:
{chat_history}
"""
)
