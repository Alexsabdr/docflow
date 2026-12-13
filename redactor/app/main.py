import logging

from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, Field

from app.config import settings
from app.detectors import scan
from app.pdf import NotAPdfError, redact_pdf

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("redactor")


class ScanRequest(BaseModel):
    text: str = Field(max_length=settings.max_text_chars)


class FindingOut(BaseModel):
    kind: str
    label: str
    start: int
    end: int
    masked: str


class ScanResponse(BaseModel):
    findings: list[FindingOut]


app = FastAPI(title="Docflow redactor", version="0.1.0")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "UP"}


@app.post("/api/v1/scan")
def scan_text(request: ScanRequest) -> ScanResponse:
    """Positions are in characters of the given text, so the UI can highlight them.
    The found values themselves are never returned, only their masks."""
    findings = scan(request.text)
    return ScanResponse(
        findings=[FindingOut(kind=f.kind, label=f.label, start=f.start, end=f.end, masked=f.masked) for f in findings]
    )


@app.post("/api/v1/redact")
async def redact(file: UploadFile) -> Response:
    data = await file.read(settings.max_upload_bytes + 1)
    if len(data) > settings.max_upload_bytes:
        raise HTTPException(status_code=413, detail="Файл больше допустимого размера")
    try:
        result = redact_pdf(data)
    except NotAPdfError as e:
        raise HTTPException(status_code=422, detail=str(e)) from e
    # Counts only: file contents and found values do not go to the logs.
    log.info("Redacted %d area(s) on %d page(s)", result.redactions, result.pages)
    return Response(
        content=result.content,
        media_type="application/pdf",
        headers={"X-Redactions": str(result.redactions)},
    )
