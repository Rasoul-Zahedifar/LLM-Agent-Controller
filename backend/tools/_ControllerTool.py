#backend/tools/_ControllerTool.py
import control
from langchain.tools import BaseTool
import yaml
# from parser._ControllerParser import parse_and_execute
import config.variables as var
from typing import Callable
import matplotlib.pyplot as plt
import io
import base64

with open('backend/config/tools_description.yaml', 'r') as f:
    tools_description = yaml.safe_load(f)['tools_description']

class Tools:
    def sysdata_wrapper(data: dict):
        """Create system object from dict."""
        if data.get("num") and data.get("den"):
            return control.tf(data["num"], data["den"])
        elif all(k in data for k in ("A", "B", "C", "D")):
            return control.ss(data["A"], data["B"], data["C"], data["D"])
        else:
            raise ValueError("Invalid system data. Provide num/den or A,B,C,D.")

    # --- System creation & conversion ---
    def tf(data: dict):
        return control.tf(data["num"], data["den"])

    def ss(data: dict):
        return control.ss(data["A"], data["B"], data["C"], data["D"])

    def tf2ss(data: dict):
        sys = control.tf(data["num"], data["den"])
        return control.tf2ss(sys)

    def ss2tf(data: dict):
        sys = control.ss(data["A"], data["B"], data["C"], data["D"])
        return control.ss2tf(sys)

    # --- Time-domain analysis ---
    def step_response(data: dict):
        sys = Tools.sysdata_wrapper(data)
        return control.step_response(sys)

    def impulse_response(data: dict):
        sys = Tools.sysdata_wrapper(data)
        return control.impulse_response(sys)

    def initial_response(data: dict):
        sys = Tools.sysdata_wrapper(data)
        x0 = data.get("x0")
        T = data.get("T")
        return control.initial_response(sys, T=T, X0=x0)

    # --- Frequency-domain analysis ---
    def nyquist(data: dict):
        sys = Tools.sysdata_wrapper(data)
        return control.nyquist(sys)

    def margin(data: dict):
        sys = Tools.sysdata_wrapper(data)
        return control.margin(sys)

    def frequency_response(data: dict):
        sys = Tools.sysdata_wrapper(data)
        w = data.get("w")
        return control.frequency_response(sys, w)

    # --- Stability & poles/zeros ---
    def poles(data: dict):
        sys = Tools.sysdata_wrapper(data)
        return control.poles(sys)

    def zeros(data: dict):
        sys = Tools.sysdata_wrapper(data)
        return control.zeros(sys)

    def pzmap(data: dict):
        sys = Tools.sysdata_wrapper(data)
        return control.pzmap(sys)

    def damp(data: dict):
        sys = Tools.sysdata_wrapper(data)
        return control.damp(sys)

    def root_locus(data: dict):
        sys = Tools.sysdata_wrapper(data)
        return control.root_locus(sys)

    # --- Control design ---
    def lqr(data: dict):
        return control.lqr(data["A"], data["B"], data["Q"], data["R"])

    def dlqr(data: dict):
        return control.dlqr(data["A"], data["B"], data["Q"], data["R"])

    def acker(data: dict):
        return control.acker(data["A"], data["B"], data["p"])

    def place(data: dict):
        return control.place(data["A"], data["B"], data["p"])

    def place_varga(data: dict):
        return control.place_varga(data["A"], data["B"], data["p"])

    def lqe(data: dict):
        return control.lqe(data["A"], data["G"], data["C"], data["Qn"], data["Rn"])

    def dlqe(data: dict):
        return control.dlqe(data["A"], data["G"], data["C"], data["Qn"], data["Rn"])

    def h2syn(data: dict):
        sys = Tools.sysdata_wrapper(data)
        nmeas, ncon = data["nmeas"], data["ncon"]
        return control.h2syn(sys, nmeas, ncon)

    def hinfsyn(data: dict):
        sys = Tools.sysdata_wrapper(data)
        nmeas, ncon = data["nmeas"], data["ncon"]
        return control.hinfsyn(sys, nmeas, ncon)

    # --- Utilities ---
    def dcgain(data: dict):
        sys = Tools.sysdata_wrapper(data)
        return control.dcgain(sys)

    def evalfr(data: dict):
        sys = Tools.sysdata_wrapper(data)
        s = data.get("s")
        return control.evalfr(sys, s)

    def ctrb(data: dict):
        return control.ctrb(data["A"], data["B"])

    def obsv(data: dict):
        return control.obsv(data["A"], data["C"])

    def lyap(data: dict):
        return control.lyap(data["A"], data["Q"])

    def dlyap(data: dict):
        return control.dlyap(data["A"], data["Q"])

ct = Tools()

ct_functions = [
    ct.tf, ct.ss, ct.tf2ss, ct.ss2tf,
    ct.step_response, ct.impulse_response, ct.initial_response,
    ct.nyquist, ct.margin, ct.frequency_response,
    ct.poles, ct.zeros, ct.pzmap, ct.damp, ct.root_locus,
    ct.lqr, ct.dlqr, ct.acker, ct.place, ct.place_varga, ct.lqe, ct.dlqe, ct.h2syn, ct.hinfsyn,
    ct.dcgain, ct.evalfr, ct.ctrb, ct.obsv, ct.lyap, ct.dlyap,
]


def figure_to_base64():
    buf = io.BytesIO()
    plt.savefig(buf, format="png")
    buf.seek(0)
    b64 = base64.b64encode(buf.read()).decode("utf-8")
    plt.close()
    return f"data:image/png;base64,{b64}"
class ControlTool(BaseTool):
    func: Callable = None
    name: str = "Tools"
    description: str = "Python-control tool wrapper"

    def _run(self, **kwargs) -> any:
        # Print kwargs to console
        print("kwargs: ", kwargs)
        # Run the actual function
        try:
            result = self.func(**kwargs)
            # Handle matplotlib figure result
            if "pyplot" in str(type(result)) or plt.get_fignums():
                return figure_to_base64()
            return str(result)
        except Exception as e:
            return f"Error: {e}"

    async def _arun(self, **kwargs) -> any:
        raise NotImplementedError("Async execution not supported yet.")


controller_tool = [
    ControlTool(
        name=func.__name__,
        func=func,
        description=tools_description[func.__name__]
    )
    for func in ct_functions
]

tools = [tool.func for tool in controller_tool]
var.tool_names = [tool.name for tool in controller_tool]
controller_tools = [*controller_tool]
