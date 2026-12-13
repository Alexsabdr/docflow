import pymupdf
import pytest

from app.detectors import normalise
from app.pdf import NotAPdfError, redact_pdf
from tests.conftest import make_pdf


def text_of(data: bytes) -> str:
    with pymupdf.open(stream=data, filetype="pdf") as doc:
        return normalise("".join(page.get_text() for page in doc))


def test_personal_data_is_removed_from_the_file_not_just_covered():
    pdf = make_pdf(
        [
            "Арендодатель: паспорт 4510 123456",
            "Телефон 8 (903) 555-12-34, СНИЛС 112-233-445 95",
            "Арендная плата 410 000 рублей",
        ]
    )

    result = redact_pdf(pdf)

    text = text_of(result.content)
    assert "123456" not in text
    assert "555-12-34" not in text
    assert "112-233-445" not in text
    assert "410 000" in text
    assert result.redactions == 3


def test_metadata_is_cleared():
    result = redact_pdf(make_pdf(["Без персональных данных"]))
    with pymupdf.open(stream=result.content, filetype="pdf") as doc:
        assert not doc.metadata.get("author")
    assert result.redactions == 0


def test_garbage_is_refused():
    with pytest.raises(NotAPdfError):
        redact_pdf(b"definitely not a pdf")
