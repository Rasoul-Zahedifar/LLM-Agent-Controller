#backend/tools/_ControllerTool.py
import control
from langchain.tools import BaseTool
import inspect
# from parser._ControllerParser import parse_and_execute
import config.variables as var
from typing import Callable
import matplotlib.pyplot as plt
import io
import base64

#Controller Tool
important_functions = [
    # System creation & conversion
    control.tf,
    control.ss,
    control.tf2ss,
    control.ss2tf,

    # Time-domain analysis
    control.step_response,
    control.impulse_response,
    control.initial_response,

    # Frequency-domain analysis
    control.nyquist,
    control.margin,
    control.frequency_response,

    # Stability & poles/zeros
    control.poles,
    control.zeros,
    control.pzmap,
    control.damp,
    control.root_locus,

    # Control design
    control.lqr,
    control.dlqr,
    control.acker,
    control.place,
    control.place_varga,
    control.lqe,
    control.dlqe,
    control.h2syn,
    control.hinfsyn,

    # Utilities
    control.dcgain,
    control.evalfr,
    control.ctrb,
    control.obsv,
    control.lyap,
    control.dlyap,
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
    name: str = "control_tool"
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
        description=inspect.getdoc(func) or "No documentation available.")
    for func in important_functions]

tools = [tool.func for tool in controller_tool]
var.tool_names = [tool.name for tool in controller_tool]
controller_tools = [*controller_tool]
