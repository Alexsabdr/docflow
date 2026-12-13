from collections.abc import AsyncIterator
from datetime import UTC, datetime, timedelta

import json

import httpx
import jwt
import pytest

from app.config import Settings
from app.main import create_app
from app.store import NotificationStore

SECRET = "test-secret-for-notifier-tests-0123456789"
CONFIG = Settings(consume_events=False, jwt_secret=SECRET, database_url="sqlite+aiosqlite://")


def token(user_id: int, *, secret: str = SECRET, expires_in: timedelta = timedelta(hours=1)) -> str:
    now = datetime.now(UTC)
    claims = {"sub": str(user_id), "iss": "docflow", "iat": now, "exp": now + expires_in}
    return jwt.encode(claims, secret, algorithm="HS256")


def event_body(recipients: list[int], type_: str = "document.submitted") -> bytes:
    """The JSON exactly as the backend writes it: camelCase keys."""
    return json.dumps(
        {
            "type": type_,
            "documentId": 1,
            "documentType": "Договор",
            "title": "Договор поставки",
            "actor": "Иванов П. С.",
            "recipients": recipients,
            "comment": None,
            "occurredAt": "2026-12-01T09:00:00Z",
        }
    ).encode()


@pytest.fixture
async def store() -> AsyncIterator[NotificationStore]:
    s = NotificationStore.from_url("sqlite+aiosqlite://")
    await s.create_schema()
    yield s
    await s.dispose()


@pytest.fixture
async def client(store: NotificationStore) -> AsyncIterator[httpx.AsyncClient]:
    app = create_app(CONFIG, store)
    async with (
        app.router.lifespan_context(app),
        httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as c,
    ):
        yield c
