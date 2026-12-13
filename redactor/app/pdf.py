"""Masking inside PDF files.

A black rectangle drawn on top is not enough: the text would still be in the file and could be copied out.
PyMuPDF redactions remove the characters under the area from the page content, then paint over it.
"""

from dataclasses import dataclass

import pymupdf

from app.detectors import scan


class NotAPdfError(ValueError):
    pass


@dataclass(frozen=True)
class RedactionResult:
    content: bytes
    redactions: int
    pages: int


def redact_pdf(data: bytes) -> RedactionResult:
    try:
        doc = pymupdf.open(stream=data, filetype="pdf")
    except (pymupdf.FileDataError, RuntimeError) as e:
        raise NotAPdfError("Файл не похож на PDF") from e

    with doc:
        if doc.needs_pass:
            raise NotAPdfError("PDF защищён паролем")
        total = 0
        for page in doc:
            found = scan(page.get_text())
            for finding in found:
                # The finding is located again on the page: extracted text loses coordinates.
                for area in page.search_for(finding.value):
                    page.add_redact_annot(area, fill=(0, 0, 0))
                    total += 1
            if found:
                page.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_NONE)
        # Author names and editing history often sit in the metadata.
        doc.set_metadata({})
        doc.del_xml_metadata()
        return RedactionResult(doc.tobytes(garbage=4, deflate=True), total, doc.page_count)
