# backend/routers/forum.py

from fastapi import APIRouter, HTTPException, Depends, status
import uuid
from datetime import datetime
from sqlalchemy.orm import Session
from common.utils.database import get_db
from models import models, schemas
import common.utils.auth as auth

router = APIRouter()

@router.post("/forums", response_model=schemas.Forum)
async def create_forum(
    forum_data: schemas.ForumCreate,
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db)
):
    """Create a new forum post (requires admin approval)"""
    try:
        forum_id = str(uuid.uuid4())

        # Create forum post
        forum = models.Forum(
            id=forum_id,
            title=forum_data.title,
            content=forum_data.content,
            author=current_user,
            status="pending"  # All new forums start as pending
        )

        db.add(forum)
        db.commit()
        db.refresh(forum)

        return forum
    except Exception as e:
        db.rollback()
        print(f"Error creating forum: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to create forum post")

@router.get("/forums", response_model=list[schemas.Forum])
async def get_forums(
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get all approved forums"""
    try:
        forums = db.query(models.Forum).filter(
            models.Forum.status == "approved"
        ).order_by(models.Forum.created_at.desc()).all()

        return forums
    except Exception as e:
        print(f"Error fetching forums: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to fetch forums")

@router.get("/forums/{forum_id}", response_model=schemas.Forum)
async def get_forum(
    forum_id: str,
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get a specific forum post"""
    try:
        forum = db.query(models.Forum).filter(models.Forum.id == forum_id).first()

        if not forum:
            raise HTTPException(status_code=404, detail="Forum not found")

        # Only show approved forums to regular users, unless they're the author
        if forum.status != "approved" and forum.author != current_user:
            raise HTTPException(status_code=403, detail="Forum not available")

        return forum
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error fetching forum: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to fetch forum")

@router.get("/forums/user/pending", response_model=list[schemas.Forum])
async def get_user_pending_forums(
    current_user: str = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get user's pending forum posts"""
    try:
        forums = db.query(models.Forum).filter(
            models.Forum.author == current_user,
            models.Forum.status == "pending"
        ).order_by(models.Forum.created_at.desc()).all()

        return forums
    except Exception as e:
        print(f"Error fetching user pending forums: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to fetch pending forums")
