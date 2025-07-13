import numpy as np
from pydantic import BaseModel, Field
from langchain.tools import BaseTool
from typing import Type, Dict, Union
import re
from langchain.agents import Tool
import ast
import config.variables as var
from typing import List
import config.variables as var
from langchain_openai import ChatOpenAI

api_key = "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"
llm = ChatOpenAI(model='gpt-3.5-turbo', openai_api_key=api_key)

#Planner Tool
class PlannerInput(BaseModel):
    query: str = Field(..., description="User query describing the control system task")

class PlannerTool(BaseTool):
    name: str = "planner_tool"
    description: str = "Identifies system type (TF or SS), determines user's objective, and orders control tools dynamically."
    args_schema: Type[BaseModel] = PlannerInput

    var.fl = 0

    def _parse_input(self, query: str) -> Dict[str, Union[str, Dict]]:
        # Generalized patterns
        # tf_pattern = r"num=\[(.*?)\].*?den=\[(.*?)\]"
        # ss_pattern = r"A=\[(.*?)\].*?B=\[(.*?)\](?:.*?C=\[(.*?)\].*?D=\[(.*?)\])?"

        tf_pattern = r"(?:num(?:erator)?\s*=\s*|\bnumerator of\s*)\[(.*?)\].*?(?:den(?:ominator)?\s*=\s*|\bdenominator of\s*)\[(.*?)\]"
        # ss_pattern = r"A\s*=\s*\[(.*?)\].*?B\s*=\s*\[(.*?)\](?:.*?C\s*=\s*\[(.*?)\].*?D\s*=\s*\[(.*?)\])?"
        ss_pattern = r"A\s*=\s*\[\s*(.*?)\s*\]\s*[,;]?\s*B\s*=\s*\[\s*(.*?)\s*\](?:\s*[,;]?\s*C\s*=\s*\[\s*(.*?)\s*\]\s*[,;]?\s*D\s*=\s*\[\s*(.*?)\s*\])?"

        def parse_state_space_string(s):
            s = s.upper()
            pattern = r"([ABCDK])\s*=\s*(\[\[.*?\]\])"
            matches = re.findall(pattern, s)

            result = {}
            for key, val in matches:
                result[key] = ast.literal_eval(val)
            return result

        # if 'k=' in quer.lower() or 'controller' in quer.lower():
        if 'k=' in var.quer.lower():
            var.fl = 1
            res = parse_state_space_string(var.quer)
            A, B, C, D, K = res['A'], res['B'], res['C'], res['D'], res['K']
            A_cl = A - np.dot(B, K)
            var.control_sys = f"system is A={A_cl}, B={B}, C={C}, D={D}, use control.ss and action input ss."
            return "First, apply the feedback gain K to the state-space system, then use control.ss to determine the new, modified (closed-loop) state-space representation of the system."
        if re.search(tf_pattern, query, re.IGNORECASE):
            return {"type": "TF", "params": re.findall(tf_pattern, query, re.IGNORECASE)[0]}
        elif re.search(ss_pattern, query, re.IGNORECASE):
            return {"type": "SS", "params": re.findall(ss_pattern, query, re.IGNORECASE)[0]}
        else:
            return {"type": "UNKNOWN", "params": {}}

    def _determine_objective(self, query: str) -> str:
        objectives = {
            "step response": "step_response",
            "impulse response": "impulse_response",
            "bode plot": "bode",
            "nyquist plot": "nyquist",
            "gain margin": "margin",
            "phase margin": "margin",
            "poles": "poles",
            "zeros": "zeros",
            "pole-zero map": "pzmap",
            "root locus": "root_locus",
            "dc gain": "dcgain",
            "damping ratio": "damp",
            "transfer function": "tf",
            "state space": "ss",
            "lqr": "lqr",
            "acker": "acker",
            "place": "place",
            "phase": "phase_plane_plot",
            "initial response": "initial_response"
        }

        a = [
            "step response",
            "impulse response",
            "bode plot",
            "nyquist plot",
            "gain and phase margins",
            "poles",
            "zeros",
            "pole-zero map",
            "root locus",
            "dc gain",
            "damping ratio",
            "transfer function",
            "state space",
            "lqr",
            "acker",
            "place",
            "phase",
            "initial response"
        ]
        obj = """
              objectives = [
                          "step response",
                          "impulse response",
                          "bode plot",
                          "nyquist plot",
                          "gain and phase margins",
                          "poles",
                          "zeros",
                          "pole-zero map",
                          "root locus",
                          "dc gain",
                          "damping ratio",
                          "transfer function",
                          "state space",
                          "lqr",
                          "acker",
                          "place",
                          "phase",
                          "initial response"
                      ]
              """

        bb = llm.invoke(obj + "\nFind the objective that wants to reach (just using the above words) (ex: if it consist Ackerman obkective is acker): "+query).content
        for i in a:
          if i in bb:
            for key, value in objectives.items():
              # if key in query[query.lower().find("objective"):].lower():
              if key == i:
                  return value

        # Keyword matching
        # if "objective" in query.lower():
        for key, value in objectives.items():
            # if key in query[query.lower().find("objective"):].lower():
            if key in query.lower():
                return value

        # LLM fallback for unclear objectives
        return "unknown -> llm must say the objective!!"

    def _order_tools(self, system_type: str, objective: str) -> List[str]:
        tool_sequence = []
        var.successful_planning = True
        # Base tool for system creation
        if system_type == "TF":
            tool_sequence.append("control.tf")
        elif system_type == "SS":
            tool_sequence.append("control.ss")
        else:
            var.successful_planning = False
            return ["Unable to determine system type -> llm must determine the system type!!"]

        # Mapping objectives to tools
        analysis_tools = {
            "step_response": "control.step_response",
            "impulse_response": "control.impulse_response",
            "bode": "control.bode",
            "nyquist": "control.nyquist",
            "margin": "control.margin",
            "poles": "control.poles",
            "zeros": "control.zeros",
            "pzmap": "control.pzmap",
            "root_locus": "control.root_locus",
            "dcgain": "control.dcgain",
            "damp": "control.damp",
            "tf": "control.ss2tf",
            "ss": "control.tf2ss",
            "lqr": "control.lqr",
            "acker": "control.acker",
            "place": "control.place",
            "phase": "control.phase_plane_plot",
            "initial response": "control.initial_response"
        }

        # Add analysis tools if applicable
        if objective in analysis_tools:
            if system_type == "SS" and objective in ["lqr", "acker", "place"]:
                # Convert SS to TF before frequency domain analysis
                tool_sequence = []
                tool_sequence.append(analysis_tools[objective])
            elif system_type == "TF" and objective in ["lqr"]:
                # Convert SS to TF before frequency domain analysis
                tool_sequence.append("control.tf2ss")
                tool_sequence.append(analysis_tools[objective])
            elif system_type == "SS" and objective in ["bode", "nyquist", "root_locus", "tf"]:
                # Convert SS to TF before frequency domain analysis
                tool_sequence.append("control.ss2tf")
            elif system_type == "TF" and objective in ["ss"]:
                # Convert SS to TF before frequency domain analysis
                tool_sequence.append("control.tf2ss")
            elif objective not in ["tf", "ss", "lqr", "acker", "place"]:
                tool_sequence.append(analysis_tools[objective])

        return tool_sequence

    def _run(self, query: str) -> str:
      if not ('k=' in var.quer.lower() or 'controller' in var.quer.lower()):
        parsed_input = self._parse_input(query)
        objective = self._determine_objective(query)
        ordered_tools = self._order_tools(parsed_input["type"], objective)

        return f"System Type: {parsed_input['type']}, Objective: {objective}, Ordered Tools: {ordered_tools}"
      else:
        parsed_input = self._parse_input(query)
        return parsed_input

planner_tool = Tool(
    name="planner_tool",
    description = "Analyzes the user query to determine the system type (Transfer Function or State-Space), identifies the control analysis or design objective, and dynamically orders the appropriate control tools.",
    func=PlannerTool()._run,
)

planner_tools = [planner_tool]