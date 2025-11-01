# backend/Login/schemas.py

from pydantic import BaseModel

class UserCreate(BaseModel):
    username: str
    password: str

class User(UserCreate):
    id: int

class Token(BaseModel):
    access_token: str
    token_type: str
