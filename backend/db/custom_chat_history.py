# backend/db/custom_chat_history.py

"""
Custom chat message history that stores messages in a structured table
with separate username, session_id, and mode columns.
"""

from typing import List
from langchain_core.chat_history import BaseChatMessageHistory
from langchain_core.messages import BaseMessage, HumanMessage, AIMessage, message_to_dict, messages_from_dict
from common.utils.database import SessionLocal
from models.models import ChatMessage


class CustomChatMessageHistory(BaseChatMessageHistory):
    """
    Custom chat message history that stores messages in app.db with
    proper username, session_id, and mode columns.
    """
    
    def __init__(self, username: str, session_id: str, mode: str, llm_type: str = None, llm_temperature: float = None):
        """
        Initialize custom chat message history.
        
        Args:
            username: The username
            session_id: The session ID
            mode: The mode ("teaching" or "result-only")
            llm_type: The LLM model type used (e.g., "gpt-4", "claude")
            llm_temperature: The temperature used for the LLM
        """
        self.username = username
        self.session_id = session_id
        self.mode = mode
        self.llm_type = llm_type
        self.llm_temperature = llm_temperature
        self._messages: List[BaseMessage] = []
        self._load_messages()
    
    @property
    def messages(self) -> List[BaseMessage]:
        """Return list of messages in this chat history."""
        return self._messages
    
    def get_messages(self) -> List[BaseMessage]:
        """Return list of messages in this chat history."""
        return self._messages
    
    def add_message(self, message: BaseMessage) -> None:
        """Add a message to the chat history."""
        self._messages.append(message)
        
        # Determine message type
        if isinstance(message, HumanMessage):
            message_type = "human"
        elif isinstance(message, AIMessage):
            message_type = "ai"
        else:
            message_type = message.__class__.__name__.lower().replace("message", "")
        
        # Convert message to dict for storage
        message_dict = message_to_dict(message)
        
        # Store in database
        with SessionLocal() as db:
            chat_msg = ChatMessage(
                username=self.username,
                session_id=self.session_id,
                mode=self.mode,
                message_type=message_type,
                message_content=message.content if hasattr(message, 'content') else str(message),
                message_data=message_dict,
                llm_type=self.llm_type,
                llm_temperature=self.llm_temperature
            )
            # Note: created_at and updated_at are automatically set by SQLAlchemy defaults
            db.add(chat_msg)
            db.commit()
    
    def add_user_message(self, content: str) -> None:
        """Add a user message."""
        message = HumanMessage(content=content)
        self.add_message(message)
    
    def add_ai_message(self, content: str) -> None:
        """Add an AI message."""
        message = AIMessage(content=content)
        self.add_message(message)
    
    def clear(self) -> None:
        """Clear all messages from this chat history."""
        with SessionLocal() as db:
            db.query(ChatMessage).filter(
                ChatMessage.username == self.username,
                ChatMessage.session_id == self.session_id,
                ChatMessage.mode == self.mode
            ).delete()
            db.commit()
        self._messages = []
    
    def _load_messages(self) -> None:
        """Load messages from database."""
        # Clear existing messages to ensure fresh load
        self._messages = []
        
        try:
            with SessionLocal() as db:
                messages_data = db.query(ChatMessage).filter(
                    ChatMessage.username == self.username,
                    ChatMessage.session_id == self.session_id,
                    ChatMessage.mode == self.mode
                ).order_by(ChatMessage.id.asc()).all()
                
                for msg_data in messages_data:
                    try:
                        if msg_data.message_data:
                            # Try to reconstruct message from stored data
                            message = messages_from_dict([msg_data.message_data])[0]
                            self._messages.append(message)
                        else:
                            # Fallback: create message from content
                            if msg_data.message_type == "human":
                                message = HumanMessage(content=msg_data.message_content)
                            elif msg_data.message_type == "ai":
                                message = AIMessage(content=msg_data.message_content)
                            else:
                                continue
                            self._messages.append(message)
                    except Exception:
                        # If message reconstruction fails, try fallback
                        try:
                            if msg_data.message_type == "human":
                                message = HumanMessage(content=msg_data.message_content or "")
                            elif msg_data.message_type == "ai":
                                message = AIMessage(content=msg_data.message_content or "")
                            else:
                                continue
                            self._messages.append(message)
                        except Exception:
                            # Skip malformed messages
                            continue
        except Exception:
            # If table doesn't exist or query fails, start with empty messages
            # The table will be created automatically when first message is added
            self._messages = []

