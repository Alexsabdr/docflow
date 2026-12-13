from tests.conftest import make_pdf


def test_scan_returns_positions_and_masks_but_not_values(client):
    response = client.post("/api/v1/scan", json={"text": "Звоните +7 912 345-67-89"})

    assert response.status_code == 200
    [finding] = response.json()["findings"]
    assert finding == {
        "kind": "phone",
        "label": "Телефон",
        "start": 8,
        "end": 24,
        "masked": "+* *** ***-**-89",
    }
    assert "345-67" not in response.text


def test_redact_returns_pdf_with_count(client):
    pdf = make_pdf(["Почта ivan.petrov@example.com"])

    response = client.post("/api/v1/redact", files={"file": ("a.pdf", pdf, "application/pdf")})

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert response.headers["x-redactions"] == "1"
    assert response.content.startswith(b"%PDF")


def test_redact_refuses_non_pdf(client):
    response = client.post("/api/v1/redact", files={"file": ("a.pdf", b"hello", "application/pdf")})
    assert response.status_code == 422


def test_too_long_text_is_refused(client):
    assert client.post("/api/v1/scan", json={"text": "x" * 200_001}).status_code == 422
