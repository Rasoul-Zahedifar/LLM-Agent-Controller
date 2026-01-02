# backend/backend/parser/_DeltaJourneyParser.py

import json
import os
from backend.parser._SubtitleParser import parse_vtt

def get_delta_journey_context(page_data: dict) -> str:
    """
    Extract FULL context from Delta Journey page data.
    
    This function provides complete, untruncated content based on what
    the user is currently viewing in the Delta Journey.
    
    Args:
        page_data: Dictionary containing lesson, section, and other context
        
    Returns:
        Formatted string with FULL content relevant to user's current view
    """
    if not page_data:
        return ""

    
    try:
        lesson = page_data.get("lesson", {})
        section = page_data.get("section", "")
        
        
        if not lesson or not section:
            return ""
        
        lesson_id = lesson.get("id", "")
        lesson_title = lesson.get("title", "")
        lesson_topic = lesson.get("topic", "")
        
        context_parts = [
            "=" * 80,
            "DELTA JOURNEY CONTEXT",
            "=" * 80,
            f"Lesson: {lesson_title}",
            f"Topic: {lesson_topic}",
            f"Section: {section.upper()}",
            "=" * 80,
            ""
        ]
        
        # Get FULL content based on section
        if section == "notes":
            notes_content = load_notes_content(lesson_id)
            if notes_content:
                context_parts.append("COURSE NOTES (FULL CONTENT):")
                context_parts.append("-" * 80)
                context_parts.append(notes_content)
                
        elif section == "qb":  # Question Bank
            qb_content = load_questionbank_content(lesson_id)
            if qb_content:
                context_parts.append("QUESTION BANK (FULL CONTENT):")
                context_parts.append("-" * 80)
                context_parts.append(qb_content)

                
        elif section == "quiz":
            quiz_content = load_quiz_content(lesson_id)
            if quiz_content:
                context_parts.append("QUIZ (FULL CONTENT):")
                context_parts.append("-" * 80)
                context_parts.append(quiz_content)
                
        elif section == "video":
            # Get subtitles up to current video timestamp
            current_time = page_data.get("currentTime", 0)

            if lesson_id and current_time > 0:
                try:
                    # Get subtitles up to current timestamp
                    subtitle_text = parse_vtt(lesson_id, current_time)
                    if subtitle_text:
                        context_parts.append(f"VIDEO TRANSCRIPT (up to {int(current_time)}s):")
                        context_parts.append("-" * 80)
                        context_parts.append(subtitle_text)
                    else:
                        context_parts.append(f"User is watching the video lecture: {lesson_title}")
                except Exception as e:
                    context_parts.append(f"User is watching the video lecture: {lesson_title}")
            else:
                context_parts.append(f"User is watching the video lecture: {lesson_title}")
                
        elif section == "suggested":
            context_parts.append(f"User is viewing suggested supplementary videos for: {lesson_title}")
            # Include suggested videos URLs if available
            suggested_videos = page_data.get("suggestedVideos", [])
            if suggested_videos and len(suggested_videos) > 0:
                context_parts.append("\nSUGGESTED VIDEOS:")
                context_parts.append("-" * 80)
                for video in suggested_videos:
                    video_title = video.get("title", "Unknown")
                    video_id = video.get("videoId", "")
                    video_url = f"https://www.youtube.com/watch?v={video_id}" if video_id else "N/A"
                    context_parts.append(f"  • {video_title}")
                    context_parts.append(f"    URL: {video_url}")
                context_parts.append("-" * 80)
        
        context_parts.append("")
        context_parts.append("=" * 80)
        context_parts.append("END DELTA JOURNEY CONTEXT")
        context_parts.append("=" * 80)
        
        result = "\n".join(context_parts)
        return result
        
    except Exception:
        return ""


def load_notes_content(lesson_id: str) -> str:
    """Load FULL notes content for a lesson."""
    try:
        # Get the project root (backend's parent directory)
        current_dir = os.path.dirname(os.path.abspath(__file__))  # backend/backend/parser/
        project_root = os.path.abspath(os.path.join(current_dir, "..", "..", ".."))  # Go up 3 levels
        
        # Notes are stored in frontend/public/content/{lesson_id}.json
        content_path = os.path.join(project_root, "frontend", "public", "content", f"{lesson_id}.json")
        
        
        if not os.path.exists(content_path):
            return ""
        
        with open(content_path, 'r', encoding='utf-8') as f:
            notes_data = json.load(f)
        
        # Format all sections with FULL content (no truncation)
        formatted_sections = []
        for section_key, section_content in notes_data.items():
            if not section_key.startswith('_'):  # Skip metadata
                formatted_sections.append(f"\n## {section_key.replace('_', ' ').title()}\n")
                formatted_sections.append(section_content)
        
        return "\n".join(formatted_sections)
        
    except Exception:
        return ""


def load_questionbank_content(lesson_id: str) -> str:
    """Load FULL question bank content for a lesson."""
    try:
        # Get the project root
        current_dir = os.path.dirname(os.path.abspath(__file__))
        project_root = os.path.abspath(os.path.join(current_dir, "..", "..", ".."))
        
        content_path = os.path.join(project_root, "frontend", "public", "content", "questionbank.json")
        
        if not os.path.exists(content_path):
            return ""
        
        with open(content_path, 'r', encoding='utf-8') as f:
            qb_data = json.load(f)
        
        # Find the section for this lesson
        lesson_section = None
        for section in qb_data.get("sections", []):
            if section.get("course") == lesson_id:
                lesson_section = section
                break
        
        if not lesson_section:
            return ""
        
        # Format all problems with FULL content
        formatted_problems = []
        for problem in lesson_section.get("problems", []):
            formatted_problems.append(f"\n### {problem.get('title', 'Problem')}\n")
            formatted_problems.append(f"**Question:**\n{problem.get('question', '')}\n")
            formatted_problems.append(f"**Solution:**\n{problem.get('solution', '')}\n")
            formatted_problems.append("-" * 40)
        
        return "\n".join(formatted_problems)
        
    except Exception as e:
        print(f"[load_questionbank_content] ERROR loading {lesson_id}: {e}")
        return ""


def load_quiz_content(lesson_id: str) -> str:
    """Load FULL quiz content for a lesson."""
    try:
        # Get the project root
        current_dir = os.path.dirname(os.path.abspath(__file__))
        project_root = os.path.abspath(os.path.join(current_dir, "..", "..", ".."))
        
        content_path = os.path.join(project_root, "frontend", "public", "content", "quiz.json")
        
        if not os.path.exists(content_path):
            return ""
        
        with open(content_path, 'r', encoding='utf-8') as f:
            quiz_data = json.load(f)
        
        # Find the section for this lesson
        lesson_section = None
        for section in quiz_data.get("sections", []):
            if section.get("course") == lesson_id:
                lesson_section = section
                break
        
        if not lesson_section:
            return ""
        
        # Format all quiz problems with FULL content
        formatted_problems = []
        for problem in lesson_section.get("problems", []):
            formatted_problems.append(f"\n### Problem {problem.get('id', '')}\n")
            formatted_problems.append(f"**Question:**\n{problem.get('question', '')}\n")
            
            options = problem.get('options', [])
            if options:
                formatted_problems.append("**Options:**")
                for i, option in enumerate(options):
                    formatted_problems.append(f"  {chr(65+i)}. {option}")
            
            formatted_problems.append(f"\n**Solution:**\n{problem.get('solution', '')}\n")
            formatted_problems.append(f"**Correct Answer:** Option {chr(65 + problem.get('correct_option', 0))}\n")
            formatted_problems.append("-" * 40)
        
        return "\n".join(formatted_problems)
        
    except Exception:
        return ""

