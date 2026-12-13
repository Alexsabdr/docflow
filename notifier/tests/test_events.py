from datetime import UTC, datetime

import pytest
from pydantic import ValidationError

from app.events import DocumentEvent, build_notifications


def event(**overrides) -> DocumentEvent:
    data = {
        "type": "document.rejected",
        "documentId": 7,
        "documentType": "Договор",
        "title": "Договор аренды склада",
        "actor": "Морозов Д. А.",
        "recipients": [1, 1, 2],
        "comment": "Добавьте п. 4.3",
        "occurredAt": datetime(2026, 12, 1, tzinfo=UTC).isoformat(),
    }
    return DocumentEvent.model_validate(data | overrides)


def test_one_notification_per_recipient_even_if_listed_twice():
    drafts = build_notifications(event())
    assert [d.recipient_id for d in drafts] == [1, 2]
    assert drafts[0].kind == "rejected"


def test_rejection_text_carries_the_reason():
    [draft, _] = build_notifications(event())
    assert draft.text == "Морозов Д. А. вернул(а) «Договор аренды склада» на доработку: «Добавьте п. 4.3»"


@pytest.mark.parametrize(
    ("type_", "expected"),
    [
        ("document.submitted", "Морозов Д. А. просит согласовать договор «Договор аренды склада»"),
        ("document.registered", "«Договор аренды склада» зарегистрирован под номером ДГ-2026/0001"),
        ("document.overdue", "Срок согласования «Договор аренды склада» истёк"),
    ],
)
def test_texts(type_, expected):
    [draft, *_] = build_notifications(event(type=type_, regNumber="ДГ-2026/0001"))
    assert draft.text == expected


def test_event_without_recipients_is_invalid():
    with pytest.raises(ValidationError):
        event(recipients=[])
