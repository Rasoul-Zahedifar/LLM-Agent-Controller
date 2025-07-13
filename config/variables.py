from langgraph.store.memory import InMemoryStore
from langchain_core.embeddings import Embeddings
from langchain.embeddings import init_embeddings
import os

os.environ["OPENAI_API_KEY"]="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"

input_parser = " "
action_parser = " "

result_store = []
result_store2 = []
flag = 0

index_image = 1
iteration = 1

Controller_message = " "
controller_verbose = " "

embeddings = init_embeddings("openai:text-embedding-3-small")
mem_store = InMemoryStore(index={"embed": embeddings, "dims": 1536})

quer = " "

flag_memory = 0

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

