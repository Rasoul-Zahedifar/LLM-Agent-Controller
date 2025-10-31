#backend/tools/_ControllerTool.py
import control
from control import TimeResponseData
from langchain.tools import BaseTool
import yaml
# from parser._ControllerParser import parse_and_execute
import config.variables as var
from typing import Callable
import matplotlib.pyplot as plt
import io
import base64
import uuid
import os


with open('config/tools_description.yaml', 'r') as f:
    tools_description = yaml.safe_load(f)['tools_description']

class Tools:
    system_registry = {}
    functions = []

    def __init__(self):
        nonObjInputFuncs = [control.tf2ss,
                            control.ss2tf, control.lqr, control.dlqr,
                            control.acker, control.place, control.place_varga,
                            control.lqe, control.dlqe, control.ctrb,
                            control.obsv, control.lyap, control.dlyap]
        sysInputFuncs = [control.step_response, control.impulse_response, control.initial_response,
                         control.nyquist, control.margin, control.frequency_response,
                         control.poles, control.zeros, control.pzmap,
                         control.damp, control.root_locus, control.h2syn,
                         control.hinfsyn, control.dcgain, control.evalfr]

        self.add_function(lambda num, den: self.create_system("transfer_function", {"num":num, "den":den}),
                          control.tf.__name__, 
                          tools_description[control.tf.__name__])
        self.add_function(lambda A, B, C, D: self.create_system("state_space", {"A":A, "B":B, "C":C, "D":D}),
                          control.ss.__name__,
                          tools_description[control.ss.__name__])

        # functions that doesn't require object as input
        for func in nonObjInputFuncs:
            self.add_function(func, func.__name__, tools_description[func.__name__])


        # functions that require sysData as input
        def make_sys_func(func):
            return lambda sys_id, **kwargs: func(self.get_system(sys_id), **kwargs)
        for sysFunc in sysInputFuncs:
            self.add_function(make_sys_func(sysFunc), sysFunc.__name__, tools_description[sysFunc.__name__])

    def add_function(self, func, name, description):
        self.functions.append(ControlTool(name=name, func=func, description=description))

    def register_system(self, sys):
        """Store control system object and return an ID string."""
        sys_id = f"sys_{uuid.uuid4().hex[:8]}"
        self.system_registry[sys_id] = sys
        return sys_id

    def get_system(self, sys_id):
        """Retrieve a system object by ID."""
        return self.system_registry.get(sys_id)
        
    def create_system(self, type: str, data: dict):
        """Create and register a linear system model, returning its unique system ID."""
        sys = None

        # Explicitly handle type argument first
        if type == "transfer_function" and "num" in data and "den" in data:
            sys = control.tf(data["num"], data["den"])
        elif type == "state_space" and all(k in data for k in ("A", "B", "C", "D")):
            sys = control.ss(data["A"], data["B"], data["C"], data["D"])
        else:
            # Fallback: infer type automatically from provided keys
            if "num" in data and "den" in data:
                sys = control.tf(data["num"], data["den"])
            elif all(k in data for k in ("A", "B", "C", "D")):
                sys = control.ss(data["A"], data["B"], data["C"], data["D"])
            else:
                raise ValueError("Invalid system data. Provide valid parameters for transfer function or state-space")

        return {
            "sys_id": self.register_system(sys),
            "system": sys
        }

def handle_plot(result):
    img_dir = os.path.join(var.out_dir, "Images")
    img_path = os.path.join(img_dir, f"img_{var.index_image}.png")

    if isinstance(result, TimeResponseData):
        time, response = result
        plt.figure()
        plt.plot(time, response)
        plt.title('Response of System')
        plt.xlabel('Time (s)')
        plt.ylabel('Output')
        plt.grid(True)
        plt.savefig(img_path)
        plt.close()
        print("Saved TimeResponse image at:", img_path)

    elif plt.get_fignums():
        current_fig = plt.gcf()
        if len(current_fig.get_axes()) > 0:
            plt.savefig(img_path)
            plt.close()
            print("Saved plot image at:", img_path)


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
            
            handle_plot(result)

            # Handle matplotlib figure result
            if "pyplot" in str(type(result)) or plt.get_fignums():
                return figure_to_base64()
            return str(result)
        except Exception as e:
            return f"Error: {e}"

    async def _arun(self, **kwargs) -> any:
        raise NotImplementedError("Async execution not supported yet.")

tools = Tools()
controller_tool = tools.functions
tools = [tool.func for tool in controller_tool]
var.tool_names = [tool.name for tool in controller_tool]
controller_tools = [*controller_tool]
