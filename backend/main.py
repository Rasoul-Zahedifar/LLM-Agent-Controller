# backend/main.py

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import feedback, course_search, chatbot

app = FastAPI()

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(feedback.router, prefix="/api", tags=["feedback"])
app.include_router(course_search.router, prefix="/api", tags=["course_search"])
app.include_router(chatbot.router, prefix="/api", tags=["chat"])

@app.post("/api/course_search")
async def course_search(query: CourseQuery):
    try:
        # Filter active courses
        active_courses = [c for c in courses if c.get('active', False)]
        
        if not active_courses:
            return {"match": False, "slug": "", "suggestion": "", "message": "No active courses available at this time."}
        
        courses_list = "\n".join([f"- {c['title']}: {c['description']} (slug: {c['slug']}, active: {c['active']})" for c in active_courses])
        full_prompt = course_search_prompt.format(courses_list=courses_list, query=query.query)
        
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

@app.post("/api/feedback")
@limiter.limit("5/minute")
async def feedback(request: Request, name: str = Form(...), email: EmailStr = Form(...), message: str = Form(...), image: UploadFile = File(None)):
    try:
        send_feedback_email(name, email, message, image)
        return {"message": "Feedback sent successfully"}
    except Exception:
        raise HTTPException(status_code=500, detail="An error occurred while sending feedback")
