from datetime import timedelta

from app.consumer import handle
from tests.conftest import event_body, token


def auth(user_id: int, **kwargs) -> dict[str, str]:
    return {"Authorization": f"Bearer {token(user_id, **kwargs)}"}


async def test_each_user_sees_only_their_notifications(client, store):
    await handle("docflow-10", event_body([1]), store)
    await handle("docflow-11", event_body([2], "document.overdue"), store)

    response = await client.get("/api/notifications", headers=auth(1))

    assert response.status_code == 200
    body = response.json()
    assert body["unread"] == 1
    assert [n["kind"] for n in body["items"]] == ["submitted"]
    assert body["items"][0]["documentId"] == 1


async def test_tokens_are_checked(client):
    assert (await client.get("/api/notifications")).status_code == 401
    assert (await client.get("/api/notifications", headers=auth(1, secret="x" * 40))).status_code == 401
    assert (
        await client.get("/api/notifications", headers=auth(1, expires_in=timedelta(seconds=-5)))
    ).status_code == 401


async def test_mark_read_only_own(client, store):
    await handle("docflow-20", event_body([1]), store)
    [notification] = (await client.get("/api/notifications", headers=auth(1))).json()["items"]

    assert (await client.post(f"/api/notifications/{notification['id']}/read", headers=auth(2))).status_code == 404
    assert (await client.post(f"/api/notifications/{notification['id']}/read", headers=auth(1))).status_code == 204
    assert (await client.get("/api/notifications", headers=auth(1))).json()["unread"] == 0


async def test_mark_all_read(client, store):
    await handle("docflow-30", event_body([1]), store)
    await handle("docflow-31", event_body([1], "document.approved"), store)

    response = await client.post("/api/notifications/read-all", headers=auth(1))

    assert response.json() == {"updated": 2}
