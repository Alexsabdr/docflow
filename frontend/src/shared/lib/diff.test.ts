import { describe, expect, it } from 'vitest';
import { diffWords, hasChanges } from './diff';

const join = (parts: ReturnType<typeof diffWords>, skip: 'added' | 'removed') =>
  parts
    .filter((p) => p.kind !== skip)
    .map((p) => p.text)
    .join('');

describe('diffWords', () => {
  it('marks an inserted clause', () => {
    const parts = diffWords('Срок поставки 20 дней.', 'Срок поставки 20 рабочих дней.');
    expect(parts).toEqual([
      { kind: 'same', text: 'Срок поставки 20 ' },
      { kind: 'added', text: 'рабочих ' },
      { kind: 'same', text: 'дней.' },
    ]);
  });

  it('reproduces both texts exactly', () => {
    const before = 'Арендная плата 400 000 рублей.\n\nОбеспечительный платёж — одна плата.';
    const after = 'Арендная плата 410 000 рублей.\n\nОбеспечительный платёж — две платы.\n\nВозврат в течение 10 дней.';
    const parts = diffWords(before, after);
    expect(join(parts, 'added')).toBe(before);
    expect(join(parts, 'removed')).toBe(after);
  });

  it('finds nothing in equal texts', () => {
    expect(hasChanges(diffWords('Текст', 'Текст'))).toBe(false);
  });

  it('keeps the word before a new paragraph unchanged', () => {
    const parts = diffWords('сроки продления.\n\nТелефон', 'сроки продления.\nНовый пункт.\n\nТелефон');
    expect(parts).toEqual([
      { kind: 'same', text: 'сроки продления.\n' },
      { kind: 'added', text: 'Новый пункт.\n\n' },
      { kind: 'same', text: 'Телефон' },
    ]);
  });
});
