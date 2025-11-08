#backend/tools/_ControllerTool.py
import control
from langchain.tools import BaseTool
import yaml
import common.config.variables as var
from typing import Callable, Any, Type
import matplotlib.pyplot as plt
import io
import base64
from common.config.constants import CONTROL_ARGS_DESCRIPTION, CONTROL_TOOL_NAME, CONTROL_TOOL_DESCRIPTION
import db.sessions as db
import os

# NEW: for args_schema
from pydantic import BaseModel, Field

current_dir = os.path.dirname(__file__)    
project_root = os.path.abspath(os.path.join(current_dir, "../.."))
target_path = os.path.join(project_root, "common", "config", "tools_description.yaml")
with open(target_path, 'r') as f:
    tools_description = yaml.safe_load(f)['tools_description']

def get_sid_from_config(config: dict) -> str | None:
    thread_id = config.get("configurable", {}).get("thread_id")
    if thread_id and thread_id.startswith("thread_"):
        return thread_id.replace("thread_", "")
    return None


def save_figure_to_file(sid):
    if plt.get_fignums():
        current_fig = plt.gcf()
        if len(current_fig.get_axes()) > 0 and len(current_fig.get_axes()[0].get_lines()) > 0:
            current_dir = os.path.dirname(__file__)    
            project_root = os.path.abspath(os.path.join(current_dir, "../.."))
            image_path = os.path.join(project_root, "static", "Images", sid, f"img_{db.get_last_index()}.png")
            plt.savefig(image_path)
            plt.show()
            # plt.close()

class Tools:
    @staticmethod
    def sysdata_wrapper(data: dict):
        """Create system object from dict."""
        if not isinstance(data, dict):
            raise ValueError(
                "Invalid 'data' type. Expected an object like "
                "{'num':[...],'den':[...]} or {'A':[[...]],'B':[[...]],'C':[[...]],'D':[[...]]}."
            )
        if data.get("num") is not None and data.get("den") is not None:
            return control.tf(data["num"], data["den"])
        elif all(k in data for k in ("A", "B", "C", "D")):
            return control.ss(data["A"], data["B"], data["C"], data["D"])
        else:
            raise ValueError("Invalid system data. Provide num/den or A,B,C,D.")

    # --- System creation & conversion ---
    @staticmethod
    def tf(data: dict):
        return control.tf(data["num"], data["den"])

    @staticmethod
    def ss(data: dict):
        return control.ss(data["A"], data["B"], data["C"], data["D"])

    @staticmethod
    def tf2ss(data: dict):
        sys = control.tf(data["num"], data["den"])
        return control.tf2ss(sys)

    @staticmethod
    def ss2tf(data: dict):
        sys = control.ss(data["A"], data["B"], data["C"], data["D"])
        return control.ss2tf(sys)

    # --- Time-domain analysis ---
    @staticmethod
    def step_response(data: dict):
        sys = Tools.sysdata_wrapper(data)
        time, response = control.step_response(sys)
        fig = plt.figure()
        plt.plot(time, response)
        plt.title("Step Response")
        plt.xlabel("Time (s)")
        plt.ylabel("Response")
        plt.grid(True)
        save_figure_to_file(data.get("sid"))
        return control.step_response(sys)

    @staticmethod
    def impulse_response(data: dict):
        sys = Tools.sysdata_wrapper(data)
        time, response = control.step_response(sys)
        fig = plt.figure()
        plt.plot(time, response)
        plt.title("Impulse Response")
        plt.xlabel("Time (s)")
        plt.ylabel("Response")
        plt.grid(True)
        save_figure_to_file(data.get("sid"))
        return control.impulse_response(sys)

    @staticmethod
    def initial_response(data: dict):
        sys = Tools.sysdata_wrapper(data)
        x0 = data.get("x0")
        T = data.get("T")
        time, response = control.step_response(sys)
        fig = plt.figure()
        plt.plot(time, response)
        plt.title("Initial Response")
        plt.xlabel("Time (s)")
        plt.ylabel("Response")
        plt.grid(True)
        save_figure_to_file(data.get("sid"))
        return control.initial_response(sys, T=T, X0=x0)

    # --- Frequency-domain analysis ---
    @staticmethod
    def nyquist(data: dict):
        sys = Tools.sysdata_wrapper(data)
        save_figure_to_file(data.get("sid"))
        return control.nyquist(sys)

    @staticmethod
    def margin(data: dict):
        sys = Tools.sysdata_wrapper(data)
        return control.margin(sys)

    @staticmethod
    def frequency_response(data: dict):
        sys = Tools.sysdata_wrapper(data)
        w = data.get("w")
        return control.frequency_response(sys, w)

    # --- Stability & poles/zeros ---
    @staticmethod
    def poles(data: dict):
        sys = Tools.sysdata_wrapper(data)
        return control.poles(sys)

    @staticmethod
    def zeros(data: dict):
        sys = Tools.sysdata_wrapper(data)
        return control.zeros(sys)

    @staticmethod
    def pzmap(data: dict):
        sys = Tools.sysdata_wrapper(data)
        save_figure_to_file(data.get("sid"))
        return control.pzmap(sys)

    @staticmethod
    def damp(data: dict):
        sys = Tools.sysdata_wrapper(data)
        return control.damp(sys)

    @staticmethod
    def root_locus(data: dict):
        sys = Tools.sysdata_wrapper(data)
        save_figure_to_file(data.get("sid"))
        return control.root_locus(sys)

    # --- Control design ---
    @staticmethod
    def lqr(data: dict):
        return control.lqr(data["A"], data["B"], data["Q"], data["R"])

    @staticmethod
    def dlqr(data: dict):
        return control.dlqr(data["A"], data["B"], data["Q"], data["R"])

    @staticmethod
    def acker(data: dict):
        return control.acker(data["A"], data["B"], data["p"])

    @staticmethod
    def place(data: dict):
        return control.place(data["A"], data["B"], data["p"])

    @staticmethod
    def place_varga(data: dict):
        return control.place_varga(data["A"], data["B"], data["p"])

    @staticmethod
    def lqe(data: dict):
        return control.lqe(data["A"], data["G"], data["C"], data["Qn"], data["Rn"])

    @staticmethod
    def dlqe(data: dict):
        return control.dlqe(data["A"], data["G"], data["C"], data["Qn"], data["Rn"])

    @staticmethod
    def h2syn(data: dict):
        sys = Tools.sysdata_wrapper(data)
        nmeas, ncon = data["nmeas"], data["ncon"]
        return control.h2syn(sys, nmeas, ncon)

    @staticmethod
    def hinfsyn(data: dict):
        sys = Tools.sysdata_wrapper(data)
        nmeas, ncon = data["nmeas"], data["ncon"]
        return control.hinfsyn(sys, nmeas, ncon)

    # --- Utilities ---
    @staticmethod
    def dcgain(data: dict):
        sys = Tools.sysdata_wrapper(data)
        return control.dcgain(sys)

    @staticmethod
    def evalfr(data: dict):
        sys = Tools.sysdata_wrapper(data)
        s = data.get("s")
        return control.evalfr(sys, s)

    @staticmethod
    def ctrb(data: dict):
        return control.ctrb(data["A"], data["B"])

    @staticmethod
    def obsv(data: dict):
        return control.obsv(data["A"], data["C"])

    @staticmethod
    def lyap(data: dict):
        return control.lyap(data["A"], data["Q"])

    @staticmethod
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
    plt.savefig(buf, format="png", bbox_inches="tight")
    buf.seek(0)
    b64 = base64.b64encode(buf.read()).decode("utf-8")
    plt.close()
    return f"data:image/png;base64,{b64}"


# --- Explicit args schema (Pydantic v2) ---
class ControlArgs(BaseModel):

    data: Any = Field(
        ...,
        description=(CONTROL_ARGS_DESCRIPTION),
    )

class ControlTool(BaseTool):
    func: Callable
    name: str = CONTROL_TOOL_NAME
    description: str = CONTROL_TOOL_DESCRIPTION
    args_schema: Type[BaseModel] = ControlArgs

    def _run(self, data: Any, config: dict | None = None) -> str:
        # Normalize & validate 'data'
        if not isinstance(data, dict):
            return (
                "Error: 'data' must be an object like "
                "{'num':[...],'den':[...]} or {'A':[[...]],'B':[[...]],'C':[[...]],'D':[[...]]}."
            )
        
        sid = get_sid_from_config(config)
        data["sid"] = sid if sid else "sid_fallback"
        # Debug print
        print("data: ", data)

        try:
            # Call the bound method expecting 'data' kwarg
            result = self.func(data=data)

            # If any matplotlib figure was produced by control.*, return image
            if "pyplot" in str(type(result)) or plt.get_fignums():
                return figure_to_base64()

            # Fallback: stringify numeric/matrix results
            return str(result)
        except Exception as e:
            return f"Error: {e}"

    async def _arun(self, data: Any) -> str:
        raise NotImplementedError("Async execution not supported yet.")


controller_tool = [
    ControlTool(
        name=func.__name__,
        func=func,
        description=tools_description.get(func.__name__, "No description.")
    )
    for func in ct_functions
]

# Keep compatibility exports
tools = [tool.func for tool in controller_tool]
var.tool_names = [tool.name for tool in controller_tool]
controller_tools = [*controller_tool]

