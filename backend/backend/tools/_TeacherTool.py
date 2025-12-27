from langchain.tools import ToolRuntime, tool
from models.plan import TeachingPlan
from common.prompts.prompt import PLAN_CURRICULUM_PROMPT
from common.utils.make_llm import get_llm_from_context, get_llm
from models.schemas import GraphContext
import db.sessions as db
import uuid

@tool 
def createPlan(user_query: str, runtime: ToolRuntime[GraphContext]):
    """
    Generate a full teaching plan based on the user's topic query.

    Parameters:
    - user_query (str)
    
    Returns:
    - The first step (dict) in created plan if plan generated successfully, otherwise None:
        - current_step_number (int, 1-based)
        - total_steps (int)
        - step (dict)
        - plan_id (str) 
    """

    context = runtime.context
    llm_instance = get_llm_from_context(context) if context else get_llm()
    username = context.get("username")
    sid = context.get("session_id")

    if not username or not sid:
        return {}
    if not user_query:
        return "Error: Missing user_query"

    system_prompt = PLAN_CURRICULUM_PROMPT.format(user_question=user_query)

    plan = llm_instance.with_structured_output(TeachingPlan).invoke(system_prompt)
    plan.id = str(uuid.uuid4())
    plan.current_step_index = 0
    plan_dict = plan.model_dump()

    db.add_plan(username, sid, plan_dict)

    steps = plan_dict.get("steps", [])

    if not steps:
        return None

    return {
        "current_step_number": 1,
        "total_steps": len(steps),
        "step": steps[0],
        "plan_id": plan.id,
    }

@tool
def getPlansTopicList(runtime: ToolRuntime[GraphContext]):
    """
    Return a list of teaching plan IDs and titles.
    """

    context = runtime.context
    username = context.get("username", None)
    sid = context.get("session_id", None)
    if(not username or not sid):
        return []
    
    plans = db.get_plans(username, sid)
    if not plans:
        return []
    
    return [
        {
            "id": plan.get("id"),
            "topic": plan.get("plan")
        }
        for plan in plans
    ]

@tool
def getTeachingPlanByID(plan_id: str, runtime: ToolRuntime[GraphContext]):
    """
    Retrieve a full teaching plan by its ID.

    Parameters:
    - plan_id (str): Unique identifier of the teaching plan to retrieve.

    Returns:
    - The full teaching plan for the given ID if it exists in the current user session, otherwise None.
    """

    context = runtime.context
    username = context.get("username")
    sid = context.get("session_id")

    if not username or not sid:
        return None

    plans = db.get_plans(username, sid)
    if not plans:
        return None

    for plan in plans:
        if plan.get("id", None) == plan_id:
            return plan

    return None

@tool
def updatePlanCurrentStep(
    plan_id: str,
    current_step_index: int,
    runtime: ToolRuntime[GraphContext],
):
    """
    Update the current step index of a teaching plan.

    Parameters:
    - plan_id (str): Unique identifier of the teaching plan to update.
    - current_step_index (int): New index of the current step (0-based). Must be within the range of the plan's steps.
    
    Returns:
    - Success message with updated step index, or an error if the plan is not found or the index is out of range.
    """

    context = runtime.context
    username = context.get("username")
    sid = context.get("session_id")

    if not username or not sid:
        return None

    plans = db.get_plans(username, sid)
    if not plans:
        return None


    res = db.update_plan_progress(username, sid, plan_id, current_step_index)
    if(res.get("error", None) == None):
        return {
            "message": "Plan progress updated",
            "plan_id": plan_id,
            "current_step_index": current_step_index
        }
    else:
        return res
    
@tool
def goToNextPlanStep(
    plan_id: str,
    runtime: ToolRuntime[GraphContext],
):
    """
    Advance the current step index of a teaching plan to the next step and returns the next step.

    Parameters:
    - plan_id (str): Unique identifier of the teaching plan to update.

    Returns:
    - Success message with the new step, or an error if the plan is not found or already at the last step.
    """

    context = runtime.context
    username = context.get("username")
    sid = context.get("session_id")

    if not username or not sid:
        return None

    plans = db.get_plans(username, sid)
    if not plans:
        return {"error": "No plans found"}

    plan = next((p for p in plans if p["id"] == plan_id), None)
    if not plan:
        return {"error": "Plan not found"}

    steps = plan.get("steps", [])
    current_index = plan.get("current_step_index", 0)

    if current_index + 1 >= len(steps):
        return {"error": "Already at the last step"}

    next_index = current_index + 1

    res = db.update_plan_progress(username, sid, plan_id, next_index)
    if res.get("error") is None:
        return {
            "message": "Advanced to next step",
            "plan_id": plan_id,
            "current_step_number": next_index+1,
            "total_steps": len(steps),
            "step": steps[next_index],
        }
    else:
        return res

    
@tool
def getCurrentStep(plan_id: str, runtime: ToolRuntime[GraphContext]):
    """
    Retrieve only the current step of a teaching plan based on its current_step_index.

    Parameters:
    - plan_id (str): Unique identifier of the teaching plan.

    Returns:
    - The current step (dict) if found, otherwise None:
        - current_step_number (int, 1-based)
        - total_steps (int)
        - step (dict)
    """

    context = runtime.context
    username = context.get("username")
    sid = context.get("session_id")

    if not username or not sid:
        return None

    plan = getTeachingPlanByID.func(plan_id, runtime)
    if not plan:
        return None

    steps = plan.get("steps", [])
    current_index = plan.get("current_step_index", 0)

    if current_index < 0 or current_index >= len(steps):
        return None
    
    output = {
        "current_step_number": current_index + 1,
        "total_steps": len(steps),
        "step": steps[current_index],
    }

    return output

    
teacher_tools = [createPlan, getPlansTopicList, getCurrentStep, goToNextPlanStep]