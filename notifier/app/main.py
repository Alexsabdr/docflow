import asyncio
import contextlib
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import datetime

from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from app.auth import UserId
from app.config import Settings, settings
from app.consumer import consume
from app.store import NotificationStore

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True, alias_generator=to_camel, populate_by_name=True)

    id: int
    kind: str
    document_id: int
    title: str
    text: str
    read: bool
    created_at: datetime


class Inbox(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    items: list[NotificationOut]
    unread: int


def create_app(config: Settings = settings, store: NotificationStore | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        app.state.store = store or NotificationStore.from_url(config.database_url)
        await app.state.store.create_schema()
        consumer = asyncio.create_task(consume(config, app.state.store)) if config.consume_events else None
        yield
        if consumer:
            consumer.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await consumer
        await app.state.store.dispose()

    app = FastAPI(title="Docflow notifier", version="0.1.0", lifespan=lifespan)
    app.state.config = config

    @app.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "UP"}

    @app.get("/api/notifications", response_model=Inbox, response_model_by_alias=True)
    async def inbox(request: Request, user: UserId, unread_only: bool = False) -> Inbox:
        store: NotificationStore = request.app.state.store
        items = await store.list_for(user, unread_only=unread_only)
        return Inbox(items=[NotificationOut.model_validate(n) for n in items], unread=await store.unread_count(user))

    @app.post("/api/notifications/{notification_id}/read", status_code=204)
    async def mark_read(notification_id: int, request: Request, user: UserId) -> None:
        if not await request.app.state.store.mark_read(notification_id, user):
            raise HTTPException(status_code=404, detail="Уведомление не найдено")

    @app.post("/api/notifications/read-all")
    async def mark_all_read(request: Request, user: UserId) -> dict[str, int]:
        return {"updated": await request.app.state.store.mark_all_read(user)}

    return app


app = create_app()
