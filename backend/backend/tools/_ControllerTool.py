# backend/backend/tools/_ControllerTool.py

import control
from langchain.tools import BaseTool, ToolRuntime
from models.schemas import GraphContext
import yaml
import json
import common.config.variables as var
from typing import Callable, Any
import matplotlib
import db.sessions as db
import os

matplotlib.use("agg")  # Use a non-interactive backend
import matplotlib.pyplot as plt

with open("common/config/tools_description.yaml", 'r') as f:
    tools_description = yaml.safe_load(f)['tools_description']

def save_figure_to_file(plt, sid):
    """Save figure to file and return the image URL/path."""
    if plt.get_fignums():
        current_fig = plt.gcf()
        if len(current_fig.get_axes()) > 0 and len(current_fig.get_axes()[0].get_lines()) > 0:
            image_dir = os.path.join(var.USER_IMAGE_PATH, sid)
            os.makedirs(image_dir, exist_ok=True)

            image_filename = db.get_new_imgName(sid)
            
            image_path = os.path.join(image_dir, image_filename)
            plt.savefig(image_path)
                        
            return image_path
    return None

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
        image_url = save_figure_to_file(plt, data.get("sid"))
        plt.clf()
        plt.close(fig)
        return f"Step response computed. Image saved at: {image_url}"

    @staticmethod
    def impulse_response(data: dict):
        sys = Tools.sysdata_wrapper(data)
        time, response = control.impulse_response(sys)
        fig = plt.figure()
        plt.plot(time, response)
        plt.title("Impulse Response")
        plt.xlabel("Time (s)")
        plt.ylabel("Response")
        plt.grid(True)
        image_url = save_figure_to_file(plt, data.get("sid"))
        plt.clf()
        plt.close(fig)
        return f"Impulse response computed. Image saved at: {image_url}"

    @staticmethod
    def initial_response(data: dict):
        sys = Tools.sysdata_wrapper(data)
        time, response = control.initial_response(sys)
        fig = plt.figure()
        plt.plot(time, response)
        plt.title("Initial Response")
        plt.xlabel("Time (s)")
        plt.ylabel("Response")
        plt.grid(True)
        image_url = save_figure_to_file(plt, data.get("sid"))
        plt.clf()
        plt.close(fig)
        return f"Initial response computed. Image saved at: {image_url}"

    # --- Frequency-domain analysis ---
    @staticmethod
    def nyquist(data: dict):
        sys = Tools.sysdata_wrapper(data)
        fig = plt.figure()
        plt.title("Nyquist Plot")
        plt.grid(True)
        control.nyquist_plot(sys, plot=True)
        image_url = save_figure_to_file(plt, data.get("sid"))
        plt.clf()
        plt.close(fig)
        return f"Nyquist plot computed. Image saved at: {image_url}"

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
        fig = plt.figure()
        plt.title("Pole-Zero Map")
        plt.grid(True)
        control.pzmap(sys, plot=True)
        image_url = save_figure_to_file(plt, data.get("sid"))
        plt.clf()
        plt.close(fig)
        return f"Pole-zero map computed. Image saved at: {image_url}"

    @staticmethod
    def damp(data: dict):
        sys = Tools.sysdata_wrapper(data)
        return control.damp(sys)

    @staticmethod
    def root_locus(data: dict):
        sys = Tools.sysdata_wrapper(data)
        fig = plt.figure()
        plt.title("Root Locus")
        plt.grid(True)
        control.root_locus(sys, plot=True)
        image_url = save_figure_to_file(plt, data.get("sid"))
        plt.clf()
        plt.close(fig)
        return f"Root locus computed. Image saved at: {image_url}"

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
    ct.step_response, ct.nyquist, ct.root_locus,
    # ct.impulse_response, ct.initial_response,
    # ct.margin, ct.frequency_response,
    # ct.poles, ct.zeros, ct.pzmap, ct.damp,
    # ct.lqr, ct.dlqr, ct.acker, ct.place, ct.place_varga, ct.lqe, ct.dlqe, ct.h2syn, ct.hinfsyn,
    # ct.dcgain, ct.evalfr, ct.ctrb, ct.obsv, ct.lyap, ct.dlyap,
]

class ControlTool(BaseTool):
    func: Callable
    
    def _run(self, runtime: ToolRuntime[GraphContext], **data: Any) -> str:
        if not isinstance(data, dict):
            try:
                data = json.loads(data)
            except (json.JSONDecodeError, TypeError):
                return (
                    "Error: 'data' must be an object like "
                    "{'num':[...],'den':[...]} or {'A':[[...]],'B':[[...]],'C':[[...]],'D':[[...]]}."
                )
        
        data['sid'] = runtime.context.get("session_id", "fallback123")
        # Debug print
        print(data)

        try:
            result = self.func(data=data)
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

