"""RabbitMQ consumer: document events become stored notifications."""

import asyncio
import logging

import aio_pika
from aio_pika.abc import AbstractIncomingMessage
from pydantic import ValidationError

from app.config import Settings
from app.events import DocumentEvent, build_notifications
from app.store import NotificationStore

log = logging.getLogger(__name__)


async def handle(message_id: str, body: bytes, store: NotificationStore) -> bool:
    """Returns False for a duplicate, which is fine: the message is acknowledged either way."""
    event = DocumentEvent.model_validate_json(body)
    stored = await store.add(message_id, build_notifications(event))
    if stored:
        log.info("Event %s (%s) -> %d recipient(s)", message_id, event.type, len(event.recipients))
    else:
        log.info("Event %s already processed, skipped", message_id)
    return stored


async def consume(config: Settings, store: NotificationStore) -> None:
    connection = await aio_pika.connect_robust(config.rabbit_url)
    async with connection:
        channel = await connection.channel()
        await channel.set_qos(prefetch_count=20)
        # Messages that cannot be parsed are not lost: they wait in the dead letter queue for a human.
        dead = await channel.declare_exchange(config.dead_letter_exchange, aio_pika.ExchangeType.FANOUT, durable=True)
        dead_queue = await channel.declare_queue(f"{config.queue}.dead", durable=True)
        await dead_queue.bind(dead)
        exchange = await channel.declare_exchange(config.exchange, aio_pika.ExchangeType.TOPIC, durable=True)
        queue = await channel.declare_queue(
            config.queue, durable=True, arguments={"x-dead-letter-exchange": config.dead_letter_exchange}
        )
        await queue.bind(exchange, routing_key="document.#")
        log.info("Listening on %s", config.queue)
        async with queue.iterator() as messages:
            async for message in messages:
                await _process(message, store)


async def _process(message: AbstractIncomingMessage, store: NotificationStore) -> None:
    if not message.message_id:
        log.error("Message without id, sent to the dead letter queue")
        await message.reject(requeue=False)
        return
    try:
        await handle(message.message_id, message.body, store)
    except ValidationError:
        log.exception("Malformed event %s, sent to the dead letter queue", message.message_id)
        await message.reject(requeue=False)
    except Exception:
        # Most likely the database is down: give it a moment and let the broker deliver again.
        log.exception("Event %s not stored, will retry", message.message_id)
        await asyncio.sleep(2)
        await message.nack(requeue=True)
    else:
        await message.ack()
