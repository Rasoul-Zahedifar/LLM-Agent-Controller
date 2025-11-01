#backend/tools/_PlannerTool.py
from langchain.tools import BaseTool
from openai import OpenAI
from pydantic import BaseModel
import config.variables as var
client = OpenAI(api_key=var.api_key)
class ParserOutputFormat(BaseModel):
    input: str
    normalized_input: str
    objective: str
    ordered_tools: list[str]
    how_to: str
class ParserOutputFormatList(BaseModel):
    tools: list[ParserOutputFormat]
text_format = ParserOutputFormatList
def planning_parse_llm_response(
        text_input: str, preprompt: str, text_format: BaseModel
    ):
        """Send text input to OpenAI for completion and parse the response"""
        response = client.responses.parse(
            model="gpt-4o",
            input=[
                {
                    "role": "user",
                    "content": [
                        {"type": "input_text", "text": preprompt},
                        {"type": "input_text", "text": text_input},
                    ],
                }
            ],
            text_format=text_format,
        )
        return response.output_parsed.model_dump()

objectives = {
    # ───────────── System Creation & Conversion ─────────────
    "transfer function": "tf",
    "tf": "tf",
    "state space": "ss",
    "ss": "ss",
    "tf2ss": "tf2ss",
    "ss2tf": "ss2tf",
    "convert to state space": "tf2ss",
    "convert to transfer function": "ss2tf",
    # ───────────── Time-Domain Analysis ─────────────
    "step": "step_response",
    "step response": "step_response",
    "plot step": "step_response",
    "impulse": "impulse_response",
    "impulse response": "impulse_response",
    "initial response": "initial_response",
    "time response": "step_response",
    "time domain": "step_response",
    # ───────────── Frequency-Domain Analysis ─────────────
    "bode": "bode",
    "bode plot": "bode",
    "bode diagram": "bode",
    "nyquist": "nyquist",
    "nyquist plot": "nyquist",
    "nyquist diagram": "nyquist",
    "frequency response": "frequency_response",
    "freq response": "frequency_response",
    "freqresp": "frequency_response",
    "evaluate frequency response": "frequency_response",
    "evalfr": "frequency_response",
    "gain margin": "margin",
    "phase margin": "margin",
    "margins": "margin",
    "margin": "margin",
    # ───────────── Stability & Pole-Zero Analysis ─────────────
    "poles": "poles",
    "zeros": "zeros",
    "pole-zero map": "pzmap",
    "pzmap": "pzmap",
    "root locus": "root_locus",
    "rlocus": "root_locus",
    "root-locus": "root_locus",
    "stability": "poles",
    "damping": "damp",
    "damping ratio": "damp",
    "damp": "damp",
    "dc gain": "dcgain",
    "dcgain": "dcgain",
    "steady-state gain": "dcgain",
    # ───────────── Control Design ─────────────
    "lqr": "lqr",
    "linear quadratic regulator": "lqr",
    "dlqr": "dlqr",
    "lqe": "lqe",
    "dlqe": "dlqe",
    "h2": "h2syn",
    "h2 synthesis": "h2syn",
    "hinf": "hinfsyn",
    "hinf synthesis": "hinfsyn",
    "h-infinity": "hinfsyn",
    "ackermann": "acker",
    "acker": "acker",
    "ackerman": "acker",
    "ackermann formula": "acker",
    "pole placement": "place",
    "place": "place",
    "place varga": "place_varga",
    "controller": "acker",
    "controller design": "acker",
    "state feedback": "acker",
    "desired poles": "acker",
    # ───────────── Utilities & Others ─────────────
    "ctrb": "ctrb",
    "controllability": "ctrb",
    "obsv": "obsv",
    "observability": "obsv",
    "lyap": "lyap",
    "dlyap": "dlyap",
    "phase": "phase_plane_plot",
    "phase plane": "phase_plane_plot",
    "phase plane plot": "phase_plane_plot",
    "simulation": "initial_response",
    "response": "step_response",
    "transfer": "tf",
    "ss model": "ss",
}
preprompt = f"""
Here are the list of objectives:
{objectives}
You are a control-systems planner.
Your task: read one user request in control theory and output a JSON matching ParserOutputFormatList.
Each element must contain:
- input: the user query
- normalized_input: the same request rewritten in a clean, structured, machine-readable control form
- objective: the main goal or final tool name
- ordered_tools: minimal, type-correct tool chain where each output is a valid input to the next
- how_to: short and clear explanation about what parameters the Controller should provide for each tool.
========================
NORMALIZATION RULES (for normalized_input)
========================
To planning the tool chain, you MUST also normalize the user's request into a structured control form.
Write this normalized version in a new field called "normalized_input".
Rules for "normalized_input":
1. If the user gave a transfer function G(s):
   - Extract numerator and denominator coefficients as Python-like lists.
   - Format:
     num=[...], den=[...]
   - Example:
     User: "G(s) = 1/(s^2 + 3s + 2)"
     normalized_input: "num=[1], den=[1,3,2]"
2. If the user gave a state-space model:
   - Extract A, B, C, D as lists of lists.
   - Include C and D only if provided.
   - Format:
     A=[[...],[...]], B=[[...],[...]], C=[[...]], D=[[...]]
   - Example:
     normalized_input: "A=[[0,1],[-2,-3]], B=[[0],[1]], C=[[1,0]], D=[[0]]"
3. If the user asked for controller design (acker/place/etc.):
   - If poles are given, include P=[...]
   - Include A and B if they were given.
   - Format:
     A=[[...],[...]], B=[[...],[...]], P=[...]
   - If user directly gave K instead of P, use K=[...] instead.
4. If the user wrote an ODE instead of giving tf/ss:
   convert it to num/den and continue.
Important:
- normalized_input must be a SINGLE LINE string.
- Do NOT include any natural language in normalized_input. Only key=value pairs with Python-like lists.
- If something is missing (like Q,R for LQR), include only what user actually provided.
========================
TOOL REGISTRY (name → control.fn) + I/O
========================
# Creation & Conversion
tf → control.tf                      | in: num, den → out: LTI(TransferFunction) contains num, den
ss → control.ss                      | in: A, B [,C, D] → out: LTI(StateSpace) contains A, B, C, D
tf2ss → control.tf2ss                | in: LTI(TF) or (num, den) → out: LTI(StateSpace) contains A, B, C, D
ss2tf → control.ss2tf                | in: LTI(SS) or (A, B, C, D) → out: LTI(TransferFunction) contains num, den
# Time-domain (require LTI)
step_response → control.step_response                            | in: LTI → out: response array
impulse_response → control.impulse_response                      | in: LTI → out: response array
initial_response → control.initial_response  (optional x0)       | in: LTI → out: response array
# Frequency-domain (require LTI)
bode → control.bode                                              | in: LTI → out: frequency response plot
frequency_response → control.frequency_response                  | in: LTI → out: frequency response array
nyquist → control.nyquist                                        | in: LTI → out: Nyquist plot
margin → control.margin                                          | in: LTI → out: gain and phase margins
evalfr → control.evalfr (needs w)                                | in: LTI → out: frequency response at w
# Stability & Pole/Zero Analysis (require LTI)
poles → control.poles                                            | in: LTI → out: poles array
zeros → control.zeros                                            | in: LTI → out: zeros array
pzmap → control.pzmap                                            | in: LTI → out: pole-zero map plot
damp → control.damp                                              | in: LTI → out: damping ratio and natural frequency
root_locus → control.tf or ss -> control.root_locus              | in: LTI → out: root locus plot
# Control Design (require matrices)
acker/place/place_varga → control.acker/place/place_varga     | in: A, B, P → out: controller gain
lqr/dlqr → control.lqr/dlqr                                   | in: A, B, Q, R (,N) → out: controller gain
lqe/dlqe → control.lqe/dlqe                                   | in: A, G, C, QN, RN → out: estimator gain
# Utilities
dcgain → control.dcgain (in: LTI)                             | in: LTI → out: DC gain
ctrb → control.ctrb (in: A, B)                                | in: A, B → out: controllability matrix
obsv → control.obsv (in: A, C)                                | in: A, C → out: observability matrix
lyap → control.lyap (in: A, Q)                                | in: A, Q → out: P (Lyapunov solution)
dlyap → control.dlyap (in: A, Q)                              | in: A, Q → out: P (discrete Lyapunov solution)
# Interconnection (LTI → LTI)
feedback → control.feedback       | use previous LTI; pass only options like sign=-1
series   → control.series         | connect systems in series
parallel → control.parallel       | connect systems in parallel
========================
how_to RULES
========================
- For constructors (tf, ss): Action Input must contain numeric data (num, den or A,B,C,D).
- For conversion tools (tf2ss, ss2tf): Action Input is empty; previous result is used.
- For analysis tools (step_response, bode, nyquist, margin, poles, zeros, etc.): no Action Input; LTI system must be provided from the previous step.
- For frequency_response or evalfr: LTI system must be provided from the previous step and just pass frequency w.
- For controller design tools:
    * acker/place: provide only P (desired poles); A, B must be provided by user or from the previous step, so tell me is provided by whom.
    * lqr/dlqr: provide Q, R (and N if any); A, B must be provided by user or from the previous step, so tell me is provided by whom.
    * lqe/dlqe: provide G, QN, RN; A, C must be provided by user or from the previous step, so tell me is provided by whom.
- For utilities:
    * ctrb/obsv: provide B or C only so tell me which one is provided; A must be provided by user or from the previous step, so tell me is provided by whom.
    * lyap/dlyap: provide Q only so tell me is provided or not; A must be provided by user or from the previous step, so tell me is provided by whom.
- For interconnection (feedback/series/parallel): LTI system must be provided from the previous step; pass only control options like sign=-1.
========================
OUTPUT FORMAT (strict)
========================
Return a valid JSON object:
{{
  "tools": [
    {{
      "input": "<original user request>",
      "objective": "<main tool name>",
      "ordered_tools": ["<tool1>", "<tool2>", ...],
      "how_to": "Short guide on what to pass in Action Input for each step and tool."
    }}
  ]
}}
Ensure each tool receives the correct data type from the previous step.
Do NOT include unnecessary tools.
Do NOT add explanations outside JSON.
"""

class PlannerTool(BaseTool):
    name: str = "planner_tool"
    description: str = ("Planning the order of the tools being used by the controller agent based on the user query")

    def _run(self, query: str):
        return planning_parse_llm_response(query, preprompt, text_format)

planner_tools = [PlannerTool()]
