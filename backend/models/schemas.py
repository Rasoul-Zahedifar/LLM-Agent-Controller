from pydantic import BaseModel

class ChatQuery(BaseModel):
    query: str
    history: list[dict]
    current_page: str
    page_data: dict

class CourseQuery(BaseModel):
    query: str