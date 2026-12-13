import pytest

from app.detectors import mask, redact_text, scan

CONTRACT = (
    "Исполнитель: Волкова Екатерина Сергеевна, ИНН 503016613107, паспорт серии 4612 № 778899, "
    "тел. +7 (926) 111-22-33, ekaterina.volkova@example.com. Оплата на карту 4111 1111 1111 1111. "
    "СНИЛС 112-233-445 95."
)


def kinds(text: str) -> list[str]:
    return [f.kind for f in scan(text)]


def test_finds_every_kind_in_a_contract():
    assert kinds(CONTRACT) == ["inn", "passport", "phone", "email", "card", "snils"]


def test_values_and_positions_point_into_the_text():
    for f in scan(CONTRACT):
        assert CONTRACT[f.start : f.end] == f.value


@pytest.mark.parametrize("phone", ["+7 912 345-67-89", "8 (903) 555-12-34", "+79161234567", "8-800-555-35-35"])
def test_phone_formats(phone):
    assert kinds(f"Звоните: {phone}.") == ["phone"]


def test_company_requisites_are_not_personal_data():
    text = "ООО «Тонер-Сервис», ИНН 7760181590, р/с 40702810900000000001, сумма 1 480 000 рублей."
    assert scan(text) == []


def test_individual_account_is_reported():
    assert kinds("Счёт получателя 40817810099910004312") == ["account"]


def test_wrong_check_digits_are_ignored():
    assert scan("ИНН 503016613108, СНИЛС 112-233-445 96, карта 4111 1111 1111 1112") == []


def test_passport_needs_the_word_passport():
    assert kinds("Паспорт 4510 123456 выдан") == ["passport"]
    assert scan("Артикул 4510 123456") == []


def test_masks_keep_only_a_hint():
    assert mask("phone", "+7 912 345-67-89") == "+* *** ***-**-89"
    assert mask("email", "a.smirnov@mebel.example") == "a***@mebel.example"


def test_redact_text_replaces_every_finding():
    redacted = redact_text(CONTRACT)
    assert "778899" not in redacted
    assert "ekaterina.volkova" not in redacted
    assert "Волкова Екатерина Сергеевна" in redacted  # names are out of scope, see the module docstring


def test_text_extracted_from_pdf_is_normalised_but_values_keep_original_characters():
    text = "Телефон 8\u00a0(903)\u00a0555\u00ad12\u00ad34"
    [finding] = scan(text)
    assert finding.kind == "phone"
    assert finding.value == text[8:]
