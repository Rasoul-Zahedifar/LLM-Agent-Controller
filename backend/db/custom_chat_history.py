# backend/db/custom_chat_history.py

import json
from typing import List, Optional

from langchain_core.chat_history import BaseChatMessageHistory
from langchain_core.messages import (
    BaseMessage,
    HumanMessage,
    AIMessage,
    message_to_dict,
    messages_from_dict,
)

from common.utils.database import SessionLocal
from models.models import ChatMessage


def _safe_json_load(value):
    """Attempt to decode JSON; return raw value on failure."""
    if not isinstance(value, str):
        return value
    if not value.startswith("[") and not value.startswith("{"):
        return value
    try:
        return json.loads(value)
    except Exception:
        return value


class CustomChatMessageHistory(BaseChatMessageHistory):
    """
    Simple + robust persistent chat history.
    Stores messages in app.db with full metadata.
    """

    def __init__(
        self,
        username: str,
        session_id: str,
        mode: str,
        llm_type: Optional[str] = None,
        llm_temperature: Optional[float] = None,
    ):
        self.username = username
        self.session_id = session_id
        self.mode = mode
        self.llm_type = llm_type
        self.llm_temperature = llm_temperature

        self._messages: List[BaseMessage] = []
        self._load_messages()


    @property
    def messages(self) -> List[BaseMessage]:
        return self._messages

    def get_messages(self) -> List[BaseMessage]:
        return self._messages


    def add_message(self, message: BaseMessage) -> None:
        """Add message in memory + persist to DB."""
        self._messages.append(message)

        message_type = (
            "human" if isinstance(message, HumanMessage)
            else "ai" if isinstance(message, AIMessage)
            else message.__class__.__name__.lower().replace("message", "")
        )

        # Prepare DB payload
        content = message.content
        serialized_content = (
            json.dumps(content) if isinstance(content, (list, dict)) else str(content)
        )

        record = ChatMessage(
            username=self.username,
            session_id=self.session_id,
            mode=self.mode,
            message_type=message_type,
            message_content=serialized_content,
            message_data=message_to_dict(message),
            llm_type=self.llm_type,
            llm_temperature=self.llm_temperature,
        )

        with SessionLocal() as db:
            db.add(record)
            db.commit()

    def add_user_message(self, content) -> None:
        self.add_message(HumanMessage(content=content))

    def add_ai_message(self, content: str) -> None:
        self.add_message(AIMessage(content=content))


    def clear(self) -> None:
        """Remove chat messages from DB + memory."""
        with SessionLocal() as db:
            db.query(ChatMessage).filter(
                ChatMessage.username == self.username,
                ChatMessage.session_id == self.session_id,
                ChatMessage.mode == self.mode,
            ).delete()
            db.commit()

        self._messages = []


    def _load_messages(self) -> None:
        """Load all messages from DB for this chat context."""
        self._messages = []

        try:
            with SessionLocal() as db:
                rows = (
                    db.query(ChatMessage)
                      .filter(
                          ChatMessage.username == self.username,
                          ChatMessage.session_id == self.session_id,
                          ChatMessage.mode == self.mode,
                      )
                      .order_by(ChatMessage.id.asc())
                      .all()
                )

            for row in rows:
                # Primary: full reconstruction from message_data
                if row.message_data:
                    try:
                        message = messages_from_dict([row.message_data])[0]
                        self._messages.append(message)
                        continue
                    except Exception:
                        pass  # Fallback below

                # Fallback reconstruction from content
                content = _safe_json_load(row.message_content)

                if row.message_type == "human":
                    self._messages.append(HumanMessage(content=content))
                elif row.message_type == "ai":
                    self._messages.append(AIMessage(content=content))
                # ignore unknown types

        except Exception:
            # DB/table missing or other failure → empty history
            self._messages = []
