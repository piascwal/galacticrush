import { describe, expect, it } from 'vitest';
import { fmt, formatDurationTenths, formatDurationWords } from './format';

const plain = (s: string) => s.replace('\u202f', ' ');

describe('fmt', () => {
  it('garde les petits nombres lisibles', () => {
    expect(fmt(0)).toBe('0');
    expect(fmt(0.5)).toBe('0,5');
    expect(fmt(12.34)).toBe('12,3');
    expect(fmt(999.9)).toBe('999');
  });

  it('abrège sans jamais arrondir au-dessus (un prix affiché atteint est payable)', () => {
    expect(plain(fmt(1000))).toBe('1,00 k');
    expect(plain(fmt(12_499))).toBe('12,4 k');
    expect(plain(fmt(999_999))).toBe('999 k');
    expect(plain(fmt(1_250_000))).toBe('1,25 M');
    expect(plain(fmt(42e9))).toBe('42,0 Md');
  });
});

describe('durées', () => {
  it('formate le chrono et les absences', () => {
    expect(formatDurationTenths(61_250)).toBe('01:01.2');
    expect(formatDurationTenths(3_600_000)).toBe('1:00:00.0');
    expect(formatDurationWords(125 * 60)).toBe('2 h 05');
    expect(formatDurationWords(20)).toBe('1 min');
  });
});
