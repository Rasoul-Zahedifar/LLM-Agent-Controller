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
    return f'<img src="data:image/png;base64,{data}" width="{width}" style="margin-top:8px;margin-bottom:8px;" />'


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
            height: 5px;
            border-radius: 5px;
            margin: 8px 0 28px 0;
        }
        .footer {
            text-align: center;
            color: #888;
            margin-top: 60px;
            font-size: 0.9rem;
        }
    </style>
""", unsafe_allow_html=True)

# ---------- Title and Logo in One Line (centered vertically) ----------
st.markdown(
    """
    <div class="title-row">
        <img src="https://i.imghippo.com/files/aYk9972G.png" class="logo">
        <div class="title-font">LLM-Agents Controller</div>
    </div>
    """,
    unsafe_allow_html=True
)
st.markdown('<div class="fantasy-bar"></div>', unsafe_allow_html=True)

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



# ---------- Output Box FIRST ----------
st.markdown("#### Agent Response 🧠")
response_placeholder = st.empty()

st.markdown("#### Upload PDF or Document Files")

if "uploaded_files" not in st.session_state:
    st.session_state.uploaded_files = []

uploaded_files = st.file_uploader(
    "Choose file(s) to upload for retrieval (PDF, TXT, etc):",
    type=["pdf", "txt"],
    accept_multiple_files=True,
    key="file_upload",
)

# Always update session state, even if files were removed
st.session_state.uploaded_files = uploaded_files if uploaded_files else []

if st.session_state.uploaded_files:
    st.markdown("##### Uploaded Files:")
    for file in st.session_state.uploaded_files:
        st.write(f"- {file.name}")
else:
    st.info("No files uploaded yet.")

UPLOAD_DIR = "uploaded_docs"
os.makedirs(UPLOAD_DIR, exist_ok=True)
for file in st.session_state.uploaded_files:
    file_path = os.path.join(UPLOAD_DIR, file.name)
    if not os.path.exists(file_path):
        with open(file_path, "wb") as f:
            f.write(file.read())




# ---------- Prompt Input & Button AFTER output ----------
st.markdown("#### Ask your LLM agent anything 👇")
query = st.text_area(
    "Prompt / Query",
    placeholder="Type your system control question, agent request, or prompt here...",
    height=100,
    label_visibility='collapsed'
)
run = st.button("🚀 Run Agent", use_container_width=True)

# ---------- Response Logic ----------
import time

mem_store = InMemoryStore(index={"embed": var.embeddings, "dims": 1536})
var.iter = -1

if run and query.strip():
    var.iter += 1
    with response_placeholder:
        with st.spinner("The agent is thinking..."):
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

                        var.html_log.write(f"<h2>Iteration {var.iter + 1}</h2>\n")

                        var.md_log.write("# Result Log\n")
                        var.md_log.write("# Streaming Log with Images\n\n")
                        var.md_log.write(f"## Iteration {var.iter + 1}\n\n")

                        var.result_log.write("=" * 80 + "\n")
                        var.result_log.write(f"Iteration {var.iter + 1}\n")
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
                        var.input_message = query
                        var.quer = var.input_message


                        var.final_result = f"Input Query: {query}\n\n------\n\n"
                        st.markdown(var.final_result)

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


                            var.final_result += f"#### 🧩 Agent: {a1}\n\n**Result:**\n\n{a2}\n\n"
                            if var.agent_type == "controller" and os.path.exists(f"Output_dir/Images/img_{var.index_image}.png"):
                                img_html = img_to_html(f"Output_dir/Images/img_{var.index_image}.png")
                                var.final_result += f'{img_html}'
                                # st.image(f"Output_dir/Images/img_{var.index_image}.png", caption=f"Agent {a1} result", use_column_width=True)
                            if a3:
                                var.final_result += f"➡️ **Next Agent:** {a3}\n\n"
                            var.final_result += "---\n\n"

                            st.markdown(var.final_result, unsafe_allow_html=True)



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


                        pdf_path = f"Output_dir/result_{var.iter+1}.pdf"

                        subprocess.run(["pandoc", "Output_dir/result.md", "-o", pdf_path, "--pdf-engine=xelatex"])


                        with open(pdf_path, "rb") as f:
                            base64_pdf = base64.b64encode(f.read()).decode()

                        pdf_display = f'<iframe src="data:application/pdf;base64,{base64_pdf}" width="700" height="500" type="application/pdf"></iframe>'
                        var.final_result += f"### 📄 Generated PDF:\n\n\n\n{pdf_display}"
                        st.markdown(var.final_result, unsafe_allow_html=True)


                        metrics["Trial"]["count"] += 1
                        total_executed_agents.append(var.executed_agents)
                        var.index_image += 1
                        # print("="*100)

                    except Exception as e:
                        # print(f"\n\nAn error occurred: {e}\n")
                        # print("-" * 40 + "\n\n")
                        st.markdown(f"Error!!!!!!!!!\n\n{e}", unsafe_allow_html=True)
                        time.sleep(5)

            end_time = tt.time()
            response_time = end_time - start_time


        st.markdown(var.final_result, unsafe_allow_html=True)


elif not run:
    response_placeholder.markdown(
        '<div class="response-card">The agent\'s answer will appear here...</div>',
        unsafe_allow_html=True
    )



# ---------- Footer ----------
st.markdown("<div class='footer'>Made by Rasoul Zahedifar, Sayyed Ali Mirghasemi, Alireza Taheri\n\nLLM_Agents Controller [May 2025].</div>", unsafe_allow_html=True)