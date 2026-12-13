import pytest
from pydantic import ValidationError

from app.consumer import handle
from tests.conftest import event_body


async def test_event_becomes_notifications(store):
    assert await handle("docflow-1", event_body([1, 2]), store)

    assert len(await store.list_for(1)) == 1
    assert len(await store.list_for(2)) == 1


async def test_repeated_delivery_is_stored_once(store):
    await handle("docflow-2", event_body([1]), store)
    assert not await handle("docflow-2", event_body([1]), store)

    assert len(await store.list_for(1)) == 1


async def test_malformed_event_is_refused(store):
    with pytest.raises(ValidationError):
        await handle("docflow-3", b'{"type": "document.submitted"}', store)
