from pydantic import BaseModel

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

    class Config:
        orm_mode = True

class Token(BaseModel):
    access_token: str
    token_type: str