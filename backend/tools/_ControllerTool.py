#backend/tools/_ControllerTool.py
import control
from langchain.agents import Tool
import inspect
from parser._ControllerParser import parse_and_execute
import config.variables as var

#Controller Tool
important_functions = [
    # System creation & conversion
    control.tf,
    control.ss,
    control.tf2ss,
    control.ss2tf,
    control.zpk,
    control.minreal,

    # Time-domain analysis
    control.step_response,
    control.impulse_response,
    control.initial_response,
    control.forced_response,

    # Frequency-domain analysis
    control.nyquist,
    control.margin,
    control.frequency_response,

    # Stability & poles/zeros
    control.poles,
    control.zeros,
    control.pzmap,
    control.damp,
    control.rlocus,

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

controller_tool = [
    Tool(
        name=func.__name__,
        func=lambda input_string, obj=func: parse_and_execute(obj, input_string),
        description=inspect.getdoc(func) or "No documentation available.")
    for func in important_functions]

tools = [tool.func for tool in controller_tool]
var.tool_names = [tool.name for tool in controller_tool]
controller_tools = [*controller_tool]
