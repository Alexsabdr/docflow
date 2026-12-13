"""Control digits of Russian identifiers. A number with a wrong check digit is not reported:
in contracts long digit runs are everywhere (amounts, article numbers), checksums keep false alarms low."""


def _digits(value: str) -> list[int]:
    return [int(c) for c in value if c.isdigit()]


def inn_valid(value: str) -> bool:
    """ИНН: 10 digits for companies, 12 for individuals."""
    d = _digits(value)

    def check(weights: list[int], n: int) -> bool:
        return sum(w * x for w, x in zip(weights, d[:n], strict=True)) % 11 % 10 == d[n]

    if len(d) == 10:
        return check([2, 4, 10, 3, 5, 9, 4, 6, 8], 9)
    if len(d) == 12:
        return check([7, 2, 4, 10, 3, 5, 9, 4, 6, 8], 10) and check([3, 7, 2, 4, 10, 3, 5, 9, 4, 6, 8], 11)
    return False


def snils_valid(value: str) -> bool:
    """СНИЛС: 9 digits and a two-digit control number."""
    d = _digits(value)
    if len(d) != 11:
        return False
    total = sum(x * (9 - i) for i, x in enumerate(d[:9]))
    control = total if total < 100 else 0 if total in (100, 101) else total % 101
    control = 0 if control == 100 else control
    return control == d[9] * 10 + d[10]


def luhn_valid(value: str) -> bool:
    """Bank card numbers."""
    d = _digits(value)
    if not 13 <= len(d) <= 19:
        return False
    total = 0
    for i, x in enumerate(reversed(d)):
        if i % 2 == 1:
            x = x * 2 - 9 if x > 4 else x * 2
        total += x
    return total % 10 == 0
