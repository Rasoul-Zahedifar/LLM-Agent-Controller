from langchain_openai import ChatOpenAI
import torch
import tiktoken


device = torch.device("cuda" if torch.cuda.is_available() else "cpu")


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