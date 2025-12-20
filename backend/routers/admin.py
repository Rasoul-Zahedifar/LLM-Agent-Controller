# backend/routers/admin.py

from fastapi import APIRouter, HTTPException, Depends, status
from sqlalchemy.orm import Session
from common.utils.database import get_db
import models.models as models
from .login import get_current_admin

router = APIRouter()


@router.post("/login")
def admin_login(request: dict):
    """Admin login with password"""
    # Simple admin password check - in production, use proper authentication
    ADMIN_PASSWORD = "admin123"  # Change this in production
    password = request.get("password")

    if password == ADMIN_PASSWORD:
        # Create a simple admin token (in production, use JWT)
        import secrets
        admin_token = secrets.token_hex(32)
        return {"admin_token": admin_token, "message": "Admin login successful"}
    else:
        raise HTTPException(status_code=401, detail="Invalid admin password")


@router.get("/stats")
def get_admin_stats(
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Get admin statistics"""
    try:
        user_count = db.query(models.User).count()
        return {"user_count": user_count}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error: {str(e)}")


@router.get("/users")
def get_all_users(
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Get all users for admin"""
    try:
        users = db.query(models.User).all()
        return [
            {
                "id": user.id,
                "username": user.username,
                "grade_level": user.grade_level,
                "courses": user.courses,
                "created_at": user.created_at
            }
            for user in users
        ]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error: {str(e)}")
