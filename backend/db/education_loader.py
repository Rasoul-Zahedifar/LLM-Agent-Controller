# backend/db/education_loader.py
"""
Load education content from JSON files and SQLite Content table into ChromaDB.
Run this to populate or refresh the education store.
"""

import json
import os

from common.config.constants import SQLALCHEMY_DATABASE_URL
from db.education_store import add_document, clear_collection, get_client
from common.config.constants import LESSON_TITLES


def _project_root() -> str:
    """Project root (parent of backend). backend/db/file -> backend -> project_root."""
    return os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def _content_dir() -> str:
    return os.path.join(_project_root(), "frontend", "public", "content")


def _load_notes(lesson_id: str) -> str:
    """Load notes content for a lesson from JSON."""
    path = os.path.join(_content_dir(), f"{lesson_id}.json")
    if not os.path.exists(path):
        return ""
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
        parts = []
        for k, v in data.items():
            if not k.startswith("_") and isinstance(v, str):
                parts.append(f"\n## {k.replace('_', ' ').title()}\n{v}")
        return "\n".join(parts)
    except Exception:
        return ""


def _load_questionbank(lesson_id: str) -> str:
    """Load question bank content for a lesson."""
    path = os.path.join(_content_dir(), "questionbank.json")
    if not os.path.exists(path):
        return ""
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
        for section in data.get("sections", []):
            if section.get("course") == lesson_id:
                parts = []
                for p in section.get("problems", []):
                    parts.append(f"\n### {p.get('title', 'Problem')}\n")
                    parts.append(f"Question: {p.get('question', '')}\n")
                    parts.append(f"Solution: {p.get('solution', '')}\n")
                return "\n".join(parts)
    except Exception:
        pass
    return ""


def _load_quiz(lesson_id: str) -> str:
    """Load quiz content for a lesson."""
    path = os.path.join(_content_dir(), "quiz.json")
    if not os.path.exists(path):
        return ""
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
        for section in data.get("sections", []):
            if section.get("course") == lesson_id:
                parts = []
                for p in section.get("problems", []):
                    parts.append(f"\n### Problem {p.get('id', '')}\n")
                    parts.append(f"Question: {p.get('question', '')}\n")
                    parts.append(f"Solution: {p.get('solution', '')}\n")
                return "\n".join(parts)
    except Exception:
        pass
    return ""


def _discover_lesson_ids() -> set[str]:
    """Discover lesson IDs from notes JSON files in content dir."""
    skip = {"questionbank.json", "question-bank.json", "quiz.json", "courses.json"}
    ids = set()
    cd = _content_dir()
    if not os.path.isdir(cd):
        return ids
    for f in os.listdir(cd):
        if f.endswith(".json") and f not in skip:
            ids.add(f[:-5])  # strip .json
    return ids


def load_from_json_files(client=None) -> int:
    """
    Load all education content from static JSON files into ChromaDB.
    Returns number of documents added.
    """
    lesson_ids = _discover_lesson_ids()
    count = 0
    for lid in lesson_ids:
        notes = _load_notes(lid)
        qb = _load_questionbank(lid)
        quiz = _load_quiz(lid)
        combined = []
        if notes:
            combined.append(f"NOTES:\n{notes}")
        if qb:
            combined.append(f"QUESTION BANK:\n{qb}")
        if quiz:
            combined.append(f"QUIZ:\n{quiz}")
        if not combined:
            continue
        title = LESSON_TITLES.get(lid, lid.replace("-", " ").title())
        content = "\n\n".join(combined)
        add_document(title=title, content=content, lesson_id=lid, doc_id=lid, client=client)
        count += 1
    return count


def load_from_content_table(client=None) -> int:
    """
    Load education content from SQLite Content table (contents) into ChromaDB.
    Merges with existing store. Returns number of documents added.
    """
    try:
        from sqlalchemy import create_engine, text
        from sqlalchemy.orm import sessionmaker

        engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
        Session = sessionmaker(bind=engine)
        with Session() as sess:
            rows = sess.execute(
                text("SELECT id, title, content, type FROM contents WHERE status = 'approved'")
            ).fetchall()
    except Exception:
        return 0

    count = 0
    for row in rows:
        doc_id, title, content, ctype = row
        if not title or not content:
            continue
        add_document(
            title=title,
            content=content,
            lesson_id=str(doc_id),
            doc_id=f"content_{doc_id}",
            client=client,
        )
        count += 1
    return count


def rebuild_store(include_sqlite: bool = True) -> int:
    """
    Clear ChromaDB, then load from JSON files and optionally from Content table.
    Returns total documents loaded.
    """
    clear_collection(client=None)
    client = get_client()
    n = load_from_json_files(client=client)
    if include_sqlite:
        n += load_from_content_table(client=client)
    return n


if __name__ == "__main__":
    import sys

    rebuild = "--rebuild" in sys.argv
    if rebuild:
        total = rebuild_store(include_sqlite=True)
        print(f"Rebuilt education store: {total} documents")
    else:
        n1 = load_from_json_files()
        n2 = load_from_content_table()
        print(f"Added {n1} from JSON, {n2} from Content table")
