import control
from langchain.agents import Tool
import inspect
from parser._ControllerParser import parse_and_execute
import config.variables as var

#Controller Tool
important_functions = [
    control.tf,              # Create a transfer function
    control.ss,              # Create a state-space model
    control.tf2ss,           # Convert transfer function to state-space
    control.ss2tf,           # Convert state-space to transfer function
    control.step_response,   # Compute step response
    control.impulse_response,  # Compute impulse response
    control.initial_response,  # Compute initial response
    control.phase_plane_plot,   # Compute phase plane plot
    control.bode,            # Compute Bode plot
    control.nyquist,         # Compute Nyquist plot
    control.margin,          # Compute gain and phase margins
    control.poles,           # Compute poles of a system
    control.zeros,           # Compute zeros of a system
    control.pzmap,           # Plot pole-zero map
    control.lqr,             # Linear Quadratic Regulator design
    control.acker,           # Pole placement using Ackermann's formula
    control.place,           # Pole placement for state feedback
    control.root_locus,      # Plot root locus
    control.series,          # Connect systems in series
    control.parallel,        # Connect systems in parallel
    control.feedback,        # Connect systems in feedback
    control.dcgain,          # Compute DC gain
    control.damp,            # Compute damping ratio and natural frequency
]

controller_tool = [
    Tool(
        name=func.__name__,  # Use the function name as the tool name
        func=lambda input_string, obj=func: parse_and_execute(obj, input_string),
        description=inspect.getdoc(func) or "No documentation available.")
    for func in important_functions]

tools = [tool.func for tool in controller_tool]
var.tool_names = [tool.name for tool in controller_tool]
controller_tools = [*controller_tool]



