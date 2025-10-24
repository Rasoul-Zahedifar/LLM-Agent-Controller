import yaml
from tools._ControllerTool import controller_tools
from langchain.agents import AgentExecutor
from langchain.agents import create_react_agent, AgentType, initialize_agent
from langchain.schema import AgentAction, AgentFinish
import config.variables as var
from langchain_core.prompts import PromptTemplate
from langchain_openai import ChatOpenAI

llm = ChatOpenAI(model='gpt-4o', openai_api_key=var.api_key)

with open('config/agents.yaml', 'r') as f:
    agents_config = yaml.safe_load(f)['agents']


controller_template = agents_config['controller']['prompt']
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

controller_agent = initialize_agent(llm=llm, tools=[*controller_tools], agent=AgentType.OPENAI_MULTI_FUNCTIONS, verbose=True, handle_parsing_errors=True, return_intermediate_steps=True)
controller_agent_executor = controller_agent
# controller_agent = create_react_agent(llm, controller_tools, controller_prompt)
# controller_agent_executor = CustomAgentExecutor(agent=controller_agent, tools=controller_tools, verbose=True, handle_parsing_errors=True, return_intermediate_steps=True)
