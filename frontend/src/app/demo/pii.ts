import type { Finding } from '@/shared/api';

/**
 * The redactor's rules, ported for the demo so personal data can be shown without the Python service.
 * Keep in sync with redactor/app/detectors.py; the tests on both sides use the same examples.
 */

const digits = (v: string) => [...v].filter((c) => c >= '0' && c <= '9').map(Number);

export function innValid(value: string): boolean {
  const d = digits(value);
  const check = (w: number[], n: number) => (w.reduce((s, x, i) => s + x * d[i], 0) % 11) % 10 === d[n];
  if (d.length === 10) return check([2, 4, 10, 3, 5, 9, 4, 6, 8], 9);
  if (d.length === 12)
    return check([7, 2, 4, 10, 3, 5, 9, 4, 6, 8], 10) && check([3, 7, 2, 4, 10, 3, 5, 9, 4, 6, 8], 11);
  return false;
}

export function snilsValid(value: string): boolean {
  const d = digits(value);
  if (d.length !== 11) return false;
  const total = d.slice(0, 9).reduce((s, x, i) => s + x * (9 - i), 0);
  let control = total < 100 ? total : total === 100 || total === 101 ? 0 : total % 101;
  if (control === 100) control = 0;
  return control === d[9] * 10 + d[10];
}

export function luhnValid(value: string): boolean {
  const d = digits(value);
  if (d.length < 13 || d.length > 19) return false;
  const sum = d.reverse().reduce((s, x, i) => s + (i % 2 ? (x > 4 ? x * 2 - 9 : x * 2) : x), 0);
  return sum % 10 === 0;
}

interface Detector {
  kind: string;
  label: string;
  pattern: RegExp;
  group?: number;
  check?: (v: string) => boolean;
}

const DETECTORS: Detector[] = [
  { kind: 'email', label: 'Эл. почта', pattern: /[\p{L}\p{N}_.+-]+@[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)+/gu },
  {
    kind: 'passport',
    label: 'Паспорт',
    pattern: /паспорт\p{L}*(?:\s+(?:гражданина\s+)?(?:РФ|серии|серия))?\s*(\d{2}\s?\d{2}\s*(?:№|N|номер)?\s*\d{6})/giu,
    group: 1,
  },
  { kind: 'snils', label: 'СНИЛС', pattern: /(?<![\d-])\d{3}-\d{3}-\d{3}[\s-]\d{2}(?![\d-])/g, check: snilsValid },
  { kind: 'inn', label: 'ИНН физлица', pattern: /(?<!\d)\d{12}(?!\d)/g, check: innValid },
  { kind: 'account', label: 'Счёт физлица', pattern: /(?<!\d)408\d{17}(?!\d)/g },
  { kind: 'card', label: 'Банковская карта', pattern: /(?<![\d-])(?:\d[ -]?){12,18}\d(?![\d-])/g, check: luhnValid },
  {
    kind: 'phone',
    label: 'Телефон',
    pattern: /(?<![\d+])(?:\+7|8)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}(?!\d)/g,
  },
];

export function mask(kind: string, value: string): string {
  if (kind === 'email') {
    const [name, domain] = value.split('@');
    return `${name.charAt(0)}***@${domain}`;
  }
  const total = digits(value).length;
  let seen = 0;
  return [...value].map((c) => (c >= '0' && c <= '9' ? (seen++ >= total - 2 ? c : '*') : c)).join('');
}

export function scan(text: string): Finding[] {
  const plain = text.replace(/[\u00a0\u2007\u202f]/g, ' ').replace(/[\u00ad\u2010-\u2014\u2212]/g, '-');
  const candidates: (Finding & { order: number })[] = [];
  DETECTORS.forEach((d, order) => {
    for (const m of plain.matchAll(d.pattern)) {
      const value = d.group ? m[d.group] : m[0];
      const start = m.index + (d.group ? m[0].indexOf(value) : 0);
      if (d.check && !d.check(value)) continue;
      const original = text.slice(start, start + value.length);
      candidates.push({
        kind: d.kind,
        label: d.label,
        start,
        end: start + value.length,
        masked: mask(d.kind, original),
        order,
      });
    }
  });
  const chosen: Finding[] = [];
  candidates
    .sort((a, b) => a.order - b.order || b.end - b.start - (a.end - a.start))
    .forEach(({ order: _order, ...c }) => {
      if (chosen.every((f) => c.end <= f.start || c.start >= f.end)) chosen.push(c);
    });
  return chosen.sort((a, b) => a.start - b.start);
}
