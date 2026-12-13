import { describe, expect, it } from 'vitest';
import { innValid, luhnValid, mask, scan, snilsValid } from './pii';

// The same examples as redactor/tests/test_detectors.py: both implementations must agree.
const CONTRACT =
  'Исполнитель: Волкова Екатерина Сергеевна, ИНН 503016613107, паспорт серии 4612 № 778899, ' +
  'тел. +7 (926) 111-22-33, ekaterina.volkova@example.com. Оплата на карту 4111 1111 1111 1111. ' +
  'СНИЛС 112-233-445 95.';

describe('demo personal data scanner', () => {
  it('finds every kind in a contract, in text order', () => {
    expect(scan(CONTRACT).map((f) => f.kind)).toEqual(['inn', 'passport', 'phone', 'email', 'card', 'snils']);
  });

  it('points into the original text', () => {
    expect(scan(CONTRACT).map((f) => CONTRACT.slice(f.start, f.end))).toEqual([
      '503016613107',
      '4612 № 778899',
      '+7 (926) 111-22-33',
      'ekaterina.volkova@example.com',
      '4111 1111 1111 1111',
      '112-233-445 95',
    ]);
  });

  it('ignores company requisites and wrong check digits', () => {
    expect(scan('ООО «Тонер-Сервис», ИНН 7760181590, р/с 40702810900000000001')).toEqual([]);
    expect(scan('ИНН 503016613108, СНИЛС 112-233-445 96, карта 4111 1111 1111 1112')).toEqual([]);
  });

  it('checks control digits', () => {
    expect(innValid('7760181590')).toBe(true);
    expect(snilsValid('112-233-445 95')).toBe(true);
    expect(luhnValid('4111 1111 1111 1111')).toBe(true);
  });

  it('masks like the redactor', () => {
    expect(mask('phone', '+7 912 345-67-89')).toBe('+* *** ***-**-89');
    expect(mask('email', 'a.smirnov@mebel.example')).toBe('a***@mebel.example');
  });

  it('reads PDF-style spaces and hyphens', () => {
    expect(scan('Телефон 8\u00a0(903)\u00a0555\u00ad12\u00ad34').map((f) => f.kind)).toEqual(['phone']);
  });
});
