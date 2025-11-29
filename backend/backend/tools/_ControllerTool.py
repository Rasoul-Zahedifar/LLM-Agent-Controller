# backend/backend/tools/_ControllerTool.py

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
from threading import local
from pydantic import BaseModel, Field
import sympy as sp
import numpy as np
import re

# Thread-local storage for tracking images generated during tool execution
_thread_local = local()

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


def save_figure_to_file(plt, sid):
    """Save figure to file and return the image URL/path. Also stores it in thread-local storage."""
    if plt.get_fignums():
        current_fig = plt.gcf()
        if len(current_fig.get_axes()) > 0 and len(current_fig.get_axes()[0].get_lines()) > 0:
            current_dir = os.path.dirname(__file__)    
            project_root = os.path.abspath(os.path.join(current_dir, "../.."))
            # Ensure directory exists
            image_dir = os.path.join(project_root, var.USER_IMAGE_PATH, sid)
            os.makedirs(image_dir, exist_ok=True)
            
            # Get last index and increment
            last_idx = db.get_last_index(sid)
            if last_idx is None:
                new_idx = 0
            else:
                # Extract numeric part from img_{index} format or use last_idx directly
                new_idx = last_idx + 1
            
            image_filename = f"img_{new_idx}.png"
            image_path = os.path.join(image_dir, image_filename)
            plt.savefig(image_path)
            
            # Build full image URL
            image_url = os.path.join(var.USER_IMAGE_PATH, sid, image_filename)
            # Store in thread-local storage for retrieval later
            if not hasattr(_thread_local, 'generated_images'):
                _thread_local.generated_images = []
            _thread_local.generated_images.append(image_url)
            
            return image_url
    return None

def get_generated_images():
    """Get list of image URLs generated in the current thread."""
    if hasattr(_thread_local, 'generated_images'):
        return _thread_local.generated_images.copy()
    return []

def clear_generated_images():
    """Clear the list of generated images for the current thread."""
    if hasattr(_thread_local, 'generated_images'):
        _thread_local.generated_images = []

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

    @staticmethod
    def ode2sys(data: dict):
        """Convert standardized ODE string to transfer function or state space representation"""
        ode_str = data.get("ode_string", "")
        output_type = data.get("output_type", "tf")  # "tf" for transfer function, "ss" for state space

        t = sp.symbols('t', real=True)
        s = sp.symbols('s', complex=True)

        def _prime_to_diff(txt):
            txt = re.sub(r'\by\b(?!\()', 'y(t)', txt)
            txt = re.sub(r'\bu\b(?!\()', 'u(t)', txt)
            def repl(varname):
                def _r(m):
                    marks = m.group(1)
                    n = len(marks)
                    return f"Derivative({varname}(t), (t, {n}))"
                return _r
            txt = re.sub(r"y\(t\)(['\"]+)", repl('y'), txt)
            txt = re.sub(r"u\(t\)(['\"]+)", repl('u'), txt)
            return txt

        def _to_eq(txt):
            lhs_str, rhs_str = (txt.split('=', 1) + ['0'])[:2] if '=' in txt else (txt, '0')
            local_dict = {'t': t, 'y': sp.Function('y'), 'u': sp.Function('u'), 'Derivative': sp.Derivative}
            lhs = sp.sympify(lhs_str, locals=local_dict)
            rhs = sp.sympify(rhs_str, locals=local_dict)
            return sp.Eq(lhs, rhs)

        def _laplace_replace(expr):
            Y, U = sp.symbols('Y U')
            for der in sorted(expr.atoms(sp.Derivative), key=lambda d: len(d.variables), reverse=True):
                base = der.expr
                if base == sp.Function('y')(t) or base == sp.Function('u')(t):
                    n = len(der.variables)
                    expr = expr.xreplace({der: (s**n) * (Y if base == sp.Function('y')(t) else U)})
            expr = expr.xreplace({sp.Function('y')(t): Y, sp.Function('u')(t): U})
            return expr

        parsed = _prime_to_diff(ode_str)
        eq = _to_eq(parsed)

        lhs_s = _laplace_replace(eq.lhs)
        rhs_s = _laplace_replace(eq.rhs)

        Y, U = sp.symbols('Y U')
        tf_expr = sp.simplify(sp.solve(sp.Eq(lhs_s, rhs_s), Y)[0] / U)

        num, den = sp.fraction(sp.together(tf_expr))
        num_coeffs = [float(c) for c in sp.Poly(num, s).all_coeffs()]
        den_coeffs = [float(c) for c in sp.Poly(den, s).all_coeffs()]

        if output_type == "ss" or output_type == "state_space":
            # Convert transfer function to state space
            sys = control.tf(num_coeffs, den_coeffs)
            ss_sys = control.tf2ss(sys)
            return {
                "A": ss_sys.A.tolist(),
                "B": ss_sys.B.tolist(),
                "C": ss_sys.C.tolist(),
                "D": ss_sys.D.tolist()
            }
        else:
            # Return transfer function coefficients
            return {"num": num_coeffs, "den": den_coeffs}


    # --- Time-domain analysis ---
    @staticmethod
    def step_response(data: dict):
        sys = Tools.sysdata_wrapper(data)
        time, response = control.step_response(sys)
        plt.figure()
        plt.plot(time, response)
        plt.title("Step Response")
        plt.xlabel("Time (s)")
        plt.ylabel("Response")
        plt.grid(True)
        image_url = save_figure_to_file(plt, data.get("sid"))
        # Store image URL in data for later retrieval
        if image_url and "image_urls" not in data:
            data["image_urls"] = []
        if image_url:
            data["image_urls"].append(image_url)
        return control.step_response(sys)

    @staticmethod
    def impulse_response(data: dict):
        sys = Tools.sysdata_wrapper(data)
        time, response = control.step_response(sys)
        plt.figure()
        plt.plot(time, response)
        plt.title("Impulse Response")
        plt.xlabel("Time (s)")
        plt.ylabel("Response")
        plt.grid(True)
        image_url = save_figure_to_file(plt, data.get("sid"))
        if image_url and "image_urls" not in data:
            data["image_urls"] = []
        if image_url:
            data["image_urls"].append(image_url)
        return control.impulse_response(sys)

    @staticmethod
    def initial_response(data: dict):
        sys = Tools.sysdata_wrapper(data)
        x0 = data.get("x0")
        T = data.get("T")
        time, response = control.step_response(sys)
        plt.figure()
        plt.plot(time, response)
        plt.title("Initial Response")
        plt.xlabel("Time (s)")
        plt.ylabel("Response")
        plt.grid(True)
        image_url = save_figure_to_file(plt, data.get("sid"))
        if image_url and "image_urls" not in data:
            data["image_urls"] = []
        if image_url:
            data["image_urls"].append(image_url)
        return control.initial_response(sys, T=T, X0=x0)

    # --- Frequency-domain analysis ---
    @staticmethod
    def nyquist(data: dict):
        sys = Tools.sysdata_wrapper(data)
        image_url = save_figure_to_file(plt, data.get("sid"))
        if image_url and "image_urls" not in data:
            data["image_urls"] = []
        if image_url:
            data["image_urls"].append(image_url)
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
        image_url = save_figure_to_file(plt, data.get("sid"))
        if image_url and "image_urls" not in data:
            data["image_urls"] = []
        if image_url:
            data["image_urls"].append(image_url)
        return control.pzmap(sys)

    @staticmethod
    def damp(data: dict):
        sys = Tools.sysdata_wrapper(data)
        return control.damp(sys)

    @staticmethod
    def root_locus(data: dict):
        sys = Tools.sysdata_wrapper(data)
        image_url = save_figure_to_file(plt, data.get("sid"))
        if image_url and "image_urls" not in data:
            data["image_urls"] = []
        if image_url:
            data["image_urls"].append(image_url)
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
    ct.tf, ct.ss, ct.tf2ss, ct.ss2tf, ct.ode2sys,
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
        
        # sid = get_sid_from_config(config)
        # data["sid"] = sid if sid else "sid_fallback"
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

