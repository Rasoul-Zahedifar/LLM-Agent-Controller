# backend/routers/admin.py

from fastapi import APIRouter, HTTPException, Depends, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from common.utils.database import get_db
import models.models as models
import models.schemas as schemas
import common.utils.auth as auth
from .login import get_current_admin
import json
import os

router = APIRouter()


def _content_file_path(filename: str) -> str:
    return os.path.join(
        os.path.dirname(__file__),
        '..',
        '..',
        'frontend',
        'public',
        'content',
        filename
    )


def _load_json_file(path: str, default):
    try:
        with open(path, 'r', encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return default


def _build_question_counts_by_course():
    quiz_data = _load_json_file(_content_file_path('quiz.json'), {})
    sections = quiz_data.get('sections', []) if isinstance(quiz_data, dict) else []
    question_counts = {}

    if not isinstance(sections, list):
        return question_counts

    for section in sections:
        if not isinstance(section, dict):
            continue

        course_slug = str(section.get('course') or '').strip()
        if not course_slug:
            continue

        problems = section.get('problems')
        question_counts[course_slug] = len(problems) if isinstance(problems, list) else 0

    return question_counts


def get_course_info():
    """Get course information including titles and question counts"""
    courses = _load_json_file(_content_file_path('courses.json'), [])
    question_counts = _build_question_counts_by_course()

    if isinstance(courses, list):
        course_info = {}
        for course in courses:
            if not isinstance(course, dict):
                continue

            course_slug = str(course.get('slug') or '').strip()
            if not course_slug:
                continue

            course_title = str(course.get('title') or course_slug).strip()
            if not course_title:
                course_title = course_slug

            course_info[course_slug] = {
                'title': course_title,
                'total_questions': int(question_counts.get(course_slug, 0)),
                'active': bool(course.get('active', True)),
            }

        if course_info:
            return course_info

    # Safe fallback if courses.json is missing/corrupt.
    return {
        'ackermann': {'title': "Ackermann's Formula", 'total_questions': 2, 'active': True},
        'pole-placement': {'title': 'Pole Placement', 'total_questions': 2, 'active': True},
        'step-response': {'title': 'Step Response', 'total_questions': 2, 'active': True},
    }


def get_valid_question_categories():
    """Get valid question categories from courses.json in journey order."""
    courses = _load_json_file(_content_file_path('courses.json'), [])
    if isinstance(courses, list):
        valid_categories = []
        seen = set()

        for course in courses:
            if not isinstance(course, dict):
                continue

            slug = str(course.get('slug') or '').strip()
            if slug and slug not in seen:
                valid_categories.append(slug)
                seen.add(slug)

        if valid_categories:
            return valid_categories

    # Safe fallback if courses.json is missing/corrupt.
    return ['ackermann', 'pole-placement', 'step-response', 'bode-plot']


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
                "email": user.email,
                "is_active": user.is_active,
                "is_teacher": bool(user.is_teacher),
                "score": user.score,
                "grade_level": user.grade_level,
                "courses": user.courses,
                "interests": user.interests,
                "locked_lessons": user.locked_lessons,
                "created_at": user.created_at
            }
            for user in users
        ]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error: {str(e)}")


@router.delete("/users/{user_id}")
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Delete a user and all related data"""
    try:
        # Find the user
        user = db.query(models.User).filter(models.User.id == user_id).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        # Delete related data first (cascade delete)
        # Delete quiz answers
        db.query(models.QuizAnswer).filter(models.QuizAnswer.username == user.username).delete()
        db.query(models.JourneyQuizAttempt).filter(models.JourneyQuizAttempt.username == user.username).delete()

        # Delete chat messages
        db.query(models.ChatMessage).filter(models.ChatMessage.username == user.username).delete()

        # Delete notifications
        db.query(models.Notification).filter(models.Notification.username == user.username).delete()

        # Delete user preferences
        db.query(models.UserPreference).filter(models.UserPreference.username == user.username).delete()

        # Delete UI settings
        db.query(models.UISettings).filter(models.UISettings.username == user.username).delete()

        # Finally delete the user
        db.delete(user)
        db.commit()

        return {"message": f"User {user.username} and all related data deleted successfully"}

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error deleting user: {str(e)}")


@router.patch("/users/{user_id}/toggle-status")
def toggle_user_status(
    user_id: int,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Toggle user active/inactive status"""
    try:
        # Find the user
        user = db.query(models.User).filter(models.User.id == user_id).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        # Toggle the active status
        user.is_active = not user.is_active
        db.commit()

        status_text = "activated" if user.is_active else "deactivated"
        return {"message": f"User {user.username} has been {status_text}", "is_active": user.is_active}

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error toggling user status: {str(e)}")


@router.patch("/users/{user_id}/toggle-teacher")
def toggle_user_teacher_status(
    user_id: int,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Toggle user teacher approval status."""
    try:
        user = db.query(models.User).filter(models.User.id == user_id).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        user.is_teacher = not bool(user.is_teacher)
        db.commit()

        status_text = "approved as teacher" if user.is_teacher else "removed from teacher access"
        return {
            "message": f"User {user.username} has been {status_text}",
            "is_teacher": bool(user.is_teacher),
        }
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error toggling teacher status: {str(e)}")


@router.get("/monitoring/top-users")
def get_top_users(
    limit: int = 10,
    offset: int = 0,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Get top users by score"""
    try:
        users = db.query(models.User).filter(models.User.is_active == True).order_by(
            models.User.score.desc().nullslast()
        ).offset(offset).limit(min(limit, 100)).all()

        # Calculate proper ranking with ties (considering offset for global ranking)
        ranked_users = []
        current_rank = offset  # Start from the offset position
        previous_score = None

        for user in users:
            score = user.score or 0
            if previous_score is None or score != previous_score:
                current_rank += 1

            ranked_users.append({
                "id": user.id,
                "username": user.username,
                "score": score,
                "rank": current_rank,
                "is_teacher": bool(user.is_teacher),
            })

            previous_score = score

        return ranked_users
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting top users: {str(e)}")


@router.get("/journey-lessons")
def get_journey_lessons(
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Get all journey lessons"""
    try:
        # Return journey course information sourced from courses.json
        base_courses = get_course_info()

        return [
            {
                "id": idx + 1,
                "course_slug": course_slug,
                "title": course_info["title"],
                "active": bool(course_info.get("active", True)),
                "order": idx + 1
            }
            for idx, (course_slug, course_info) in enumerate(base_courses.items())
        ]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting journey lessons: {str(e)}")

@router.post("/question-bank/add")
def admin_add_question_to_bank(
    question_data: dict,
    admin_token: str = Depends(get_current_admin)
):
    """Admin add a question to the question bank (stored in JSON file)"""
    try:
        import json
        import os
        from datetime import datetime

        # Validate required fields
        if not question_data.get('question', '').strip():
            raise HTTPException(status_code=400, detail="Question text is required")

        options = ['optionA', 'optionB', 'optionC', 'optionD']
        for option in options:
            if not question_data.get(option, '').strip():
                raise HTTPException(status_code=400, detail=f"Option {option[-1].upper()} is required")

        correct_answer = int(question_data.get('correctAnswer', '0'))
        if correct_answer not in [0, 1, 2, 3]:
            raise HTTPException(status_code=400, detail="Invalid correct answer")

        # Valid categories based on journey lessons/courses.
        valid_categories = get_valid_question_categories()
        default_category = valid_categories[0]
        category = str(question_data.get('category', default_category)).strip()
        if category not in valid_categories:
            raise HTTPException(status_code=400, detail=f"Invalid category. Must be one of: {', '.join(valid_categories)}")

        # Validate score
        score = int(question_data.get('score', 10))
        if score < 1 or score > 100:
            raise HTTPException(status_code=400, detail="Score must be between 1 and 100")

        # Path to question bank JSON file
        question_bank_path = os.path.join(os.path.dirname(__file__), '..', '..', 'frontend', 'public', 'content', 'question-bank.json')

        # Load existing question bank or create empty one
        if os.path.exists(question_bank_path):
            try:
                with open(question_bank_path, 'r', encoding='utf-8') as f:
                    question_bank = json.load(f)
            except (json.JSONDecodeError, FileNotFoundError):
                question_bank = {"questions": []}
        else:
            question_bank = {"questions": []}

        # Generate new ID (max existing ID + 1)
        existing_ids = [q.get('id', 0) for q in question_bank.get('questions', [])]
        new_id = max(existing_ids) + 1 if existing_ids else 1

        # Create new question
        new_question = {
            "id": new_id,
            "question": question_data['question'].strip(),
            "options": [
                question_data['optionA'].strip(),
                question_data['optionB'].strip(),
                question_data['optionC'].strip(),
                question_data['optionD'].strip()
            ],
            "correct_answer": correct_answer,
            "score": score,
            "category": category,
            "created_at": datetime.now().isoformat(),
            "updated_at": datetime.now().isoformat()
        }

        # Add to question bank
        question_bank['questions'].append(new_question)

        # Save to file
        os.makedirs(os.path.dirname(question_bank_path), exist_ok=True)
        with open(question_bank_path, 'w', encoding='utf-8') as f:
            json.dump(question_bank, f, indent=2, ensure_ascii=False)

        return {
            "message": "Question added to bank successfully",
            "question": {
                "id": new_question["id"],
                "question": new_question["question"],
                "category": new_question["category"],
                "correct_answer": new_question["correct_answer"],
                "score": new_question["score"]
            }
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error adding question to bank: {str(e)}")

@router.get("/question-bank/list")
def admin_list_question_bank(
    admin_token: str = Depends(get_current_admin)
):
    """Get list of all questions in the question bank"""
    try:
        import json
        import os

        # Path to question bank JSON file
        question_bank_path = os.path.join(os.path.dirname(__file__), '..', '..', 'frontend', 'public', 'content', 'question-bank.json')

        # Load question bank
        if os.path.exists(question_bank_path):
            try:
                with open(question_bank_path, 'r', encoding='utf-8') as f:
                    question_bank = json.load(f)
                return {"questions": question_bank.get('questions', [])}
            except (json.JSONDecodeError, FileNotFoundError):
                return {"questions": []}
        else:
            return {"questions": []}

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error loading question bank: {str(e)}")

@router.put("/question-bank/update/{question_id}")
def admin_update_question_bank(
    question_id: int,
    question_data: dict,
    admin_token: str = Depends(get_current_admin)
):
    """Update a question in the question bank"""
    try:
        import json
        import os
        from datetime import datetime

        # Path to question bank JSON file
        question_bank_path = os.path.join(os.path.dirname(__file__), '..', '..', 'frontend', 'public', 'content', 'question-bank.json')

        # Load question bank
        if not os.path.exists(question_bank_path):
            raise HTTPException(status_code=404, detail="Question bank not found")

        with open(question_bank_path, 'r', encoding='utf-8') as f:
            question_bank = json.load(f)

        # Find and update question
        question_found = False
        for question in question_bank.get('questions', []):
            if question['id'] == question_id:
                # Validate required fields
                if not question_data.get('question', '').strip():
                    raise HTTPException(status_code=400, detail="Question text is required")

                options = ['optionA', 'optionB', 'optionC', 'optionD']
                for option in options:
                    if not question_data.get(option, '').strip():
                        raise HTTPException(status_code=400, detail=f"Option {option[-1].upper()} is required")

                correct_answer = int(question_data.get('correctAnswer', '0'))
                if correct_answer not in [0, 1, 2, 3]:
                    raise HTTPException(status_code=400, detail="Invalid correct answer")

                # Validate score
                score = int(question_data.get('score', 10))
                if score < 1 or score > 100:
                    raise HTTPException(status_code=400, detail="Score must be between 1 and 100")

                # Valid categories based on journey lessons/courses.
                valid_categories = get_valid_question_categories()
                default_category = valid_categories[0]
                category = str(question_data.get('category', default_category)).strip()

                # Keep old category editable if it no longer exists in the current course list.
                existing_category = str(question.get('category') or '').strip()
                allowed_categories = valid_categories.copy()
                if existing_category and existing_category not in allowed_categories:
                    allowed_categories.append(existing_category)

                if category not in allowed_categories:
                    raise HTTPException(status_code=400, detail=f"Invalid category. Must be one of: {', '.join(valid_categories)}")

                # Update question
                question['question'] = question_data['question'].strip()
                question['options'] = [
                    question_data['optionA'].strip(),
                    question_data['optionB'].strip(),
                    question_data['optionC'].strip(),
                    question_data['optionD'].strip()
                ]
                question['correct_answer'] = correct_answer
                question['score'] = score
                question['category'] = category
                question['updated_at'] = datetime.now().isoformat()

                question_found = True
                break

        if not question_found:
            raise HTTPException(status_code=404, detail="Question not found")

        # Save updated question bank
        with open(question_bank_path, 'w', encoding='utf-8') as f:
            json.dump(question_bank, f, indent=2, ensure_ascii=False)

        return {"message": "Question updated successfully"}

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error updating question: {str(e)}")

@router.delete("/question-bank/delete/{question_id}")
def admin_delete_question_bank(
    question_id: int,
    admin_token: str = Depends(get_current_admin)
):
    """Delete a question from the question bank"""
    try:
        import json
        import os

        # Path to question bank JSON file
        question_bank_path = os.path.join(os.path.dirname(__file__), '..', '..', 'frontend', 'public', 'content', 'question-bank.json')

        # Load question bank
        if not os.path.exists(question_bank_path):
            raise HTTPException(status_code=404, detail="Question bank not found")

        with open(question_bank_path, 'r', encoding='utf-8') as f:
            question_bank = json.load(f)

        # Find and remove question
        original_length = len(question_bank.get('questions', []))
        question_bank['questions'] = [q for q in question_bank.get('questions', []) if q['id'] != question_id]

        if len(question_bank['questions']) == original_length:
            raise HTTPException(status_code=404, detail="Question not found")

        # Reorder IDs starting from 1
        for i, question in enumerate(question_bank['questions'], 1):
            question['id'] = i

        # Save updated question bank
        with open(question_bank_path, 'w', encoding='utf-8') as f:
            json.dump(question_bank, f, indent=2, ensure_ascii=False)

        return {"message": "Question deleted successfully"}

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error deleting question: {str(e)}")

# Journey lessons are now static - CRUD operations not needed


@router.get("/monitoring/quiz-statistics")
def get_quiz_statistics(
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Get quiz statistics for all questions"""
    try:
        # Load quiz data from JSON file to get correct answers
        import os
        quiz_file_path = os.path.join(os.path.dirname(__file__), '..', '..', 'frontend', 'public', 'content', 'quiz.json')
        with open(quiz_file_path, 'r', encoding='utf-8') as f:
            quiz_data = json.load(f)

        # Create a mapping of course_slug -> question_id -> correct_option
        correct_answers_map = {}
        for section in quiz_data['sections']:
            course_slug = section['course']
            if course_slug not in correct_answers_map:
                correct_answers_map[course_slug] = {}
            for problem in section['problems']:
                question_id = problem['id']
                correct_answers_map[course_slug][question_id] = problem['correct_option']

        # Get all quiz answers
        quiz_answers = db.query(models.QuizAnswer).all()

        # Group answers by user, course, and question (for first-time answers)
        first_time_answers = {}
        all_answers = {}

        for answer in quiz_answers:
            user_key = f"{answer.username}_{answer.course_slug}_{answer.question_id}"

            # Track all answers
            answer_key = f"{answer.course_slug}_{answer.question_id}"
            if answer_key not in all_answers:
                all_answers[answer_key] = []
            all_answers[answer_key].append(answer)

            # Track first-time answers only
            if user_key not in first_time_answers:
                first_time_answers[user_key] = answer

        # Use configured journey course information from courses.json/quiz.json
        base_courses = get_course_info()

        # For now, all base courses are considered journey courses
        # In future, we can add a configuration to control which courses are in journey
        journey_course_slugs = list(base_courses.keys())

        # Build statistics for journey questions only
        stats = []

        for course_slug in journey_course_slugs:
            course_info = base_courses.get(course_slug)
            if not course_info:
                continue

            for question_id in range(1, course_info["total_questions"] + 1):
                question_key = f"{course_slug}_{question_id}"

                # Get correct option from quiz.json
                correct_option = None
                if course_slug in correct_answers_map and question_id in correct_answers_map[course_slug]:
                    correct_option = str(correct_answers_map[course_slug][question_id])

                # Get all answers for this question
                question_answers = all_answers.get(question_key, [])

                # Get first-time answers for this question
                first_time_question_answers = [
                    answer for answer in first_time_answers.values()
                    if answer.course_slug == course_slug and answer.question_id == question_id
                ]

                # Initialize option counts for all possible options (A, B, C, D)
                all_options = ['0', '1', '2', '3']  # 0=A, 1=B, 2=C, 3=D

                # Calculate all-time statistics
                all_time_option_counts = {opt: 0 for opt in all_options}
                total_all_answers = len(question_answers)
                correct_all_answers = 0

                if correct_option is not None:
                    for answer in question_answers:
                        option_key = str(answer.user_answer)
                        if option_key in all_time_option_counts:
                            all_time_option_counts[option_key] += 1
                        if str(answer.user_answer) == correct_option:
                            correct_all_answers += 1

                # Calculate first-time statistics
                first_time_option_counts = {opt: 0 for opt in all_options}
                total_first_answers = len(first_time_question_answers)
                correct_first_answers = 0

                if correct_option is not None:
                    for answer in first_time_question_answers:
                        option_key = str(answer.user_answer)
                        if option_key in first_time_option_counts:
                            first_time_option_counts[option_key] += 1
                        if str(answer.user_answer) == correct_option:
                            correct_first_answers += 1

                stat = {
                    "course": course_slug,
                    "question_id": question_id,
                    "course_title": base_courses[course_slug]["title"],
                    "total_questions": base_courses[course_slug]["total_questions"],
                    "correct_option": correct_option,
                    "all_time": {
                        "total_answers": total_all_answers,
                        "correct_answers": correct_all_answers,
                        "option_counts": all_time_option_counts
                    },
                    "first_time": {
                        "total_answers": total_first_answers,
                        "correct_answers": correct_first_answers,
                        "option_counts": first_time_option_counts
                    }
                }

                # Calculate percentages for all_time
                if total_all_answers > 0:
                    stat["all_time"]["correct_percentage"] = round((correct_all_answers / total_all_answers) * 100, 1)
                    for opt in all_options:
                        stat["all_time"]["option_counts"][opt] = round((all_time_option_counts[opt] / total_all_answers) * 100, 1)

                # Calculate percentages for first_time
                if total_first_answers > 0:
                    stat["first_time"]["correct_percentage"] = round((correct_first_answers / total_first_answers) * 100, 1)
                    for opt in all_options:
                        stat["first_time"]["option_counts"][opt] = round((first_time_option_counts[opt] / total_first_answers) * 100, 1)

                stats.append(stat)

        return stats

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting quiz statistics: {str(e)}")


# Journey lessons are now static - no database initialization needed


@router.post("/register-user")
def admin_register_user(
    user_data: schemas.UserCreate,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Admin register a new user"""
    try:
        username = user_data.username.strip()
        email = str(user_data.email).strip().lower()

        # Check if username already exists
        db_user = db.query(models.User).filter(models.User.username == username).first()
        if db_user:
            raise HTTPException(status_code=400, detail="Username already registered")

        db_user_by_email = db.query(models.User).filter(func.lower(models.User.email) == email).first()
        if db_user_by_email:
            raise HTTPException(status_code=400, detail="Email already registered")

        # Create new user
        hashed_password = auth.get_password_hash(user_data.password)
        new_user = models.User(
            username=username,
            email=email,
            hashed_password=hashed_password
        )

        db.add(new_user)
        db.commit()
        db.refresh(new_user)

        return {
            "id": new_user.id,
            "username": new_user.username,
            "email": new_user.email,
            "message": "User registered successfully"
        }
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error registering user: {str(e)}")



@router.get("/monitoring/user-analytics")
def get_user_analytics(
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Get comprehensive user analytics including grade levels, courses, and interests"""
    try:
        # Get all users
        users = db.query(models.User).all()
        total_users = len(users)

        if total_users == 0:
            return {
                "total_users": 0,
                "grade_distribution": {
                    "data": {},
                    "users_with_data": 0
                },
                "course_completion": {
                    "data": {},
                    "users_with_data": 0
                },
                "interest_distribution": {
                    "data": {},
                    "users_with_data": 0
                }
            }

        # Initialize default structures
        grade_distribution = {}
        course_completion = {
            'linear-control': {'count': 0, 'percentage': 0, 'completed_count': 0},
            'nonlinear-control': {'count': 0, 'percentage': 0, 'completed_count': 0},
            'advanced-control': {'count': 0, 'percentage': 0, 'completed_count': 0},
            'robust-control': {'count': 0, 'percentage': 0, 'completed_count': 0},
            'optimal-control': {'count': 0, 'percentage': 0, 'completed_count': 0},
            'adaptive-control': {'count': 0, 'percentage': 0, 'completed_count': 0}
        }
        interest_distribution = {
            'science': {'count': 0, 'percentage': 0}, 'math': {'count': 0, 'percentage': 0},
            'technology': {'count': 0, 'percentage': 0}, 'engineering': {'count': 0, 'percentage': 0},
            'physics': {'count': 0, 'percentage': 0}, 'chemistry': {'count': 0, 'percentage': 0},
            'biology': {'count': 0, 'percentage': 0}, 'robotics': {'count': 0, 'percentage': 0},
            'ai-ml': {'count': 0, 'percentage': 0}, 'data-science': {'count': 0, 'percentage': 0},
            'arts': {'count': 0, 'percentage': 0}, 'music': {'count': 0, 'percentage': 0},
            'reading': {'count': 0, 'percentage': 0}, 'writing': {'count': 0, 'percentage': 0},
            'history': {'count': 0, 'percentage': 0}, 'languages': {'count': 0, 'percentage': 0},
            'philosophy': {'count': 0, 'percentage': 0}, 'literature': {'count': 0, 'percentage': 0},
            'theater': {'count': 0, 'percentage': 0}, 'film-cinema': {'count': 0, 'percentage': 0},
            'sports': {'count': 0, 'percentage': 0}, 'fitness': {'count': 0, 'percentage': 0},
            'dance': {'count': 0, 'percentage': 0}, 'gaming': {'count': 0, 'percentage': 0},
            'cooking': {'count': 0, 'percentage': 0}, 'photography': {'count': 0, 'percentage': 0},
            'travel': {'count': 0, 'percentage': 0}, 'nature': {'count': 0, 'percentage': 0},
            'yoga-meditation': {'count': 0, 'percentage': 0}, 'outdoor-activities': {'count': 0, 'percentage': 0},
            'business': {'count': 0, 'percentage': 0}, 'economics': {'count': 0, 'percentage': 0},
            'psychology': {'count': 0, 'percentage': 0}, 'sociology': {'count': 0, 'percentage': 0},
            'politics': {'count': 0, 'percentage': 0}, 'environment': {'count': 0, 'percentage': 0},
            'volunteering': {'count': 0, 'percentage': 0}, 'leadership': {'count': 0, 'percentage': 0},
            'entrepreneurship': {'count': 0, 'percentage': 0}, 'marketing': {'count': 0, 'percentage': 0}
        }

        # Process grade levels
        grade_users_with_data = 0
        for user in users:
            if user.grade_level:
                grade_users_with_data += 1
                grade_level = user.grade_level
                if isinstance(grade_level, dict) and 'level' in grade_level:
                    level = grade_level['level']
                elif isinstance(grade_level, str):
                    level = grade_level
                else:
                    level = 'unknown'

                if level not in grade_distribution:
                    grade_distribution[level] = {'count': 0, 'percentage': 0}
                grade_distribution[level]['count'] += 1

        # Calculate grade percentages
        for level in grade_distribution:
            grade_distribution[level]['percentage'] = round((grade_distribution[level]['count'] / total_users) * 100, 1) if total_users > 0 else 0

        # Process courses
        course_users_with_data = 0
        for user in users:
            if user.courses and isinstance(user.courses, list) and len(user.courses) > 0:
                course_users_with_data += 1
                for course in user.courses:
                    if course in course_completion:
                        course_completion[course]['count'] += 1

        # Calculate course percentages
        for course in course_completion:
            course_completion[course]['percentage'] = round((course_completion[course]['count'] / total_users) * 100, 1) if total_users > 0 else 0
            course_completion[course]['completed_count'] = course_completion[course]['count']

        # Process interests
        interest_users_with_data = 0
        for user in users:
            if user.interests and isinstance(user.interests, list) and len(user.interests) > 0:
                interest_users_with_data += 1
                for interest in user.interests:
                    if interest in interest_distribution:
                        interest_distribution[interest]['count'] += 1

        # Calculate interest percentages
        for interest in interest_distribution:
            interest_distribution[interest]['percentage'] = round((interest_distribution[interest]['count'] / total_users) * 100, 1) if total_users > 0 else 0

        return {
            "total_users": total_users,
            "grade_distribution": {
                "data": grade_distribution,
                "users_with_data": grade_users_with_data
            },
            "course_completion": {
                "data": course_completion,
                "users_with_data": course_users_with_data
            },
            "interest_distribution": {
                "data": interest_distribution,
                "users_with_data": interest_users_with_data
            }
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting user analytics: {str(e)}")

@router.put("/users/{user_id}/edit")
def admin_edit_user(
    user_id: int,
    user_data: dict,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Admin edit user information with password confirmation"""
    try:
        admin_password = user_data.pop('admin_password', None)
        if not admin_password:
            raise HTTPException(status_code=400, detail="Admin password is required")

        # Verify admin password (hardcoded for simplicity)
        ADMIN_PASSWORD = "admin123"  # Change this in production
        if admin_password != ADMIN_PASSWORD:
            raise HTTPException(status_code=401, detail="Invalid admin password")

        # Get user to edit
        user = db.query(models.User).filter(models.User.id == user_id).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        if 'email' in user_data:
            normalized_email = str(user_data.get('email') or '').strip().lower()
            if normalized_email:
                existing_user = db.query(models.User).filter(
                    models.User.id != user_id,
                    func.lower(models.User.email) == normalized_email
                ).first()
                if existing_user:
                    raise HTTPException(status_code=400, detail="Email already registered")
            user_data['email'] = normalized_email or None

        # Update user fields
        for field, value in user_data.items():
            if field in ['username', 'email', 'score', 'locked_lessons', 'interests', 'courses', 'is_teacher']:
                setattr(user, field, value)

        db.commit()
        db.refresh(user)

        return {
            "message": "User updated successfully",
            "user": {
                "id": user.id,
                "username": user.username,
                "email": user.email,
                "score": user.score
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error updating user: {str(e)}")


@router.delete("/users/{user_id}/delete")
def admin_delete_user(
    user_id: int,
    delete_data: dict,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Admin delete user with password confirmation"""
    try:
        admin_password = delete_data.get('admin_password')
        if not admin_password:
            raise HTTPException(status_code=400, detail="Admin password is required")

        # Verify admin password (hardcoded for simplicity)
        ADMIN_PASSWORD = "admin123"  # Change this in production
        if admin_password != ADMIN_PASSWORD:
            raise HTTPException(status_code=401, detail="Invalid admin password")

        # Get user to delete
        user = db.query(models.User).filter(models.User.id == user_id).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        # Delete related records first to avoid foreign key constraint errors
        # Delete quiz answers
        db.query(models.QuizAnswer).filter(models.QuizAnswer.username == user.username).delete()
        db.query(models.JourneyQuizAttempt).filter(models.JourneyQuizAttempt.username == user.username).delete()

        # Delete chat messages
        db.query(models.ChatMessage).filter(models.ChatMessage.username == user.username).delete()

        # Delete notifications
        db.query(models.Notification).filter(models.Notification.username == user.username).delete()

        # Delete user preferences
        db.query(models.UserPreference).filter(models.UserPreference.username == user.username).delete()

        # Delete UI settings
        db.query(models.UISettings).filter(models.UISettings.username == user.username).delete()

        # Finally delete the user
        db.delete(user)
        db.commit()

        return {"message": "User deleted successfully"}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error deleting user: {str(e)}")


# Global system status (in production, this should be stored in database/cache)
SYSTEM_STATUS = {"active": True}

@router.get("/system/status")
def get_system_status(
    admin_token: str = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    """Get system status and statistics (admin only)"""
    try:
        # Get user statistics with error handling
        try:
            total_users = db.query(models.User).count()
        except Exception as e:
            print(f"User query error: {e}")
            total_users = 0

        try:
            active_users = db.query(models.User).filter(models.User.is_active == True).count()
        except Exception as e:
            print(f"Active user query error: {e}")
            active_users = 0

        inactive_users = total_users - active_users

        # Get notification count
        try:
            total_notifications = db.query(models.Notification).count()
        except Exception as e:
            print(f"Notification query error: {e}")
            total_notifications = 0

        return {
            "system_active": SYSTEM_STATUS["active"],
            "total_users": total_users,
            "active_users": active_users,
            "inactive_users": inactive_users,
            "total_notifications": total_notifications
        }
    except Exception as e:
        import traceback
        error_details = traceback.format_exc()
        print(f"System status error: {error_details}")
        raise HTTPException(status_code=500, detail=f"Error getting system status: {str(e)}")


@router.get("/system/status/public")
def get_system_status_public():
    """Get basic system status (public access)"""
    return {
        "system_active": SYSTEM_STATUS["active"]
    }


@router.get("/debug/database")
def debug_database(
    admin_token: str = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    """Debug database connection and tables"""
    try:
        # Test connection
        db.execute("SELECT 1")

        # Check tables
        tables = db.execute("SELECT name FROM sqlite_master WHERE type='table';").fetchall()
        table_names = [table[0] for table in tables]

        # Check user count
        try:
            user_count = db.query(models.User).count()
        except Exception as e:
            user_count = 0

        return {
            "database_connected": True,
            "tables": table_names,
            "user_count": user_count,
            "system_status": SYSTEM_STATUS["active"]
        }
    except Exception as e:
        import traceback
        error_details = traceback.format_exc()
        return {
            "database_connected": False,
            "error": str(e),
            "traceback": error_details
        }


@router.post("/system/toggle-status")
def toggle_system_status(
    admin_token: str = Depends(get_current_admin)
):
    """Toggle system active/inactive status"""
    try:
        SYSTEM_STATUS["active"] = not SYSTEM_STATUS["active"]
        status_text = "activated" if SYSTEM_STATUS["active"] else "deactivated"

        return {
            "message": f"System {status_text} successfully",
            "system_active": SYSTEM_STATUS["active"]
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error toggling system status: {str(e)}")


@router.post("/users/{user_id}/reset-lesson/{course_slug}")
def admin_reset_user_lesson(
    user_id: int,
    course_slug: str,
    reset_data: dict,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Admin reset user progress for a specific lesson"""
    try:
        admin_password = reset_data.get('admin_password')
        if not admin_password:
            raise HTTPException(status_code=400, detail="Admin password is required")

        # Verify admin password (hardcoded for simplicity)
        ADMIN_PASSWORD = "admin123"  # Change this in production
        if admin_password != ADMIN_PASSWORD:
            raise HTTPException(status_code=401, detail="Invalid admin password")

        # Get user
        user = db.query(models.User).filter(models.User.id == user_id).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        # Delete quiz answers for this course
        deleted_count = db.query(models.QuizAnswer).filter(
            models.QuizAnswer.username == user.username,
            models.QuizAnswer.course_slug == course_slug
        ).delete()

        # Update quiz_scores to remove this course
        if user.quiz_scores and course_slug in user.quiz_scores:
            new_quiz_scores = user.quiz_scores.copy()
            del new_quiz_scores[course_slug]
            user.quiz_scores = new_quiz_scores

        db.query(models.JourneyQuizAttempt).filter(
            models.JourneyQuizAttempt.username == user.username,
            models.JourneyQuizAttempt.lesson_slug == course_slug,
        ).delete()

        db.commit()

        return {
            "message": f"Lesson '{course_slug}' reset successfully for user",
            "deleted_answers": deleted_count,
            "course_slug": course_slug
        }
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error resetting lesson: {str(e)}")


@router.get("/users/{user_id}/details")
def get_user_details(
    user_id: int,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Get detailed information about a specific user"""
    try:
        # Get user with all relationships
        user = db.query(models.User).filter(models.User.id == user_id).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        # Get quiz answers count and details
        try:
            quiz_answers = db.query(models.QuizAnswer).filter(models.QuizAnswer.username == user.username).all()
            quiz_summary = {}
            for answer in quiz_answers:
                course = answer.course_slug
                if course not in quiz_summary:
                    quiz_summary[course] = {"total_questions": 0, "correct_answers": 0, "score": 0}
                quiz_summary[course]["total_questions"] += 1
                if answer.user_answer == answer.correct_answer:
                    quiz_summary[course]["correct_answers"] += 1
                quiz_summary[course]["score"] += answer.score
        except Exception:
            quiz_summary = {}

        # Get user preferences
        try:
            preferences = db.query(models.UserPreference).filter(models.UserPreference.username == user.username).first()
        except Exception:
            preferences = None

        # Get UI settings
        try:
            ui_settings = db.query(models.UISettings).filter(models.UISettings.username == user.username).first()
        except Exception:
            ui_settings = None

        # Get chat message count
        try:
            chat_count = db.query(models.ChatMessage).filter(models.ChatMessage.username == user.username).count()
        except Exception:
            chat_count = 0

        # Get course information
        courses_info = get_course_info()

        return {
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "is_teacher": bool(user.is_teacher),
            "grade_level": user.grade_level,
            "courses": user.courses,
            "interests": user.interests,
            "sessions": user.sessions,
            "current_streak": user.current_streak,
            "last_login_date": user.last_login_date,
            "total_streak_score": user.total_streak_score,
            "journey_last_shown_at": user.journey_last_shown_at,
            "journey_show_count": user.journey_show_count,
            "score": user.score,
            "locked_lessons": user.locked_lessons,
            "quiz_scores": user.quiz_scores or {},  # Ensure it's not None
            "created_at": user.created_at,
            "updated_at": user.updated_at,
            "quiz_summary": quiz_summary or {},  # Ensure it's not None
            "chat_message_count": chat_count,
            "courses_info": courses_info,
            "preferences": {
                "llm_type": preferences.llm_type if preferences else None,
                "llm_temperature": preferences.llm_temperature if preferences else None,
                "answering_mode": preferences.answering_mode if preferences else None,
                "enable_quiz_reminders": preferences.enable_quiz_reminders if preferences else None,
                "quiz_reminder_frequency": preferences.quiz_reminder_frequency if preferences else None,
                "enable_course_reminders": preferences.enable_course_reminders if preferences else None,
                "course_reminder_frequency": preferences.course_reminder_frequency if preferences else None,
                "enable_community_notifications": preferences.enable_community_notifications if preferences else None,
            } if preferences else None,
            "ui_settings": {
                "theme_mode": ui_settings.theme_mode if ui_settings else None,
                "system_theme_sync": ui_settings.system_theme_sync if ui_settings else None,
                "sound_enabled": ui_settings.sound_enabled if ui_settings else None,
                "high_contrast_mode": ui_settings.high_contrast_mode if ui_settings else None,
                "primary_color": ui_settings.primary_color if ui_settings else None,
                "background_color": ui_settings.background_color if ui_settings else None,
                "accent_color": ui_settings.accent_color if ui_settings else None,
                "font_style": ui_settings.font_style if ui_settings else None,
                "font_size": ui_settings.font_size if ui_settings else None,
            } if ui_settings else None
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting user details: {str(e)}")


# Forum Management Endpoints

@router.get("/forums/pending")
def get_pending_forums(
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Get all pending forum posts for admin approval"""
    try:
        pending_forums = db.query(models.Forum).filter(
            models.Forum.status == "pending"
        ).order_by(models.Forum.created_at.desc()).all()

        return [
            {
                "id": forum.id,
                "title": forum.title,
                "content": forum.content,
                "author": forum.author,
                "status": forum.status,
                "created_at": forum.created_at,
                "updated_at": forum.updated_at
            }
            for forum in pending_forums
        ]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting pending forums: {str(e)}")


@router.get("/forums/approved")
def get_approved_forums(
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Get all approved and closed forum posts"""
    try:
        approved_forums = db.query(models.Forum).filter(
            models.Forum.status.in_(["approved", "closed"])
        ).order_by(models.Forum.created_at.desc()).all()

        return [
            {
                "id": forum.id,
                "title": forum.title,
                "content": forum.content,
                "author": forum.author,
                "status": forum.status,
                "created_at": forum.created_at,
                "updated_at": forum.updated_at
            }
            for forum in approved_forums
        ]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting approved forums: {str(e)}")


@router.get("/forums/rejected")
def get_rejected_forums(
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Get all rejected forum posts"""
    try:
        rejected_forums = db.query(models.Forum).filter(
            models.Forum.status == "rejected"
        ).order_by(models.Forum.created_at.desc()).all()

        return [
            {
                "id": forum.id,
                "title": forum.title,
                "content": forum.content,
                "author": forum.author,
                "status": forum.status,
                "created_at": forum.created_at,
                "updated_at": forum.updated_at
            }
            for forum in rejected_forums
        ]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting rejected forums: {str(e)}")


@router.post("/forums/{forum_id}/approve")
def approve_forum(
    forum_id: str,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Approve a pending forum post"""
    try:
        from datetime import datetime
        import uuid

        # Find the forum
        forum = db.query(models.Forum).filter(models.Forum.id == forum_id).first()
        if not forum:
            raise HTTPException(status_code=404, detail="Forum not found")

        if forum.status != "pending":
            raise HTTPException(status_code=400, detail="Forum is not pending approval")

        # Update forum status
        forum.status = "approved"
        forum.updated_at = datetime.utcnow()

        # Create notification for users who have community notifications enabled
        users = db.query(models.User).all()
        users_notified = 0
        for user in users:
            # Check user preferences for community notifications
            user_prefs = db.query(models.UserPreference).filter(
                models.UserPreference.username == user.username
            ).first()

            # Default to True if no preferences exist
            enable_community = True
            if user_prefs:
                enable_community = user_prefs.enable_community_notifications

            # Only create notification if user has community notifications enabled
            if enable_community:
                notification = models.Notification(
                    id=str(uuid.uuid4()),
                    username=user.username,
                    type="forum",
                    title=f"New Forum: {forum.title}",
                    message=f"A new forum discussion has been created: '{forum.title}' by {forum.author}",
                    time_ago="Just now",
                    unread=True,
                    icon="💬",
                    course_slug=forum.id  # Store forum_id in course_slug for navigation
                )
                db.add(notification)
                users_notified += 1

        db.commit()

        return {"message": "Forum approved successfully", "users_notified": users_notified}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error approving forum: {str(e)}")


@router.post("/forums/{forum_id}/reject")
def reject_forum(
    forum_id: str,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Reject a pending forum post"""
    try:
        from datetime import datetime

        # Find the forum
        forum = db.query(models.Forum).filter(models.Forum.id == forum_id).first()
        if not forum:
            raise HTTPException(status_code=404, detail="Forum not found")

        if forum.status != "pending":
            raise HTTPException(status_code=400, detail="Forum is not pending approval")

        # Update forum status
        forum.status = "rejected"
        forum.updated_at = datetime.utcnow()

        db.commit()

        return {"message": "Forum rejected successfully"}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error rejecting forum: {str(e)}")


@router.post("/forums/{forum_id}/restore")
def restore_forum_to_pending(
    forum_id: str,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Restore a rejected forum post back to pending status"""
    try:
        from datetime import datetime

        # Find the forum
        forum = db.query(models.Forum).filter(models.Forum.id == forum_id).first()
        if not forum:
            raise HTTPException(status_code=404, detail="Forum not found")

        if forum.status != "rejected":
            raise HTTPException(status_code=400, detail="Forum is not rejected")

        # Update forum status back to pending
        forum.status = "pending"
        forum.updated_at = datetime.utcnow()

        db.commit()

        return {"message": "Forum restored to pending successfully"}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error restoring forum: {str(e)}")


@router.delete("/forums/{forum_id}")
def delete_forum(
    forum_id: str,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Delete a forum post"""
    try:
        # Find and delete the forum
        forum = db.query(models.Forum).filter(models.Forum.id == forum_id).delete()

        if forum == 0:
            raise HTTPException(status_code=404, detail="Forum not found")

        db.commit()

        return {"message": "Forum deleted successfully"}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error deleting forum: {str(e)}")

@router.put("/forums/{forum_id}/close")
def admin_close_forum(
    forum_id: str,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Close a forum (admin only)"""
    try:
        from datetime import datetime

        # Find the forum
        forum = db.query(models.Forum).filter(models.Forum.id == forum_id).first()
        if not forum:
            raise HTTPException(status_code=404, detail="Forum not found")

        # Only allow closing approved forums
        if forum.status != "approved":
            raise HTTPException(status_code=400, detail="Only approved forums can be closed")

        # Close the forum
        forum.status = "closed"
        forum.updated_at = datetime.utcnow()
        db.commit()

        return {"message": "Forum closed successfully", "forum": {
            "id": forum.id,
            "title": forum.title,
            "status": forum.status
        }}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error closing forum: {str(e)}")

@router.put("/forums/{forum_id}/open")
def admin_open_forum(
    forum_id: str,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Open a closed forum (admin only)"""
    try:
        from datetime import datetime

        # Find the forum
        forum = db.query(models.Forum).filter(models.Forum.id == forum_id).first()
        if not forum:
            raise HTTPException(status_code=404, detail="Forum not found")

        # Only allow opening closed forums
        if forum.status != "closed":
            raise HTTPException(status_code=400, detail="Only closed forums can be opened")

        # Open the forum
        forum.status = "approved"
        forum.updated_at = datetime.utcnow()
        db.commit()

        return {"message": "Forum opened successfully", "forum": {
            "id": forum.id,
            "title": forum.title,
            "status": forum.status
        }}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error opening forum: {str(e)}")

@router.delete("/forums/messages/{message_id}")
def admin_delete_forum_message(
    message_id: str,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Delete a forum message (admin only)"""
    try:
        # Find the message
        message = db.query(models.ForumMessage).filter(models.ForumMessage.id == message_id).first()
        if not message:
            raise HTTPException(status_code=404, detail="Message not found")

        # Delete the message
        db.delete(message)
        db.commit()

        return {"message": "Message deleted successfully"}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error deleting message: {str(e)}")


@router.get("/forums/stats")
def get_forum_stats(
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Get forum statistics"""
    try:
        total_forums = db.query(models.Forum).count()
        pending_forums = db.query(models.Forum).filter(models.Forum.status == "pending").count()
        approved_forums = db.query(models.Forum).filter(models.Forum.status == "approved").count()
        closed_forums = db.query(models.Forum).filter(models.Forum.status == "closed").count()
        rejected_forums = db.query(models.Forum).filter(models.Forum.status == "rejected").count()

        return {
            "total_forums": total_forums,
            "pending_forums": pending_forums,
            "approved_forums": approved_forums,
            "closed_forums": closed_forums,
            "rejected_forums": rejected_forums
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting forum stats: {str(e)}")


# Content Management Endpoints

@router.get("/contents/pending")
def get_pending_contents(
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Get all pending content posts for admin approval"""
    try:
        pending_contents = db.query(models.Content).filter(
            models.Content.status == "pending"
        ).order_by(models.Content.created_at.desc()).all()

        return [
            {
                "id": content.id,
                "title": content.title,
                "content": content.content,
                "type": content.type,
                "author": content.author,
                "status": content.status,
                "content_blocks": content.content_blocks,
                "created_at": content.created_at,
                "updated_at": content.updated_at,
                "files": [
                    {
                        "id": file.id,
                        "filename": file.filename,
                        "file_type": file.file_type,
                        "file_size": file.file_size,
                        "mime_type": file.mime_type,
                        "created_at": file.created_at
                    }
                    for file in content.files
                ]
            }
            for content in pending_contents
        ]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting pending contents: {str(e)}")


@router.get("/contents/approved")
def get_approved_contents(
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Get all approved content posts"""
    try:
        approved_contents = db.query(models.Content).filter(
            models.Content.status == "approved"
        ).order_by(models.Content.created_at.desc()).all()

        return [
            {
                "id": content.id,
                "title": content.title,
                "content": content.content,
                "type": content.type,
                "author": content.author,
                "status": content.status,
                "content_blocks": content.content_blocks,
                "created_at": content.created_at,
                "updated_at": content.updated_at,
                "files": [
                    {
                        "id": file.id,
                        "filename": file.filename,
                        "file_type": file.file_type,
                        "file_size": file.file_size,
                        "mime_type": file.mime_type,
                        "created_at": file.created_at
                    }
                    for file in content.files
                ]
            }
            for content in approved_contents
        ]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting approved contents: {str(e)}")


@router.get("/contents/rejected")
def get_rejected_contents(
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Get all rejected content posts"""
    try:
        rejected_contents = db.query(models.Content).filter(
            models.Content.status == "rejected"
        ).order_by(models.Content.created_at.desc()).all()

        return [
            {
                "id": content.id,
                "title": content.title,
                "content": content.content,
                "type": content.type,
                "author": content.author,
                "status": content.status,
                "content_blocks": content.content_blocks,
                "created_at": content.created_at,
                "updated_at": content.updated_at,
                "files": [
                    {
                        "id": file.id,
                        "filename": file.filename,
                        "file_type": file.file_type,
                        "file_size": file.file_size,
                        "mime_type": file.mime_type,
                        "created_at": file.created_at
                    }
                    for file in content.files
                ]
            }
            for content in rejected_contents
        ]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting rejected contents: {str(e)}")


@router.post("/contents/{content_id}/approve")
def approve_content(
    content_id: int,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Approve a pending content post"""
    try:
        from datetime import datetime

        # Find the content
        content = db.query(models.Content).filter(models.Content.id == content_id).first()
        if not content:
            raise HTTPException(status_code=404, detail="Content not found")

        if content.status != "pending":
            raise HTTPException(status_code=400, detail="Content is not pending approval")

        # Update content status
        content.status = "approved"
        content.updated_at = datetime.utcnow()

        db.commit()

        return {"message": "Content approved successfully"}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error approving content: {str(e)}")


@router.post("/contents/{content_id}/reject")
def reject_content(
    content_id: int,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Reject a pending content post"""
    try:
        from datetime import datetime

        # Find the content
        content = db.query(models.Content).filter(models.Content.id == content_id).first()
        if not content:
            raise HTTPException(status_code=404, detail="Content not found")

        if content.status != "pending":
            raise HTTPException(status_code=400, detail="Content is not pending approval")

        # Update content status
        content.status = "rejected"
        content.updated_at = datetime.utcnow()

        db.commit()

        return {"message": "Content rejected successfully"}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error rejecting content: {str(e)}")


@router.post("/contents/{content_id}/restore")
def restore_content_to_pending(
    content_id: int,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Restore a rejected content post back to pending status"""
    try:
        from datetime import datetime

        # Find the content
        content = db.query(models.Content).filter(models.Content.id == content_id).first()
        if not content:
            raise HTTPException(status_code=404, detail="Content not found")

        if content.status != "rejected":
            raise HTTPException(status_code=400, detail="Content is not rejected")

        # Update content status back to pending
        content.status = "pending"
        content.updated_at = datetime.utcnow()

        db.commit()

        return {"message": "Content restored to pending successfully"}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error restoring content: {str(e)}")


@router.delete("/contents/{content_id}")
def delete_content(
    content_id: int,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Delete a content post"""
    try:
        # Find and delete the content
        content = db.query(models.Content).filter(models.Content.id == content_id).delete()

        if content == 0:
            raise HTTPException(status_code=404, detail="Content not found")

        db.commit()

        return {"message": "Content deleted successfully"}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error deleting content: {str(e)}")


@router.get("/contents/stats")
def get_content_stats(
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Get content statistics"""
    try:
        total_contents = db.query(models.Content).count()
        pending_contents = db.query(models.Content).filter(models.Content.status == "pending").count()
        approved_contents = db.query(models.Content).filter(models.Content.status == "approved").count()
        rejected_contents = db.query(models.Content).filter(models.Content.status == "rejected").count()

        return {
            "total_contents": total_contents,
            "pending_contents": pending_contents,
            "approved_contents": approved_contents,
            "rejected_contents": rejected_contents
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting content stats: {str(e)}")


@router.get("/contents/{content_id}/comments")
def get_content_comments(
    content_id: int,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Get all comments for a specific content item"""
    try:
        # Verify content exists
        content = db.query(models.Content).filter(models.Content.id == content_id).first()
        if not content:
            raise HTTPException(status_code=404, detail="Content not found")

        # Get comments
        comments = db.query(models.ContentComment).filter(
            models.ContentComment.content_id == content_id
        ).order_by(models.ContentComment.created_at.desc()).all()

        return [
            {
                "id": comment.id,
                "content_id": comment.content_id,
                "user_id": comment.user_id,
                "comment": comment.comment,
                "created_at": comment.created_at,
                "updated_at": comment.updated_at
            }
            for comment in comments
        ]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting content comments: {str(e)}")


@router.delete("/contents/comments/{comment_id}")
def delete_content_comment(
    comment_id: int,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Delete a content comment"""
    try:
        # Find and delete the comment
        comment = db.query(models.ContentComment).filter(models.ContentComment.id == comment_id).delete()

        if comment == 0:
            raise HTTPException(status_code=404, detail="Comment not found")

        db.commit()

        return {"message": "Comment deleted successfully"}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error deleting comment: {str(e)}")


@router.post("/contents/{content_id}/add-comment")
def admin_add_content_comment(
    content_id: int,
    comment_data: dict,
    db: Session = Depends(get_db),
    admin_token: str = Depends(get_current_admin)
):
    """Add a comment to content as admin"""
    try:
        # Verify content exists
        content = db.query(models.Content).filter(models.Content.id == content_id).first()
        if not content:
            raise HTTPException(status_code=404, detail="Content not found")

        # Validate comment
        comment_text = comment_data.get('comment', '').strip()
        if not comment_text:
            raise HTTPException(status_code=400, detail="Comment text is required")

        # Create comment (using admin as author - we'll use a special admin username)
        admin_comment = models.ContentComment(
            content_id=content_id,
            user_id="admin",  # Special admin identifier
            comment=comment_text
        )

        db.add(admin_comment)
        db.commit()
        db.refresh(admin_comment)

        return {
            "message": "Comment added successfully",
            "comment": {
                "id": admin_comment.id,
                "content_id": admin_comment.content_id,
                "user_id": admin_comment.user_id,
                "comment": admin_comment.comment,
                "created_at": admin_comment.created_at,
                "updated_at": admin_comment.updated_at
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error adding comment: {str(e)}")
