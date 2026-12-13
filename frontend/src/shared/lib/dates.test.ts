import { describe, expect, it } from 'vitest';
import { deadline } from './dates';

const NOW = Date.parse('2026-12-01T09:00:00Z');
const at = (hours: number) => new Date(NOW + hours * 3_600_000).toISOString();

describe('deadline', () => {
  it('counts hours left with the right word form', () => {
    expect(deadline(at(1), NOW).text).toBe('осталось 1 час');
    expect(deadline(at(3), NOW)).toEqual({ text: 'осталось 3 часа', overdue: false, urgent: true });
    expect(deadline(at(11), NOW).text).toBe('осталось 11 часов');
    expect(deadline(at(22), NOW).text).toBe('осталось 22 часа');
  });

  it('reports overdue stages', () => {
    expect(deadline(at(-2), NOW)).toEqual({ text: 'просрочено на 2 часа', overdue: true, urgent: true });
  });

  it('shows a date for distant deadlines', () => {
    expect(deadline(at(72), NOW).text).toBe('до 4 декабря');
  });
});
