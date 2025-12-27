# backend/common/config/variables.py

from langgraph.store.memory import InMemoryStore
from langchain.embeddings import init_embeddings
from common.config.constants import USER_IMAGE_PATH, USER_FILES_PATH, BACKEND_URL

flag_iter = 0

input_parser = " "
action_parser = " "

backend_url = BACKEND_URL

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

should_print_history = True

# memory = ConversationBufferMemory(return_messages=True)

# # Step 2: Clarification Chain - Check if task is clear or needs clarification
# clarify_prompt = PromptTemplate(
#     input_variables=["chat_history"],
#     template="""
# You are an expert in control systems. From the chat history below, determine whether the user has fully specified a control-related task such as simulating or plotting a system.

# If the user has provided everything (including the task and system parameters like numerator/denominator), return:
# READY: <task summary> (be sure system explanation must be only in forms of num and den or state-space.)

# If not, return:
# ASK: <minimal clarifying question>

# Chat:
# {chat_history}
# """
# )
