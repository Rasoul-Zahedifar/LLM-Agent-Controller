import yaml
from tools._ControllerTool import controller_tools
from langchain.agents import AgentExecutor
from langchain.agents import create_react_agent
from langchain.schema import AgentAction, AgentFinish
import config.config as conf
import config.variables as var
from langchain_core.prompts import PromptTemplate
from langchain_openai import ChatOpenAI

llm = ChatOpenAI(model='gpt-4o', openai_api_key=var.api_key)
# llm = var.get_llm()

with open('config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


controller_template = agents_config['controller']['prompt']
controller_prompt = PromptTemplate.from_template(controller_template)

controller_template = '''You are the controller agent. You will be given an input query which consists of a question in the field of Control Theory. You will be given a plan of the order of tools to be executed by you, so that you get the final answer. You have access to the following tools:

{tools}

Also, you will be given a plan of the order of tools to be executed by you.

Use the following format:

Question: the input question you must answer
Thought: you should always think about what to do
Action: the action to take, should be one of [{tool_names}] (just name of tool like tf, ss, place, ...!!!)
!!!also take notice to the order tools for sure in choosing action!!!
Action Input: the input to the action like key/value (A=[[0, 1], [-2, -3]], B=[[0], [1]], poles=[-1, -2] ...)
Observation: the result of the action
... (this Thought/Action/Action Input/Observation can repeat N times)
Thought: I now know the final answer
Final Answer: the final answer to the original input question

Begin!

Question: {input}
Thought:{agent_scratchpad}'''

controller_prompt = PromptTemplate.from_template(controller_template)


class CustomAgentExecutor(AgentExecutor):
    def _iter_next_step(self, *args, **kwargs):
        """Override the iteration over next steps to capture intermediate results."""
        # Get the original generator
        step_iterator = super()._iter_next_step(*args, **kwargs)

        # Process each step
        for step in step_iterator:
            # Check if the step is an AgentAction with a tool and tool output
            var.result_store2.append(step)
            if (not isinstance(step, AgentAction)) and (not isinstance(step, AgentFinish)):
                if not isinstance(step.observation, str):
                  var.result_store.clear()
                  var.result_store.append(step.observation)
            yield step

controller_agent = create_react_agent(llm, controller_tools, controller_prompt)
controller_agent_executor = AgentExecutor.from_agent_and_tools(agent=controller_agent, tools=controller_tools, verbose=True, handle_parsing_errors=True, return_intermediate_steps=True)
# controller_agent_executor = controller_agent
# controller_agent_executor = CustomAgentExecutor(agent=controller_agent, tools=controller_tools, verbose=True, handle_parsing_errors=True, return_intermediate_steps=True)
