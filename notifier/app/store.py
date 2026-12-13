from datetime import datetime

from sqlalchemy import Boolean, DateTime, Integer, String, UniqueConstraint, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from app.events import Draft


class Base(DeclarativeBase):
    pass


class Notification(Base):
    __tablename__ = "notifications"
    # The broker delivers at least once: a repeated event hits this constraint instead of a second notification.
    __table_args__ = (UniqueConstraint("event_id", "recipient_id", name="uq_notification_event_recipient"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    event_id: Mapped[str] = mapped_column(String(100))
    recipient_id: Mapped[int] = mapped_column(Integer, index=True)
    kind: Mapped[str] = mapped_column(String(30))
    document_id: Mapped[int] = mapped_column(Integer)
    title: Mapped[str] = mapped_column(String(200))
    text: Mapped[str] = mapped_column(String(1500))
    read: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class NotificationStore:
    def __init__(self, engine: AsyncEngine) -> None:
        self.engine = engine
        self.sessions = async_sessionmaker(engine, expire_on_commit=False)

    @classmethod
    def from_url(cls, url: str) -> "NotificationStore":
        return cls(create_async_engine(url, pool_pre_ping=True))

    async def create_schema(self) -> None:
        async with self.engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

    async def add(self, event_id: str, drafts: list[Draft]) -> bool:
        """Stores all notifications of one event atomically. Returns False if the event was already stored."""
        try:
            async with self.sessions.begin() as session:
                session.add_all(Notification(event_id=event_id, **d.model_dump()) for d in drafts)
        except IntegrityError:
            return False
        return True

    async def list_for(self, recipient_id: int, unread_only: bool = False, limit: int = 30) -> list[Notification]:
        query = select(Notification).where(Notification.recipient_id == recipient_id)
        if unread_only:
            query = query.where(Notification.read.is_(False))
        query = query.order_by(Notification.created_at.desc(), Notification.id.desc()).limit(limit)
        async with self.sessions() as session:
            return list((await session.scalars(query)).all())

    async def unread_count(self, recipient_id: int) -> int:
        query = select(func.count()).where(Notification.recipient_id == recipient_id, Notification.read.is_(False))
        async with self.sessions() as session:
            return (await session.execute(query)).scalar_one()

    async def mark_read(self, notification_id: int, recipient_id: int) -> bool:
        """Only the owner can mark it: someone else's id simply matches nothing."""
        async with self.sessions.begin() as session:
            result = await session.execute(
                update(Notification)
                .where(Notification.id == notification_id, Notification.recipient_id == recipient_id)
                .values(read=True)
            )
            return result.rowcount > 0

    async def mark_all_read(self, recipient_id: int) -> int:
        async with self.sessions.begin() as session:
            result = await session.execute(
                update(Notification)
                .where(Notification.recipient_id == recipient_id, Notification.read.is_(False))
                .values(read=True)
            )
            return result.rowcount

    async def dispose(self) -> None:
        await self.engine.dispose()
