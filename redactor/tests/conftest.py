import pymupdf
import pytest
from fastapi.testclient import TestClient

from app.main import app

FONT = "/System/Library/Fonts/Supplemental/Arial.ttf"


def make_pdf(lines: list[str]) -> bytes:
    """A one-page PDF with the given lines, written with a Cyrillic-capable font."""
    doc = pymupdf.open()
    page = doc.new_page()
    font = pymupdf.Font(fontbuffer=_font_bytes())
    writer = pymupdf.TextWriter(page.rect)
    for i, line in enumerate(lines):
        writer.append((72, 72 + i * 20), line, font=font, fontsize=11)
    writer.write_text(page)
    doc.set_metadata({"author": "Иванов Пётр Сергеевич", "title": "Договор"})
    return doc.tobytes()


def _font_bytes() -> bytes:
    import pathlib

    for candidate in (FONT, "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
        path = pathlib.Path(candidate)
        if path.exists():
            return path.read_bytes()
    pytest.skip("No Cyrillic font available for building a test PDF")


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)
