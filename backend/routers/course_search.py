from fastapi import APIRouter, HTTPException
from models.schemas import CourseQuery
import os
import json
<<<<<<< HEAD
from common.prompts.prompt import COURSE_SEARCH_PROMPT
from langchain_openai import ChatOpenAI
=======
from common.prompts.prompt import course_search_prompt
from common.config.variables import get_llm
>>>>>>> ade25a5a4280c9fe13065b27d75434c71708cf89

from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

router = APIRouter()

llm = get_llm()

def load_courses():
    courses_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'frontend/public/content/courses.json')
    with open(courses_path, 'r') as f:
        courses = json.load(f)
    
    return courses

@router.post("/course_search")
async def course_search(query: CourseQuery):
    try:
        courses = load_courses()

        # Filter active courses
        active_courses = [c for c in courses if c.get('active', False)]
        
        if not active_courses:
            return {"match": False, "slug": "", "suggestion": "", "message": "No active courses available at this time."}
        
        courses_list = "\n".join([f"- {c['title']}: {c['description']} (slug: {c['slug']}, active: {c['active']})" for c in active_courses])
        full_prompt = COURSE_SEARCH_PROMPT.format(courses_list=courses_list, query=query.query)
        
        response = llm.invoke(full_prompt)
        output = response.content.strip()
        
        if output.startswith("MATCH:"):
            parts = output.split(":", 2)
            return {"match": True, "slug": parts[1], "message": parts[2]}
        elif output.startswith("NO_MATCH:"):
            parts = output.split(":", 3)
            # Validate that the suggested slug is actually from an active course
            suggested_slug = parts[1]
            if not any(c['slug'] == suggested_slug for c in active_courses):
                # Fallback to first active course if LLM suggests invalid slug
                suggested_slug = active_courses[0]['slug']
                parts[1] = suggested_slug
                parts[2] = active_courses[0]['title']
            return {"match": False, "slug": parts[1], "suggestion": parts[2], "message": parts[3]}
        else:
            raise ValueError("Invalid output format")
    except Exception:
        raise HTTPException(status_code=500, detail="An error occurred in course search")