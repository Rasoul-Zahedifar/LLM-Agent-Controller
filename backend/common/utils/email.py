import os
from pathlib import Path
from typing import Any

import httpx
from dotenv import load_dotenv

from common.utils.email_templates import (
    password_reset_html,
    password_reset_plain,
    verification_html,
    verification_plain,
)

load_dotenv(Path(__file__).resolve().parents[2] / ".env")

RESEND_API_URL = "https://api.resend.com/emails"


class EmailConfigError(RuntimeError):
    pass


class EmailSendError(RuntimeError):
    pass


def get_email_address() -> str:
    address = os.getenv("EMAIL_ADDRESS")
    if not address:
        raise EmailConfigError("EMAIL_ADDRESS is not configured")
    return address


def _get_resend_config() -> tuple[str, str]:
    api_key = os.getenv("RESEND_API_KEY")
    from_email = os.getenv("RESEND_FROM_EMAIL")
    if not api_key or not from_email:
        raise EmailConfigError("Resend is not configured")
    return api_key, from_email


def send_email(
    to: str,
    subject: str,
    html_body: str,
    plain_body: str,
    attachments: list[dict[str, Any]] | None = None,
) -> None:
    api_key, from_email = _get_resend_config()

    payload: dict[str, Any] = {
        "from": from_email,
        "to": [to],
        "subject": subject,
        "html": html_body,
        "text": plain_body,
    }
    if attachments:
        payload["attachments"] = attachments

    response = httpx.post(
        RESEND_API_URL,
        headers={"Authorization": f"Bearer {api_key}"},
        json=payload,
        timeout=30.0,
    )
    if response.status_code >= 400:
        raise EmailSendError(response.text)


def send_verification_email(to: str, code: str, expires_minutes: int = 10) -> None:
    send_email(
        to=to,
        subject="Verify your email address",
        html_body=verification_html(code, expires_minutes),
        plain_body=verification_plain(code, expires_minutes),
    )


def send_password_reset_email(to: str, reset_link: str, expires_minutes: int = 10) -> None:
    send_email(
        to=to,
        subject="Reset your password",
        html_body=password_reset_html(reset_link, expires_minutes),
        plain_body=password_reset_plain(reset_link, expires_minutes),
    )
