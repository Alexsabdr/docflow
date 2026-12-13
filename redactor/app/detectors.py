"""Rules that find personal data in Russian business text.

Only data about people is reported: an individual's ИНН (12 digits) but not a company's (10),
an individual's bank account (408...) but not a company's settlement account. Names of people are not detected:
telling "Иванов" the person from "Иванов" the street needs a language model, which is out of scope here.
"""

import re
from collections.abc import Callable, Iterator
from dataclasses import dataclass

from app.checksums import inn_valid, luhn_valid, snils_valid


@dataclass(frozen=True)
class Finding:
    kind: str
    label: str
    start: int
    end: int
    value: str

    @property
    def masked(self) -> str:
        return mask(self.kind, self.value)


@dataclass(frozen=True)
class Detector:
    kind: str
    label: str
    pattern: re.Pattern[str]
    group: int = 0
    check: Callable[[str], bool] | None = None


DETECTORS: tuple[Detector, ...] = (
    Detector("email", "Эл. почта", re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")),
    Detector(
        "passport",
        "Паспорт",
        re.compile(
            r"паспорт\w*(?:\s+(?:гражданина\s+)?(?:РФ|серии|серия))?\s*(\d{2}\s?\d{2}\s*(?:№|N|номер)?\s*\d{6})",
            re.I,
        ),
        group=1,
    ),
    Detector("snils", "СНИЛС", re.compile(r"(?<![\d-])\d{3}-\d{3}-\d{3}[\s-]\d{2}(?![\d-])"), check=snils_valid),
    Detector("inn", "ИНН физлица", re.compile(r"(?<!\d)\d{12}(?!\d)"), check=inn_valid),
    Detector("account", "Счёт физлица", re.compile(r"(?<!\d)408\d{17}(?!\d)")),
    Detector("card", "Банковская карта", re.compile(r"(?<![\d-])(?:\d[ -]?){12,18}\d(?![\d-])"), check=luhn_valid),
    Detector(
        "phone",
        "Телефон",
        re.compile(r"(?<![\d+])(?:\+7|8)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}(?!\d)"),
    ),
)


# Text from PDFs comes with no-break spaces and soft hyphens in place of ordinary ones.
# The mapping is one character to one character, so positions in the normalised text match the original.
_NORMALISE = str.maketrans(
    {
        "\u00a0": " ",
        "\u2007": " ",
        "\u202f": " ",
        "\u00ad": "-",
        "\u2010": "-",
        "\u2011": "-",
        "\u2012": "-",
        "\u2013": "-",
        "\u2014": "-",
        "\u2212": "-",
    }
)


def normalise(text: str) -> str:
    return text.translate(_NORMALISE)


def _candidates(text: str) -> Iterator[Finding]:
    plain = normalise(text)
    for detector in DETECTORS:
        for match in detector.pattern.finditer(plain):
            start, end = match.span(detector.group)
            if detector.check is None or detector.check(plain[start:end]):
                # The original characters are kept: the PDF search needs them exactly as on the page.
                yield Finding(detector.kind, detector.label, start, end, text[start:end])


def scan(text: str) -> list[Finding]:
    """All findings in text order. Overlaps go to the earlier rule in DETECTORS, then to the longer match."""
    order = {d.kind: i for i, d in enumerate(DETECTORS)}
    chosen: list[Finding] = []
    for candidate in sorted(_candidates(text), key=lambda f: (order[f.kind], -(f.end - f.start))):
        if all(candidate.end <= f.start or candidate.start >= f.end for f in chosen):
            chosen.append(candidate)
    return sorted(chosen, key=lambda f: f.start)


def mask(kind: str, value: str) -> str:
    """Enough to recognise which item it is, not enough to use it."""
    if kind == "email":
        name, _, domain = value.partition("@")
        return f"{name[:1]}***@{domain}"
    digits_total = sum(c.isdigit() for c in value)
    keep_from = digits_total - 2
    seen = 0
    out = []
    for c in value:
        if c.isdigit():
            out.append(c if seen >= keep_from else "*")
            seen += 1
        else:
            out.append(c)
    return "".join(out)


def redact_text(text: str, findings: list[Finding] | None = None) -> str:
    """The text with every finding replaced by its mask."""
    result = text
    for f in sorted(findings if findings is not None else scan(text), key=lambda f: f.start, reverse=True):
        result = result[: f.start] + f.masked + result[f.end :]
    return result
