from langchain_openai import ChatOpenAI
import torch
import tiktoken

# api_key = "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"
api_key = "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"
llm = ChatOpenAI(model='gpt-3.5-turbo', openai_api_key=api_key)

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

# llm = ChatOpenAI(model='gpt-4o', openai_api_key=api_key)

# llm = ChatOpenAI(model='gpt-4o', openai_api_key=api_key)
# llm = ChatOpenAI(model='deepseek-chat', openai_api_key="sk-7df85b1445504e4b95e1a1f2d74dec7f", openai_api_base="https://api.deepseek.com/v1")
# llm = ChatOpenAI(model='claude-3-7-sonnet-20250219', openai_api_key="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", openai_api_base="https://api.anthropic.com/v1")

def verbose_writer(result):
  verbose = ""
  for i, step in enumerate(result["intermediate_steps"]):
    agent_action = step[0]
    if i != 0:
        verbose += 'Thought: '
    verbose += f"{agent_action.log}\n"
    verbose += f"Observation: {step[1]}\n"
  return verbose

metrics = {
    "Efficiency": {"score": 0, "count": 0},
    "Inquiry": {
        "retriever": {"score": 0, "count": 0},
        "researcher": {"score": 0, "count": 0},
        "reasoner": {"score": 0, "count": 0},
    },
    "Routing": {
        "supervisor": {"score": "TBD", "count": 0},
        "controller": {"score": "TBD", "count": 0},
        "critic": {"score": "TBD", "count": 0},
        "memory": {"score": "TBD", "count": 0},
    },
    "Arrangement": {"score": "TBD", "count": 0},
    "Planning": {"score": 0, "count": 0},
    "Critique": {"score": "TBD", "count": 0},
    "Delivery": {"score": "TBD", "count": 0},
    "Nostalgia": {"score": "TBD", "count": 0},
    "Self_Correcting": {"score": 0, "count": 0},
    "Trial": {"score": "TBD", "count": 0}
}

def Token_counter(text, model="gpt-3.5-turbo"):

    encoding = tiktoken.encoding_for_model(model)

    return len(encoding.encode(text))

def Pricing(input, output):

    input_token = Token_counter(input)
    output_token = Token_counter(output)

    # gpt-3.5-turbo
    input_cost = input_token * 0.5e-6
    output_cost = output_token * 1.5e-6

    # gpt-4o
    # input_cost = input_token * 5.0e-6
    # output_cost = output_token * 15.0e-6

    # deepseek-chat  gpt-4
    # input_cost = input_token * 0.27e-6
    # output_cost = output_token * 1.1e-6

    # claude-3-7-sonnet-20250219  gpt-4
    # input_cost = input_token * 3.0e-6
    # output_cost = output_token * 15.0e-6

    return input_cost + output_cost