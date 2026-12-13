"""Document events as the backend publishes them, and the notification text each one becomes."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel


class DocumentEvent(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    type: str
    document_id: int
    document_type: str
    title: str
    reg_number: str | None = None
    actor: str | None = None
    recipients: list[int] = Field(min_length=1)
    comment: str | None = None
    occurred_at: datetime


class Draft(BaseModel):
    recipient_id: int
    kind: str
    document_id: int
    title: str
    text: str
    created_at: datetime


def _text(e: DocumentEvent) -> str:
    title = f"«{e.title}»"
    match e.type:
        case "document.submitted":
            return f"{e.actor} просит согласовать {e.document_type.lower()} {title}"
        case "document.stage_started":
            return f"Ваша очередь согласовать {title}: предыдущий этап пройден"
        case "document.visa_given":
            return f"{e.actor} согласовал(а) {title}" + (f": «{e.comment}»" if e.comment else "")
        case "document.approved":
            return f"{title} согласован всеми участниками и передан в канцелярию"
        case "document.rejected":
            return f"{e.actor} вернул(а) {title} на доработку: «{e.comment}»"
        case "document.recalled":
            return f"Автор отозвал {title}, ваше решение больше не нужно"
        case "document.registered":
            return f"{title} зарегистрирован под номером {e.reg_number}"
        case "document.overdue":
            return f"Срок согласования {title} истёк"
        case _:
            return f"Новое событие по документу {title}"


def build_notifications(event: DocumentEvent) -> list[Draft]:
    text = _text(event)
    return [
        Draft(
            recipient_id=recipient,
            kind=event.type.removeprefix("document."),
            document_id=event.document_id,
            title=event.title,
            text=text,
            created_at=event.occurred_at,
        )
        for recipient in dict.fromkeys(event.recipients)
    ]
