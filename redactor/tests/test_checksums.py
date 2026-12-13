import pytest

from app.checksums import inn_valid, luhn_valid, snils_valid


@pytest.mark.parametrize("value", ["7760181590", "503016613107"])
def test_valid_inn(value):
    assert inn_valid(value)


@pytest.mark.parametrize("value", ["7760181591", "503016613108", "12345", "1234567890123"])
def test_invalid_inn(value):
    assert not inn_valid(value)


def test_snils():
    assert snils_valid("112-233-445 95")
    assert not snils_valid("112-233-445 96")


def test_luhn():
    assert luhn_valid("4111 1111 1111 1111")
    assert not luhn_valid("4111 1111 1111 1112")
    assert not luhn_valid("1234")
