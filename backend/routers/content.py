# backend/routers/content.py

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from typing import List, Optional
from pathlib import Path
import json
import os
from datetime import datetime
import io

from common.utils.database import get_db, engine, Base
import models.models as models
from common.utils import auth

router = APIRouter()

# Create tables if they don't exist
Base.metadata.create_all(bind=engine)

# File size limits (in bytes)
MAX_VIDEO_SIZE = 200 * 1024 * 1024  # 200MB
MAX_IMAGE_SIZE = 10 * 1024 * 1024   # 10MB per image
MAX_DOCUMENT_SIZE = 20 * 1024 * 1024  # 20MB per document

# File count limits
MAX_IMAGE_COUNT = 3
MAX_DOCUMENT_COUNT = 5

def get_current_user(username: str = Depends(auth.get_current_active_user), db: Session = Depends(get_db)):
    """Get current user model from username"""
    user = db.query(models.User).filter(models.User.username == username).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user

def _content_rating_stats(ratings_list):
    if not ratings_list:
        return 0.0, 0
    total = sum(r.rating for r in ratings_list)
    return round(total / len(ratings_list), 1), len(ratings_list)

@router.get("/contents")
async def get_all_contents(db: Session = Depends(get_db)):
    """Get all contents for display in 'All Contents' section"""
    try:
        contents = db.query(models.Content).all()
        result = []
        for content in contents:
            ratings_list = content.ratings if hasattr(content, 'ratings') else []
            avg, count = _content_rating_stats(ratings_list)
            result.append({
                "id": content.id,
                "title": content.title,
                "content": content.content,
                "author": content.author,
                "created_at": content.created_at.isoformat(),
                "type": content.type,
                "content_blocks": content.content_blocks,
                "status": content.status,
                "rating": avg,
                "rating_count": count
            })
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching contents: {str(e)}")

@router.get("/contents/user")
async def get_user_contents(current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Get contents created by the current user"""
    try:
        contents = db.query(models.Content).filter(models.Content.author == current_user.username).all()
        result = []
        for content in contents:
            ratings_list = content.ratings if hasattr(content, 'ratings') else []
            avg, count = _content_rating_stats(ratings_list)
            result.append({
                "id": content.id,
                "title": content.title,
                "content": content.content,
                "author": content.author,
                "created_at": content.created_at.isoformat(),
                "type": content.type,
                "content_blocks": content.content_blocks,
                "status": content.status,
                "rating": avg,
                "rating_count": count
            })
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching user contents: {str(e)}")

@router.post("/contents")
async def create_content(
    title: str = Form(...),
    type: str = Form(...),
    content: str = Form(...),
    contentBlocks: str = Form(...),
    files: List[UploadFile] = File(None),
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create new content with file uploads"""
    try:
        # Parse content blocks
        content_blocks = json.loads(contentBlocks)

        # Validate file limits
        image_count = 0
        document_count = 0
        total_video_size = 0

        for block in content_blocks:
            if block.get('type') in ['media', 'video', 'image'] and block.get('file_name'):
                file_ext = Path(block['file_name']).suffix.lower()
                if file_ext in ['.mp4', '.webm', '.ogg', '.avi', '.mov']:
                    # This is a video - will be counted in total size
                    pass
                elif file_ext in ['.jpg', '.jpeg', '.png', '.gif', '.webp']:
                    image_count += 1
                    if image_count > MAX_IMAGE_COUNT:
                        raise HTTPException(
                            status_code=400,
                            detail=f"Maximum {MAX_IMAGE_COUNT} images allowed per content"
                        )
            elif block.get('type') == 'document' and block.get('file_name'):
                document_count += 1
                if document_count > MAX_DOCUMENT_COUNT:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Maximum {MAX_DOCUMENT_COUNT} documents allowed per content"
                    )

        # Create content record first
        initial_status = "approved"

        new_content = models.Content(
            title=title,
            content=content,
            type=type,
            author=current_user.username,
            content_blocks=json.dumps(content_blocks),
            status=initial_status,
            created_at=datetime.now()
        )

        db.add(new_content)
        db.commit()
        db.refresh(new_content)

        # Handle file uploads and save to database
        file_index = 0
        if files:
            # Process all blocks and match files with blocks that have file_name
            # Frontend sends type: 'video', 'image', 'document' (not 'media')
            for block in content_blocks:
                if block.get('type') in ['media', 'document', 'video', 'image'] and block.get('file_name') and file_index < len(files):
                    file = files[file_index]
                    if file and file.filename:
                        # Read file content
                        file_content = await file.read()
                        file_size = len(file_content)

                        # Validate file size
                        file_ext = Path(file.filename).suffix.lower()
                        if file_ext in ['.mp4', '.webm', '.ogg', '.avi', '.mov']:
                            # Video file
                            total_video_size += file_size
                            if total_video_size > MAX_VIDEO_SIZE:
                                db.delete(new_content)
                                db.commit()
                                raise HTTPException(
                                    status_code=400,
                                    detail=f"Total video size exceeds {MAX_VIDEO_SIZE // (1024*1024)}MB limit"
                                )
                            file_type = 'video'
                        elif file_ext in ['.jpg', '.jpeg', '.png', '.gif', '.webp']:
                            # Image file
                            if file_size > MAX_IMAGE_SIZE:
                                db.delete(new_content)
                                db.commit()
                                raise HTTPException(
                                    status_code=400,
                                    detail=f"Image size exceeds {MAX_IMAGE_SIZE // (1024*1024)}MB limit"
                                )
                            file_type = 'image'
                        elif file_ext in ['.txt', '.doc', '.docx', '.ppt', '.pptx', '.pdf']:
                            # Document file
                            if file_size > MAX_DOCUMENT_SIZE:
                                db.delete(new_content)
                                db.commit()
                                raise HTTPException(
                                    status_code=400,
                                    detail=f"Document size exceeds {MAX_DOCUMENT_SIZE // (1024*1024)}MB limit"
                                )
                            file_type = 'document'
                        else:
                            db.delete(new_content)
                            db.commit()
                            raise HTTPException(
                                status_code=400,
                                detail=f"Unsupported file type: {file_ext}"
                            )

                        # Save file to database
                        content_file = models.ContentFile(
                            content_id=new_content.id,
                            filename=file.filename,
                            file_data=file_content,
                            file_type=file_type,
                            file_size=file_size,
                            mime_type=file.content_type or 'application/octet-stream'
                        )

                        db.add(content_file)
                        db.commit()  # Commit to get the file ID
                        db.refresh(content_file)

                        # Update block with file ID for retrieval
                        block['file_id'] = content_file.id
                        block['file_name'] = file.filename
                        file_index += 1

        # Update content blocks with file IDs
        new_content.content_blocks = json.dumps(content_blocks)
        db.commit()

        return {
            "id": new_content.id,
            "title": new_content.title,
            "content": new_content.content,
            "author": new_content.author,
            "created_at": new_content.created_at.isoformat(),
            "type": new_content.type,
            "content_blocks": new_content.content_blocks,
            "status": new_content.status,
            "message": "Content created successfully."
        }

    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error creating content: {str(e)}")

@router.put("/contents/{content_id}")
async def update_content(
    content_id: int,
    title: str = Form(...),
    type: str = Form(...),
    content: str = Form(...),
    contentBlocks: str = Form(...),
    files: List[UploadFile] = File(None),
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update content (only by author)"""
    try:
        # Get existing content
        existing_content = db.query(models.Content).filter(models.Content.id == content_id).first()
        if not existing_content:
            raise HTTPException(status_code=404, detail="Content not found")

        # Check if user is the author
        if existing_content.author != current_user.username:
            raise HTTPException(status_code=403, detail="Not authorized to edit this content")

        # Parse content blocks
        content_blocks = json.loads(contentBlocks)

        # Handle file uploads and save to database
        file_index = 0
        total_video_size = 0
        if files:
            # Find blocks that have files and match them with uploaded files
            # Frontend sends type: 'video', 'image', 'document' (not 'media')
            blocks_with_files = [block for block in content_blocks if block.get('type') in ['media', 'document', 'video', 'image'] and block.get('file_name')]

            for block in blocks_with_files:
                if file_index < len(files):
                    file = files[file_index]
                    if file and file.filename:
                        # Read file content
                        file_content = await file.read()
                        file_size = len(file_content)

                        # Validate file size
                        file_ext = Path(file.filename).suffix.lower()
                        if file_ext in ['.mp4', '.webm', '.ogg', '.avi', '.mov']:
                            # Video file
                            total_video_size += file_size
                            if total_video_size > MAX_VIDEO_SIZE:
                                db.rollback()
                                raise HTTPException(
                                    status_code=400,
                                    detail=f"Total video size exceeds {MAX_VIDEO_SIZE // (1024*1024)}MB limit"
                                )
                            file_type = 'video'
                        elif file_ext in ['.jpg', '.jpeg', '.png', '.gif', '.webp']:
                            # Image file
                            if file_size > MAX_IMAGE_SIZE:
                                db.rollback()
                                raise HTTPException(
                                    status_code=400,
                                    detail=f"Image size exceeds {MAX_IMAGE_SIZE // (1024*1024)}MB limit"
                                )
                            file_type = 'image'
                        elif file_ext in ['.txt', '.doc', '.docx', '.ppt', '.pptx', '.pdf']:
                            # Document file
                            if file_size > MAX_DOCUMENT_SIZE:
                                db.rollback()
                                raise HTTPException(
                                    status_code=400,
                                    detail=f"Document size exceeds {MAX_DOCUMENT_SIZE // (1024*1024)}MB limit"
                                )
                            file_type = 'document'
                        else:
                            db.rollback()
                            raise HTTPException(
                                status_code=400,
                                detail=f"Unsupported file type: {file_ext}"
                            )

                        # Save file to database
                        content_file = models.ContentFile(
                            content_id=content_id,
                            filename=file.filename,
                            file_data=file_content,
                            file_type=file_type,
                            file_size=file_size,
                            mime_type=file.content_type or 'application/octet-stream'
                        )

                        db.add(content_file)
                        db.commit()
                        db.refresh(content_file)

                        # Update block with file ID for retrieval
                        block['file_id'] = content_file.id
                        block['file_name'] = file.filename
                        file_index += 1

        # Update content
        existing_content.title = title
        existing_content.content = content
        existing_content.type = type
        existing_content.content_blocks = json.dumps(content_blocks)
        existing_content.updated_at = datetime.now()

        db.commit()
        db.refresh(existing_content)

        return {
            "id": existing_content.id,
            "title": existing_content.title,
            "content": existing_content.content,
            "author": existing_content.author,
            "created_at": existing_content.created_at.isoformat(),
            "updated_at": existing_content.updated_at.isoformat(),
            "type": existing_content.type,
            "content_blocks": existing_content.content_blocks,
            "status": existing_content.status,
            "message": "Content updated successfully."
        }

    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error updating content: {str(e)}")

@router.delete("/contents/{content_id}")
async def delete_content(
    content_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete content (only by author)"""
    try:
        content = db.query(models.Content).filter(models.Content.id == content_id).first()
        if not content:
            raise HTTPException(status_code=404, detail="Content not found")

        # Check if user is the author
        if content.author != current_user.username:
            raise HTTPException(status_code=403, detail="Not authorized to delete this content")

        db.delete(content)
        db.commit()

        return {"message": "Content deleted successfully"}

    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error deleting content: {str(e)}")

# Rating endpoints
@router.post("/contents/{content_id}/rate")
async def rate_content(
    content_id: int,
    rating_data: dict,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Rate a content (1-5 stars)"""
    rating = rating_data.get('rating')
    if not rating or not isinstance(rating, int) or rating < 1 or rating > 5:
        raise HTTPException(status_code=400, detail="Rating must be an integer between 1 and 5")

    try:
        # Check if content exists
        content = db.query(models.Content).filter(models.Content.id == content_id).first()
        if not content:
            raise HTTPException(status_code=404, detail="Content not found")

        # Check if user already rated this content
        existing_rating = db.query(models.ContentRating).filter(
            models.ContentRating.content_id == content_id,
            models.ContentRating.user_id == current_user.username
        ).first()

        if existing_rating:
            # Update existing rating
            existing_rating.rating = rating
            existing_rating.created_at = datetime.now()
        else:
            # Create new rating
            new_rating = models.ContentRating(
                content_id=content_id,
                user_id=current_user.username,
                rating=rating
            )
            db.add(new_rating)

        db.commit()
        return {"message": "Rating submitted successfully"}

    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error submitting rating: {str(e)}")

@router.get("/contents/{content_id}/rating")
async def get_content_rating(
    content_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get rating statistics and user rating for a content"""
    try:
        ratings = db.query(models.ContentRating).filter(models.ContentRating.content_id == content_id).all()

        # Get user rating
        user_rating = db.query(models.ContentRating).filter(
            models.ContentRating.content_id == content_id,
            models.ContentRating.user_id == current_user.username
        ).first()

        if not ratings:
            return {
                "average_rating": 0,
                "total_ratings": 0,
                "user_rating": user_rating.rating if user_rating else 0,
                "rating_distribution": {1: 0, 2: 0, 3: 0, 4: 0, 5: 0}
            }

        total_ratings = len(ratings)
        average_rating = sum(r.rating for r in ratings) / total_ratings

        distribution = {1: 0, 2: 0, 3: 0, 4: 0, 5: 0}
        for rating in ratings:
            distribution[rating.rating] += 1

        return {
            "average_rating": round(average_rating, 1),
            "total_ratings": total_ratings,
            "user_rating": user_rating.rating if user_rating else 0,
            "rating_distribution": distribution
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching rating: {str(e)}")

# Comment endpoints
@router.post("/contents/{content_id}/comments")
async def add_comment(
    content_id: int,
    comment_data: dict,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Add a comment to content"""
    comment = comment_data.get('comment', '').strip()
    if not comment:
        raise HTTPException(status_code=400, detail="Comment cannot be empty")

    if len(comment.strip()) > 500:
        raise HTTPException(status_code=400, detail="Comment cannot exceed 500 characters")

    try:
        # Check if content exists
        content = db.query(models.Content).filter(models.Content.id == content_id).first()
        if not content:
            raise HTTPException(status_code=404, detail="Content not found")

        # Create new comment
        new_comment = models.ContentComment(
            content_id=content_id,
            user_id=current_user.username,
            comment=comment.strip()
        )

        db.add(new_comment)
        db.commit()
        db.refresh(new_comment)

        return {
            "id": new_comment.id,
            "comment": new_comment.comment,
            "user_id": new_comment.user_id,
            "created_at": new_comment.created_at.isoformat()
        }

    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error adding comment: {str(e)}")

@router.get("/contents/{content_id}/comments")
async def get_content_comments(
    content_id: int,
    db: Session = Depends(get_db)
):
    """Get all comments for a content"""
    try:
        comments = db.query(models.ContentComment).filter(
            models.ContentComment.content_id == content_id
        ).order_by(models.ContentComment.created_at.desc()).all()

        return [
            {
                "id": comment.id,
                "comment": comment.comment,
                "user_id": comment.user_id,
                "created_at": comment.created_at.isoformat()
            }
            for comment in comments
        ]

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching comments: {str(e)}")

@router.delete("/comments/{comment_id}")
async def delete_comment(
    comment_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a comment (only by comment author)"""
    try:
        comment = db.query(models.ContentComment).filter(models.ContentComment.id == comment_id).first()
        if not comment:
            raise HTTPException(status_code=404, detail="Comment not found")

        # Check if user is the comment author
        if comment.user_id != current_user.username:
            raise HTTPException(status_code=403, detail="Not authorized to delete this comment")

        db.delete(comment)
        db.commit()

        return {"message": "Comment deleted successfully"}

    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error deleting comment: {str(e)}")

@router.get("/files/{file_id}")
async def get_file(
    file_id: int,
    db: Session = Depends(get_db)
):
    """Get file content by ID"""
    try:
        content_file = db.query(models.ContentFile).filter(models.ContentFile.id == file_id).first()
        if not content_file:
            raise HTTPException(status_code=404, detail="File not found")

        # Return file as streaming response
        return StreamingResponse(
            io.BytesIO(content_file.file_data),
            media_type=content_file.mime_type,
            headers={"Content-Disposition": f"inline; filename={content_file.filename}"}
        )

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error retrieving file: {str(e)}")

@router.get("/contents/{content_id}/ownership")
async def check_content_ownership(
    content_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Check if current user owns the content"""
    try:
        content = db.query(models.Content).filter(models.Content.id == content_id).first()
        if not content:
            raise HTTPException(status_code=404, detail="Content not found")

        return {"is_owner": content.author == current_user.username}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error checking ownership: {str(e)}")