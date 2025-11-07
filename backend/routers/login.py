# backend\routers\login.py
from fastapi import APIRouter, HTTPException, Depends, HTTPException, status 
from sqlalchemy.orm import Session 
from common.utils.database import engine, get_db, Base 
import models.schemas as schemas 
import models.models as models 
import common.utils.auth as auth 
from datetime import timedelta 
from typing import Optional

router = APIRouter()

Base.metadata.create_all(bind=engine)


@router.post("/register", response_model=schemas.User)
def register(user: schemas.UserCreate, db: Session = Depends(get_db)):
    db_user = db.query(models.User).filter(models.User.username == user.username).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Username already registered")

    hashed_password = auth.get_password_hash(user.password)
    new_user = models.User(username=user.username, hashed_password=hashed_password)

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return new_user


@router.post("/login", response_model=schemas.Token)
def login(user: schemas.UserCreate, db: Session = Depends(get_db)):
    db_user = db.query(models.User).filter(models.User.username == user.username).first()

    if not db_user or not auth.verify_password(user.password, db_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token_expires = timedelta(minutes=auth.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = auth.create_access_token(
        data={"sub": user.username},
        expires_delta=access_token_expires
    )

    return {"access_token": access_token, "token_type": "bearer"}


@router.get("/user/profile", response_model=schemas.User)
def get_user_profile(db: Session = Depends(get_db), current_user: str = Depends(auth.get_current_user)):
    db_user = db.query(models.User).filter(models.User.username == current_user).first()
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")
    return db_user


@router.put("/user/profile", response_model=schemas.User)
def update_user_profile(
    profile_update: schemas.UserProfileUpdate,
    db: Session = Depends(get_db),
    current_user: str = Depends(auth.get_current_user)
):
    db_user = db.query(models.User).filter(models.User.username == current_user).first()
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if profile_update.grade_level is not None:
        db_user.grade_level = profile_update.grade_level
    if profile_update.courses is not None:
        db_user.courses = profile_update.courses
    if profile_update.interests is not None:
        db_user.interests = profile_update.interests
    
    db.commit()
    db.refresh(db_user)
    return db_user
