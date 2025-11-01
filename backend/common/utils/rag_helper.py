"""
RAG Helper - Simple RAG functionality for chat interfaces.

This provides document retrieval capabilities to chat interfaces
without the complexity of vector databases.
"""

from langchain.document_loaders import PyPDFLoader
from typing import Optional, List
import os


def extract_pdf_content(file_path: str, max_chars: int = 50000) -> Optional[str]:
    """
    Extract text content from a PDF file.
    
    Args:
        file_path: Path to the PDF file
        max_chars: Maximum characters to extract (default 50k ~= 12k tokens)
        
    Returns:
        Extracted text or None if error
    """
    try:
        if not os.path.exists(file_path):
            return None
            
        loader = PyPDFLoader(file_path)
        pdf_docs = loader.load()
        
        # Combine all pages
        full_text = "\n\n".join([doc.page_content for doc in pdf_docs])
        
        # Truncate if too long
        if len(full_text) > max_chars:
            full_text = full_text[:max_chars] + "\n\n[... Document truncated ...]"
        
        return full_text
        
    except Exception as e:
        print(f"Error extracting PDF content: {e}")
        return None


def search_in_pdf(file_path: str, query: str, context_size: int = 3000) -> Optional[str]:
    """
    Simple keyword search in PDF to find relevant context.
    
    This is a lightweight alternative to vector search:
    - Splits document into chunks
    - Searches for query keywords
    - Returns relevant chunks
    
    Args:
        file_path: Path to the PDF file
        query: Search query
        context_size: Characters per chunk
        
    Returns:
        Relevant text chunks or None
    """
    try:
        full_text = extract_pdf_content(file_path, max_chars=200000)
        if not full_text:
            return None
        
        # Simple keyword-based search
        query_words = set(query.lower().split())
        
        # Split into chunks
        chunks = []
        for i in range(0, len(full_text), context_size):
            chunk = full_text[i:i + context_size]
            chunks.append(chunk)
        
        # Score chunks by keyword overlap
        scored_chunks = []
        for chunk in chunks:
            chunk_words = set(chunk.lower().split())
            overlap = len(query_words.intersection(chunk_words))
            if overlap > 0:
                scored_chunks.append((overlap, chunk))
        
        # Get top 3 chunks
        scored_chunks.sort(reverse=True, key=lambda x: x[0])
        top_chunks = [chunk for _, chunk in scored_chunks[:3]]
        
        if top_chunks:
            return "\n\n---\n\n".join(top_chunks)
        else:
            # If no keywords match, return first chunk as fallback
            return chunks[0] if chunks else None
            
    except Exception as e:
        print(f"Error searching PDF: {e}")
        return None


def get_rag_context(file_path: Optional[str], query: str, use_search: bool = True) -> str:
    """
    Get RAG context for a query.
    
    Args:
        file_path: Path to PDF file (can be None)
        query: User query
        use_search: If True, use keyword search; if False, return full doc
        
    Returns:
        Formatted context string to add to prompt
    """
    if not file_path or not os.path.exists(file_path):
        return ""
    
    try:
        if use_search:
            content = search_in_pdf(file_path, query, context_size=3000)
        else:
            content = extract_pdf_content(file_path, max_chars=50000)
        
        if not content:
            return ""
        
        # Format as context
        return f"""

---
**Reference Document Context:**

{content}

---

(Use the above document context to help answer the user's question if relevant.)
"""
    except Exception as e:
        print(f"Error getting RAG context: {e}")
        return ""


def get_available_documents(username: str) -> List[str]:
    """
    Get list of available PDF documents for a user.
    
    Args:
        username: Username
        
    Returns:
        List of file paths
    """
    try:
        user_uploads = os.path.join("user_data", username, "uploads")
        if not os.path.exists(user_uploads):
            return []
        
        pdf_files = [
            os.path.join(user_uploads, f)
            for f in os.listdir(user_uploads)
            if f.endswith('.pdf')
        ]
        
        return pdf_files
        
    except Exception as e:
        print(f"Error getting documents: {e}")
        return []


def get_latest_document(username: str) -> Optional[str]:
    """
    Get the most recently uploaded document for a user.
    
    Args:
        username: Username
        
    Returns:
        Path to latest PDF or None
    """
    try:
        docs = get_available_documents(username)
        if not docs:
            return None
        
        # Sort by modification time (most recent first)
        docs.sort(key=lambda x: os.path.getmtime(x), reverse=True)
        return docs[0]
        
    except Exception as e:
        print(f"Error getting latest document: {e}")
        return None


