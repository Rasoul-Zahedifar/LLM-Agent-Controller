import os
import streamlit as st
from langgraph.store.memory import InMemoryStore
import config.variables as var
import base64
import time as tt
import shutil
from pathlib import Path
from graph._make_graph import supervisor_graph
from config.config import Pricing, metrics
import subprocess
import config.variables as var
from langchain.chains import LLMChain
from langchain.chains import ConversationChain
import time

import streamlit as st
from openai import OpenAI
import config.variables as var
from langchain.memory import ConversationBufferMemory
from langchain.chains import ConversationChain
from langchain.chat_models import ChatOpenAI
from langchain.prompts import PromptTemplate
from openai import OpenAI
import re

# Create memory only once
if "memory" not in st.session_state:
    st.session_state.memory = ConversationBufferMemory(return_messages=True)

# Create LLM only once
if "llm" not in st.session_state:
    st.session_state.llm = ChatOpenAI(model="gpt-4", temperature=0)

# Create ConversationChain only once
if "conv_chain" not in st.session_state:
    st.session_state.conv_chain = ConversationChain(
        llm=st.session_state.llm,
        memory=st.session_state.memory
    )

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

# def wrap_frac_with_dollars(md_text):
#     # This matches \frac{...}{...} not already in $...$
#     pattern = r'(?<!\$)(\\frac\{[^{}]+\}\{[^{}]+\})(?!\$)'
#     new_text = re.sub(pattern, r'$\1$', md_text)
#     return new_text

def wrap_frac_with_dollars(md_text):
    def replacer(match):
        before = md_text[:match.start()]
        if before.count('$') % 2 == 1:
            return match.group(1)
        else:
            return f"${match.group(1)}$"
    # This will match \frac{something}{something}, where something can't contain }
    pattern = r'(\\frac\{[^\}]+\}\{[^\}]+\})'
    return re.sub(pattern, replacer, md_text)


def log_html(agent_type, agent_verbose, agent_message, index_image):
    chunk = f"<h3>{agent_type.upper()}</h3>\n"
    chunk += "<pre>\n"
    chunk += f"<p><strong>Verbose Output:</strong> {agent_verbose}</p>\n"
    chunk += f"<p><strong>Agent Message:</strong> {agent_message}</p>\n"
    if agent_type == "controller" and os.path.exists(f"Output_dir/Images/img_{index_image}.png"):
        chunk += f'<img src="Images/img_{index_image}.png" width="400"><hr>\n'
    chunk += "<pre>\n"
    return chunk

def log_md(agent_type, agent_verbose, agent_message, index_image):
    agent_verbose_md = agent_verbose.replace("\n", "  \n").replace("`", "'")
    agent_message_md = agent_message.replace("\n", "  \n").replace("`", "'")
    agent_verbose_md = wrap_frac_with_dollars(agent_verbose_md)
    agent_message_md = wrap_frac_with_dollars(agent_message_md)
    chunk = f"### {agent_type.upper()}\n\n"
    chunk += f"**Verbose Output:** {agent_verbose_md}\n\n"
    chunk += f"**Agent Message:** {agent_message_md}\n\n"
    if agent_type == "controller" and os.path.exists(f"Output_dir/Images/img_{index_image}.png"):
        chunk += f'![Image](Output_dir/Images/img_{index_image}.png)\n\n'
    return chunk

def write_metrics_html(metrics, indent=0):
    for key, value in metrics.items():
        if isinstance(value, dict) and 'score' in value and 'count' in value:
            var.html_log.write(" " * indent + f"<p><b>{key}</b>: Score = {value['score']}, Count = {value['count']}</p>\n")
        else:
            var.html_log.write(" " * indent + f"<p><b>{key}</b>:</p>\n")
            write_metrics_html(value, indent + 4)

def write_metrics_txt(metrics, indent=0):
    for key, value in metrics.items():
        if isinstance(value, dict) and 'score' in value and 'count' in value:
            var.result_log.write(" " * indent + f"{key}: Score = {value['score']}, Count = {value['count']}\n")
        else:
            var.result_log.write(" " * indent + f"{key}:\n")
            write_metrics_txt(value, indent + 4)


def img_to_html(path, width="100%"):
    with open(path, "rb") as f:
        data = base64.b64encode(f.read()).decode()
    return f'<img src="data:image/png;base64,{data}" width="{width}"/>'

st.set_page_config(page_title="Control Engineering LLM", layout="wide")

st.markdown("""
        <style>
               .block-container {
                    padding-top: 1rem;
                    padding-bottom: 2rem;
                    padding-left: 5rem;
                    padding-right: 5rem;
                }
        </style>
        """, unsafe_allow_html=True)

client = OpenAI(api_key=var.api_key)

if "openai_model" not in st.session_state:
    st.session_state["openai_model"] = "gpt-4"  # Use gpt-4 if available

# if "messages" not in st.session_state:
#     st.session_state.messages = [
#         {"role": "assistant", "content":
#          "Welcome! Please describe your control engineering problem."}
#     ]

if "messages" not in st.session_state:
    st.session_state.messages = [{"role": "assistant", "content": "Hi! Let's get started."}]


if "agent_results" not in st.session_state:
    st.session_state.agent_results = []

if "agent_ready" not in st.session_state:
    st.session_state.agent_ready = False

if "uploaded_files" not in st.session_state:
    st.session_state.uploaded_files = []

# --- CSS for dark, modern, clean look ---
st.markdown("""
    <style>
    body, .stApp { background: #191B22; }
    .st-emotion-cache-1kyxreq { color: #eaf2fb; }
    .stChatMessageContent { font-size: 1.08em; }
    .st-bb { background: #212332 !important; }
    .stTextInput > div > input, .stTextArea textarea {
        background: #23273a;
        color: #f3f8ff;
        border: none;
        border-radius: 7px;
        font-size: 1.05em;
    }
    .stButton > button {
        background: #4363e7;
        color: #fff;
        border-radius: 4px;
        border: none;
        font-weight: 500;
        font-size: 1.05em;
        padding: 7px 0;
        width: 200px;
        length: 200px;
    }
    .stButton > button:hover { background: #2542a4; }
    ::-webkit-scrollbar { width: 7px; background: #1a1c26;}
    ::-webkit-scrollbar-thumb { background: #2c3147; border-radius: 6px;}
    </style>
""", unsafe_allow_html=True)


c1, c2 = st.columns([1.5, 1.8], gap="large")

with c1:
    cc1 = st.container(height=15, border=False)
    cc2 = st.container(border=False)

    with cc2:
        # ---------- Custom CSS for Fantasy Flair ----------
        st.markdown("""
            <style>
                body {
                    background: linear-gradient(120deg,#e0c3fc 0%, #8ec5fc 100%);
                }
                .main {
                    background: rgba(255,255,255,0.85) !important;
                    border-radius: 24px;
                    padding: 2rem 3rem;
                    box-shadow: 0 12px 32px 0 #9e8bf8a3;
                }
                .title-row {
                    display: flex;
                    align-items: center;
                    gap: 18px;
                    margin-bottom: 0px;
                    margin-top: 8px;
                }
                .title-font {
                    font-family: 'Trebuchet MS', 'Lucida Sans Unicode', 'Lucida Grande', 'Lucida Sans', Arial, sans-serif;
                    background: linear-gradient(90deg,#6e8efb,#a777e3,#f7797d);
                    -webkit-background-clip: text;
                    -webkit-text-fill-color: transparent;
                    font-size: 2.7rem;
                    font-weight: 800;
                    letter-spacing: 1.5px;
                }
                .logo {
                    width: 78px;
                    height: 78px;
                    border-radius: 16px;
                    margin-bottom: 0;
                }
                .fantasy-bar {
                    background: linear-gradient(90deg,#43e97b 0%, #38f9d7 100%);
                    height: 7px;
                    border-radius: 5px;
                    margin: 8px 0 28px 0;
                }
                .footer {
                    text-align: center;
                    color: #888;
                    margin-top: 60px;
                    font-size: 0.9rem;
                }
                .right-title-font {
                    font-family: 'Trebuchet MS', 'Lucida Sans Unicode', 'Lucida Grande', 'Lucida Sans', Arial, sans-serif;
                    background: linear-gradient(90deg,#6e8efb,#a777e3,#f7797d);
                    -webkit-background-clip: text;
                    -webkit-text-fill-color: transparent;
                    font-size: 2.7rem;
                    font-weight: 800;
                    letter-spacing: 1.5px;
                }
            </style>
        """, unsafe_allow_html=True)

        st.markdown(
            """
            <div class="title-row">
                <img src="https://i.imghippo.com/files/aYk9972G.png" class="logo">
                <div class="title-font">LLM-Agents Controller</div>
            </div>
            """,
            unsafe_allow_html=True
        )

    st.markdown("""
        <style>
            /* ... your existing CSS ... */
            .response-card {
                background: rgba(180,180,180,0.90);
                border-radius: 18px;
                box-shadow: 0 8px 28px #b597f891, 0 1.5px 8px #c1d6f6b2;
                padding: 1.3rem 1.4rem;
                margin-bottom: 18px;
                min-height: 70px;
                font-size: 1.13rem;
                color: #222150; /* Deep indigo for great contrast and readability */
                transition: box-shadow 0.2s;
            }
            .response-card:focus-within, .response-card:hover {
                box-shadow: 0 12px 36px #c7a3ffc8, 0 3px 14px #85adf7b2;
            }
        </style>
    """, unsafe_allow_html=True)

with c2:
    
    st.markdown("""
    <style>
    .right-welcome-box {
        background: #232a35;
        color: #e4e8ef;
        border-radius: 10px;
        border: 1px solid #293247;
        padding: 14px 18px 10px 16px;
        margin: 18px 0 18px 0;
        font-family: 'Segoe UI', 'Inter', Arial, sans-serif;
        font-size: 1em;
        font-weight: 500;
        line-height: 1.55;
    }
    .right-welcome-box b {
        color: #f6f8ff;
        font-size: 1.04em;
        font-weight: 600;
    }
    </style>
    """, unsafe_allow_html=True)

    st.markdown(
        '''
        <div class="right-welcome-box">
            <b>👋 Hello! Welcome to the Control Engineering Assistant.</b><br>
            Are you ready to explore and master control engineering concepts together?<br>
            Just describe your problem or ask a question, and I'll guide you step by step.
        </div>
        ''',
        unsafe_allow_html=True
    )






st.markdown('<div class="fantasy-bar"></div>', unsafe_allow_html=True)

col1, col2 = st.columns([1.3, 2], gap="medium")

with col1:
    
    chat_box = st.container(height=380)

    # --- Chat interface ---
    with chat_box:
        # st.markdown("Ready when you are.")
        for message in st.session_state.messages:
            with st.chat_message(message["role"]):
                st.markdown(message["content"])
                var.flag_iter += 1

    # --- Chat input ---
    if prompt := st.chat_input("Say something"):
        # with placeholder_conv:
            st.session_state.messages.append({"role": "user", "content": prompt})
            with chat_box:
                with st.chat_message("user"):
                    st.markdown(prompt)

            # ----- LLM & status check -----
            user_input = prompt
            response = st.session_state.conv_chain.run(user_input)
            # st.session_state.messages.append({"role": "assistant", "content": response})

            # (Continue storing user/assistant pairs if needed for history)
            messages = []
            messages.append({"role": "user", "content": user_input})
            messages.append({"role": "assistant", "content": response})

            # Build up chat history text for the clarifier
            history_text = "\n".join([f"{m['role']}: {m['content']}" for m in messages])
            check_chain_input = clarify_prompt.format(chat_history=st.session_state.memory.buffer)
            status = st.session_state.llm.predict(check_chain_input)

            # Determine next assistant message
            if status.startswith("READY:"):
                var.fflag = True
                next_response = status[6:].strip()
                st.session_state.messages.append({"role": "assistant", "content": next_response})
                st.session_state.query_final = next_response
                with chat_box:
                    with st.chat_message("assistant"):
                        st.markdown(next_response)
            elif status.startswith("ASK:"):
                var.fflag = False
                followup = status[4:].strip()
                st.session_state.messages.append({"role": "assistant", "content": followup})
                with chat_box:
                    with st.chat_message("assistant"):
                        st.markdown(followup)

    uploaded = st.file_uploader("Upload model/data files", type=None, accept_multiple_files=True)
    if uploaded:
        # Only add new files (avoid duplicates)
        new_files = [file for file in uploaded if file not in st.session_state.uploaded_files]
        st.session_state.uploaded_files.extend(new_files)

    if st.session_state.uploaded_files:
        st.markdown("#### Uploaded Files")
        for f in st.session_state.uploaded_files:
            st.markdown(f"- {f.name}", help=f"{f.size/1024:.1f} KB")


with col2:
    cc1, cc2, cc3 = st.columns([0.2,1.6,0.2])
    with cc2:
        st.markdown("### Step-by-Step Results")
        if st.session_state.agent_ready and st.session_state.agent_results:
            for i, step in enumerate(st.session_state.agent_results, 1):
                st.success(f"**Step {i}:** {step}")
        else:
            st.markdown(
                '<span style="color:#8c98b8;">'
                'Results will be shown here after you specify the system and the agent-system starts.'
                '</span>', unsafe_allow_html=True
            )



flag_e = 0

if var.fflag == True:
    var.fflag = False
    var.iter += 1
    with cc2:
        with st.spinner("The Agents are thinking..."):
            time.sleep(2.5)

            var.Controller_message = ""
            var.x = ""
            var.x2 = ""
            var.index_image = 1
            var.iterations = 1
            var.trial_limit = 10

            if not Path("Output_dir").is_dir():
                os.mkdir("Output_dir")
            else:
                shutil.rmtree("Output_dir")
                os.mkdir("Output_dir")

            os.mkdir("Output_dir/Images")


            with open("Output_dir/result_log.txt", "w") as var.result_log, open("Output_dir/verbose_log.html", "w") as var.html_log:


                  # mem_store = InMemoryStore(index={"embed": embeddings, "dims": 1536})
                  start_time = tt.time()
                  money_cost = 0

                  var.iteration = None

                  total_executed_agents = []

                  var.html_log.write("<html><head><title>Result Log</title></head><body>\n")
                  var.html_log.write("<h1>Streaming Log with Images</h1>\n\n")

                  for var.iteration in range(var.iterations):

                    try:
                      with open("Output_dir/result.md", "w") as var.md_log:

                        var.html_log.write(f"<h2>Iteration {var.iter}</h2>\n")

                        var.md_log.write("# Result Log\n")
                        var.md_log.write("# Streaming Log with Images\n\n")
                        var.md_log.write(f"## Iteration {var.iter}\n\n")

                        var.result_log.write("=" * 80 + "\n")
                        var.result_log.write(f"Iteration {var.iter}\n")
                        var.result_log.write("=" * 80 + "\n\n")

                        var.result_store = []
                        var.result_store2 = []
                        var.flag = 0
                        var.trial_iter = 0
                        var.executed_agents = []
                        var.text_conversation = " "
                        var.input_parser = " "
                        var.action_parser = " "
                        var.flag_memory = None
                        var.write_memory = 0
                        var.input_message = st.session_state.query_final
                        var.quer = var.input_message


                        # var.final_result = f"Input Query: {st.session_state.query_final}\n\n------\n\n"
                        # st.markdown(var.final_result)
                        st.markdown(f"Input Query: {st.session_state.query_final}\n\n------\n\n")

                        var.html_log.write(f"input_message: {var.input_message}\n")
                        var.result_log.write(f"input_message: {var.input_message}\n")
                        var.md_log.write(f"input_message: {var.input_message}\n")

                        for s in supervisor_graph.stream(
                            {
                                "messages": [
                                    ("user", var.input_message)
                                ],
                                "recursion_limit": 2
                            },
                            subgraphs=True,
                        ):
                            if var.trial_iter >= var.trial_limit:
                                break

                            var.agent_type = next(iter(s[1]))
                            var.agent_message = s[1][var.agent_type]["messages"][-1].content[0]
                            if var.agent_type == "controller":
                                var.Controller_message = var.agent_message
                            var.agent_verbose = s[1][var.agent_type]["messages"][-1].content[1]
                            var.next_agent_type = s[1][var.agent_type]['next']

                            a1 = var.agent_type
                            a2 = var.agent_message
                            a3 = var.next_agent_type


                            # var.final_result += f"#### 🧩 Agent: {a1}\n\n**Result:**\n\n{a2}\n\n"
                            # if var.agent_type == "controller" and os.path.exists(f"Output_dir/Images/img_{var.index_image}.png"):
                            #     img_html = img_to_html(f"Output_dir/Images/img_{var.index_image}.png")
                            #     var.final_result += f'{img_html}'
                            #     # st.image(f"Output_dir/Images/img_{var.index_image}.png", caption=f"Agent {a1} result", use_column_width=True)
                            # if a3:
                            #     var.final_result += f"➡️ **Next Agent:** {a3}\n\n"
                            # var.final_result += "---\n\n"

                            # st.markdown(var.final_result, unsafe_allow_html=True)

                            st.markdown(f"#### 🧩 Agent: {a1}\n\n**Result:**\n\n{a2}\n\n")
                            if var.agent_type == "controller" and os.path.exists(f"Output_dir/Images/img_{var.index_image}.png"):
                                st.image("Output_dir/Images/img_1.png")
                                # img_html = img_to_html(f"Output_dir/Images/img_{var.index_image}.png")
                                # st.markdown(f'{img_html}')
                            if a3:
                                st.markdown(f"➡️ **Next Agent:** {a3}\n\n")
                            st.markdown("---\n\n")



                            html_chunk = log_html(var.agent_type, var.agent_verbose, var.agent_message, var.index_image)
                            var.html_log.write(html_chunk)

                            md_chunk = log_md(var.agent_type, var.agent_verbose, var.agent_message, var.index_image)
                            var.md_log.write(md_chunk)

                            if var.write_memory == 1:
                                var.md_log.write(var.text_memory_md)
                                var.md_log.write("\n\n")
                                if os.path.exists(var.x):
                                    var.md_log.write(var.img_memory_md)
                                var.html_log.write(var.text_memory_html)
                                var.html_log.write("\n\n")
                                if os.path.exists(var.x2):
                                    var.html_log.write(var.img_memory_html)

                            var.md_log.flush()
                            os.fsync(var.md_log.fileno())

                            var.result_log.write(f"- {var.agent_type.upper()}:\n")
                            var.result_log.write(f"{var.agent_message}\n")
                            var.result_log.write("-" * 40 + "\n\n")
                            



                            money_cost += Pricing(var.input_message, var.agent_verbose)
                            input_message = var.agent_message

                            var.executed_agents.append(var.agent_type)
                            metrics["Arrangement"]["count"] += 1
                            var.trial_iter += 1


                        pdf_path = f"Output_dir/result_{var.iter}.pdf"

                        subprocess.run(["pandoc", "Output_dir/result.md", "-o", pdf_path, "--pdf-engine=xelatex"])


                        with open(pdf_path, "rb") as f:
                            base64_pdf = base64.b64encode(f.read()).decode()

                        # pdf_display = f'<iframe src="data:application/pdf;base64,{base64_pdf}" width="700" height="500" type="application/pdf"></iframe>'
                        # var.final_result += f"### 📄 Generated PDF:\n\n\n\n{pdf_display}"
                        # st.markdown(var.final_result, unsafe_allow_html=True)

                        # pdf_display = f'<iframe src="data:application/pdf;base64,{base64_pdf}" width="500" height="300" type="application/pdf"></iframe>'
                        # st.markdown(f"### 📄 Generated PDF:\n\n\n\n{pdf_display}")
                        with open(pdf_path, "rb") as f:
                            base64_pdf = base64.b64encode(f.read()).decode()
                        pdf_display = (
                        f'<div style="text-align: center;">'
                        f'<iframe src="data:application/pdf;base64,{base64_pdf}" width="500" height="300" type="application/pdf"></iframe>'
                        f'</div>'
                        )
                        st.markdown(f"### 📄 Generated PDF:\n\n{pdf_display}", unsafe_allow_html=True)

                        metrics["Trial"]["count"] += 1
                        total_executed_agents.append(var.executed_agents)
                        var.index_image += 1
                        # print("="*100)

                    except Exception as e:
                        # print(f"\n\nAn error occurred: {e}\n")
                        # print("-" * 40 + "\n\n")
                        st.markdown(f"Something went wrong!\n\nPlease Try Again.", unsafe_allow_html=True)
                        # time.sleep(5)
                        flag_e = 1

            end_time = tt.time()
            response_time = end_time - start_time

        if flag_e == 0:
            st.markdown(var.final_result, unsafe_allow_html=True)






st.markdown("<div class='footer'>Made by Rasoul Zahedifar, Seyed Ali Mirghasemi, Alireza Taheri\n\nLLM_Agents Controller [July 2025].</div>\n\n\n\n", unsafe_allow_html=True)

    # # --- Chat input ---
    # if prompt := st.chat_input("Say something"):
    #     with placeholder_conv:
    #         st.session_state.messages.append({"role": "user", "content": prompt})
    #         with st.chat_message("user"):
    #             st.markdown(prompt)

    #         with st.chat_message("assistant"):
    #             messages = []
    #             user_input = prompt

    #             # Respond and save memory
    #             response = st.session_state.conv_chain.run(user_input)
    #             messages.append({"role": "user", "content": user_input})
    #             messages.append({"role": "assistant", "content": response})

    #             # Check whether input is complete or needs clarification
    #             history_text = "\n".join([f"{m['role']}: {m['content']}" for m in messages])
    #             check_chain_input = clarify_prompt.format(chat_history=st.session_state.memory.buffer)
    #             status = st.session_state.llm.predict(check_chain_input)
    #             # status = clarify_chain.run(chat_history=history_text).strip()

    #             if status.startswith("READY:"):
    #                 var.fflag = True
    #                 print(f"\n✅ Task Ready to Pass to Agents:\n{status[6:].strip()}")
    #                 var.show_text += "User: " + user_input + "\n"
    #                 var.show_text += "\nAssistant: " + status[6:].strip() + "\n"
    #                 var.show_text += "\nSuccessfully Done!" + "\n"
    #                 st.markdown(var.show_text)
    #                 st.session_state.query_final = status[6:].strip()
    #             elif status.startswith("ASK:"):
    #                 var.fflag = False
    #                 followup = status[4:].strip()
    #                 var.show_text += "User: " + user_input + "\n"
    #                 var.show_text += f"\nAssistant: {followup}" + "\n\n"
    #                 st.markdown(var.show_text)
    #                 print(f"\n🤖 Clarification Needed: {followup}")


            # # If enough info, set agent_ready flag
            # if "transfer function" in prompt.lower() or "state-space" in prompt.lower():
            #     st.session_state.agent_ready = True

            # with st.chat_message("assistant"):
            #     stream = client.chat.completions.create(
            #         model=st.session_state.openai_model,
            #         messages=[
            #             {"role": m["role"], "content": m["content"]}
            #             for m in st.session_state.messages
            #         ],
            #         stream=True,
            #     )
            #     response = st.write_stream(stream)
            # st.session_state.messages.append({"role": "assistant", "content": response})

            # # --- Trigger agent-system if ready (simulate for now) ---
            # if st.session_state.agent_ready:
            #     st.session_state.agent_results = [
            #         "Parsed your input and chose state-space representation.",
            #         "Converted system equations to state-space form.",
            #         "Computed controllability and observability.",
            #         "Controller design complete.",
            #         "Simulation run: results ready."
            #     ]

    # --- File upload, always visible below chat ---
