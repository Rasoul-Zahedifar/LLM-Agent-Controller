# backend/models/schemas.py

from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from typing_extensions import TypedDict

class ChatQuery(BaseModel):
    query: str
    history: list[dict]
    current_page: str
    page_data: dict

class CourseQuery(BaseModel):
    query: str

class UserBase(BaseModel):
    username: str

class UserCreate(UserBase):
    password: str

class User(UserBase):
    id: int
    grade_level: Optional[Dict[str, Any]] = None
    courses: Optional[List[str]] = None
    interests: Optional[List[str]] = None

    class Config:
        orm_mode = True

class UserProfileUpdate(BaseModel):
    grade_level: Optional[Dict[str, Any]] = None
    courses: Optional[List[str]] = None
    interests: Optional[List[str]] = None

class Token(BaseModel):
    access_token: str
    token_type: str

class GraphContext(TypedDict):
    username: str
    session_id: str