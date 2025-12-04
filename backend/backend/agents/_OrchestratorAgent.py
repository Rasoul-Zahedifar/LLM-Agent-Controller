# backend/backend/agents/_OrchestratorAgent.py

import yaml
from langchain_core.prompts import ChatPromptTemplate
from common.utils.make_llm import llm
from langchain.agents.middleware import wrap_model_call, ModelRequest, ModelResponse
from typing import Literal, TypedDict
from langgraph.runtime import Runtime
from langchain.agents import create_agent

with open('common/config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']

orchestrator_prompt: str = agents_config['orchestrator']['prompt']

class ModelContext:
    mode: Literal["TEACHING", "RESULT-ONLY"]

class OrchestratorTeacherOutput(TypedDict):
    message: str
    next: Literal["teacher", "__end__"]

class OrchestratorResultOnlyOutput(TypedDict):
    message: str
    next: Literal["controller", "__end__"]

@wrap_model_call
def dynamic_model_selection(request: ModelRequest, handler) -> ModelResponse:
    mode = request.runtime.context.get("mode", "RESULT-ONLY")

    if mode=="TEACHING":
        prompt = orchestrator_prompt.format(controller_node="teacher")
        model = llm.with_structured_output(OrchestratorTeacherOutput)
    else:
        prompt = orchestrator_prompt.format(controller_node="controller")
        model = llm.with_structured_output(OrchestratorResultOnlyOutput)

    return handler(request.override(model=model, system_prompt=prompt))

@wrap_model_call
def orchestrator_postprocess(request: ModelRequest, handler) -> ModelResponse:
    response = handler(request)
    structuredMsg = response.result[-1]

    message = {
        "role": "assistant",
        "content": structuredMsg["message"],
        "metadata": {
            "next": structuredMsg["next"]
        }
    }

    response.result[-1] = message
    return response

orchestrator_agent = create_agent(
    model=llm,
    system_prompt=orchestrator_prompt,
    middleware=[dynamic_model_selection, orchestrator_postprocess],
    debug=True
)
