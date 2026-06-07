import re

PASSWORD_MIN_LENGTH = 8
PASSWORD_MAX_LENGTH = 20

PASSWORD_REQUIREMENTS_TEXT = (
    "Password must be 8-20 characters and include uppercase, lowercase, "
    "a number, and a special character."
)

_SPECIAL_CHAR_PATTERN = re.compile(r"[!@#$%^&*()_+\-=\[\]{}|;:'\",.<>?/`~\\]")


def validate_user_password(password: str) -> str | None:
    if not password:
        return PASSWORD_REQUIREMENTS_TEXT
    if len(password) < PASSWORD_MIN_LENGTH or len(password) > PASSWORD_MAX_LENGTH:
        return PASSWORD_REQUIREMENTS_TEXT
    if not re.search(r"[A-Z]", password):
        return PASSWORD_REQUIREMENTS_TEXT
    if not re.search(r"[a-z]", password):
        return PASSWORD_REQUIREMENTS_TEXT
    if not re.search(r"\d", password):
        return PASSWORD_REQUIREMENTS_TEXT
    if not _SPECIAL_CHAR_PATTERN.search(password):
        return PASSWORD_REQUIREMENTS_TEXT
    return None


def assert_user_password(password: str) -> str:
    error = validate_user_password(password)
    if error:
        raise ValueError(error)
    return password
