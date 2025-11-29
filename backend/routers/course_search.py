# backend/routers/course_search.py

from fastapi import APIRouter, HTTPException
from models.schemas import CourseQuery
import os
import json
from common.prompts.prompt import COURSE_SEARCH_PROMPT
from dotenv import load_dotenv
from common.utils.make_llm import llm

# Load environment variables from .env file
load_dotenv()

router = APIRouter()

def load_courses():
    # Corrected path assuming project structure: root/backend/routers/course_search.py and root/frontend/public/content/courses.json
    courses_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'frontend/public/content/courses.json')
    if not os.path.exists(courses_path):
        raise FileNotFoundError(f"Courses file not found at {courses_path}")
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
    except Exception as e:
        print(f"Error in course_search: {str(e)}")  # Log error for debugging
        raise HTTPException(status_code=500, detail="An error occurred in course search")