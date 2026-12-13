import { describe, expect, it } from 'vitest';
import { applyMasks, splitByRanges } from './highlight';

const text = 'Тел. +7 912 345-67-89, почта a@b.ru';
const ranges = [
  { start: 5, end: 21, masked: '+* *** ***-**-89' },
  { start: 29, end: 35, masked: 'a***@b.ru' },
];

describe('highlight', () => {
  it('splits text around the ranges', () => {
    expect(splitByRanges(text, ranges).map((p) => [p.text, !!p.mark])).toEqual([
      ['Тел. ', false],
      ['+7 912 345-67-89', true],
      [', почта ', false],
      ['a@b.ru', true],
    ]);
  });

  it('applies masks without shifting later ranges', () => {
    expect(applyMasks(text, ranges)).toBe('Тел. +* *** ***-**-89, почта a***@b.ru');
  });
});
