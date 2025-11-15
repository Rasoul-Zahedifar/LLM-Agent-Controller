# backend/backend/tools/_DebuggerTool.py

from langchain.agents import Tool
from langchain.tools import BaseTool
from typing import Dict
from langchain_experimental.utilities import PythonREPL
from common.config.constants import ERRORANALYSIS_TOOL_NAME, ERRORANALYSIS_TOOL_DESCRIPTION, REPL_TOOL_NAME, REPL_TOOL_DESCRIPTION, ERROR_ANALYSIS_TOOL_NAME, ERROR_ANALYSIS_TOOL_DESCRIPTION 

#Debugger Tool
class ErrorAnalysisTool(BaseTool):
    name: str = ERRORANALYSIS_TOOL_NAME
    description: str = ERRORANALYSIS_TOOL_DESCRIPTION

    def _run(self, error_explanation: str) -> Dict[str, str]:
        explanation_lower = error_explanation.lower()

        if "malformed node or string" in explanation_lower:
            category = "Input Error"
            details = "This error occurs when the input format is not compatible with the expected syntax or structure, such as an incorrectly formatted function call or expression."
            hint = "Hint: You must present a new correct input and code to test the correction using repl_tool."
        elif "syntax" in explanation_lower:
            category = "Syntax Error"
            details = "This error occurs when there is an issue with the structure of the code, such as missing colons, parentheses, or incorrect indentation."
            hint = "Hint: Review the syntax carefully, ensuring proper indentation, punctuation, and structure. Test the corrected code using repl_tool."
        elif "type" in explanation_lower:
            category = "Type Error"
            details = "This error occurs when an operation is performed on incompatible data types, such as adding a string to an integer."
            hint = "Hint: Check data types involved in the operation and ensure they are compatible. Correct the data types and test with repl_tool."
        elif "input" in explanation_lower or "malformed" in explanation_lower:
            category = "Input Error"
            details = "This error happens when the provided input format is incorrect or unexpected by the function or operation."
            hint = "Hint: Verify the input format matches the expected structure. Modify the input and test with repl_tool."
        elif "attribute" in explanation_lower:
            category = "Attribute Error"
            details = "This error occurs when an invalid attribute reference is made, typically when trying to access an attribute that does not exist for an object."
            hint = "Hint: Ensure the attribute exists for the object. Check for typos and correct the attribute reference before testing with repl_tool."
        else:
            category = "Execution Error"
            details = "This is a general error that occurs during the execution of code, often related to runtime conditions not handled by the code."
            hint = "Hint: Review the code for unhandled exceptions or runtime issues. Apply fixes and test using repl_tool."

        return {"category": category, "explanation": details, "hint": hint}

    async def _arun(self, error_explanation: str) -> Dict[str, str]:
        # For asynchronous environments
        return self._run(error_explanation)

python_repl = PythonREPL()
repl_tool = Tool(
    name=REPL_TOOL_NAME,
    func=python_repl.run,
    description=REPL_TOOL_DESCRIPTION
)

error_analysis_tool = Tool(
    name=ERROR_ANALYSIS_TOOL_NAME,
    func=ErrorAnalysisTool()._run,
    description=ERROR_ANALYSIS_TOOL_DESCRIPTION
)

debugger_tools = [repl_tool, error_analysis_tool]