# backend/models/models.py

from sqlalchemy import Column, Integer, String
from common.utils.database import Base  # Relative import

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    hashed_password = Column(String)
