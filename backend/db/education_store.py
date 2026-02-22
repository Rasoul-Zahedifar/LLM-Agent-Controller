# backend/db/education_store.py
"""
ChromaDB store for education content (notes + question banks).
Provides semantic search to retrieve relevant content for user queries.
"""

import re
from typing import Optional
import chromadb
from chromadb.utils.embedding_functions import SentenceTransformerEmbeddingFunction
from common.config.constants import CHROMA_PERSIST_DIR, EDUCATION_COLLECTION, EMBEDDING_MODEL, LEARNING_PATHS


def _get_embedding_function():
    return SentenceTransformerEmbeddingFunction(model_name=EMBEDDING_MODEL)


def _strip_html(text: str) -> str:
    """Strip HTML tags and decode common entities for clean text."""
    if not text:
        return ""
    # Remove HTML tags
    text = re.sub(r"<[^>]+>", " ", text)
    # Decode LaTeX in \( \) and \[ \]
    text = re.sub(r"\\\((.+?)\\\)", r" \1 ", text)
    text = re.sub(r"\\\[(.+?)\\\]", r" \1 ", text)
    text = re.sub(r"\$\$(.+?)\$\$", r" \1 ", text)
    text = re.sub(r"\$(.+?)\$", r" \1 ", text)
    return " ".join(text.split())


def get_client():
    """Get ChromaDB persistent client."""
    return chromadb.PersistentClient(path=CHROMA_PERSIST_DIR)


def get_collection(client=None):
    """Get or create the education content collection with BGE embedding."""
    c = client or get_client()
    ef = _get_embedding_function()
    try:
        col = c.get_collection(name=EDUCATION_COLLECTION)
        if col.metadata.get("embedding_model") != EMBEDDING_MODEL:
            c.delete_collection(EDUCATION_COLLECTION)
            col = c.create_collection(
                name=EDUCATION_COLLECTION,
                embedding_function=ef,
                metadata={"description": "Education notes and question banks", "embedding_model": EMBEDDING_MODEL},
            )
    except Exception:
        col = c.create_collection(
            name=EDUCATION_COLLECTION,
            embedding_function=ef,
            metadata={"description": "Education notes and question banks", "embedding_model": EMBEDDING_MODEL},
        )
    return col


def search(query: str, n_results: int = 3, client=None) -> list[dict]:
    """
    Semantic search over education content.
    Returns list of dicts with keys: title, content, lesson_id.
    """
    try:
        c = client or get_client()
        col = get_collection(c)
        n = col.count()
        if n == 0:
            return []
        results = col.query(
            query_texts=[query],
            n_results=min(n_results, n),
        )
        if not results or not results.get("documents"):
            return []

        out = []
        docs = results["documents"][0]
        metas = results.get("metadatas", [[]])[0] or []
        ids = results.get("ids", [[]])[0] or []

        for i, doc in enumerate(docs):
            meta = metas[i] if i < len(metas) else {}
            doc_id = ids[i] if i < len(ids) else ""
            out.append({
                "title": meta.get("title", doc_id),
                "content": doc or "",
                "lesson_id": meta.get("lesson_id", ""),
            })
        return out
    except Exception:
        return []


def get_context_for_query(user_query: str, max_chars: int = 8000) -> str:
    """
    Run semantic search and return formatted context string to pass to the LLM.
    Uses document key (lesson_id) from search to look up LEARNING_PATHS.
    Empty string if no results.
    """
    hits = search(user_query, n_results=1)
    if not hits:
        return ""

    h = hits[0]
    title = h.get("title", "Unknown")
    content = h.get("content", "")
    key = h.get("lesson_id", "")  # Document key from semantic search

    paths = LEARNING_PATHS.get(key, [])  # Get paths from constant using key

    parts = [
        "=" * 60,
        "RELEVANT EDUCATION CONTENT (notes & question bank)",
        "=" * 60,
        f"\n--- {title} ---\n{content[:max_chars]}",
        "",
        "=" * 60,
        "LEARNING PATH (suggested order to study)",
        "=" * 60,
    ]
    for i, p in enumerate(paths, 1):
        parts.append(f"  {i}. {p}")
    if not paths:
        parts.append("  (None defined in LEARNING_PATHS)")
    parts.append("=" * 60)

    parts.append("")
    parts.append("END EDUCATION CONTEXT")
    parts.append("=" * 60)
    print(parts)
    return "\n".join(parts)


def add_document(
    title: str,
    content: str,
    lesson_id: str = "",
    doc_id: Optional[str] = None,
    client=None,
) -> None:
    """
    Add or upsert a single document.
    doc_id defaults to sanitized title.
    """
    try:
        c = client or get_client()
        col = get_collection(c)
        doc_id = doc_id or re.sub(r"[^\w\-]", "_", title.lower())[:100]
        clean = _strip_html(content)
        if not clean:
            return
        col.upsert(
            ids=[doc_id],
            documents=[clean],
            metadatas=[{"title": title, "lesson_id": lesson_id}],
        )
    except Exception:
        pass


def clear_collection(client=None) -> None:
    """Delete all documents (for re-indexing)."""
    try:
        c = client or get_client()
        c.delete_collection(EDUCATION_COLLECTION)
    except Exception:
        pass
