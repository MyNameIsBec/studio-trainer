import { describe, expect, test } from 'vitest';
import { splitMinutes } from '../../src/today/split.ts';

const split = (total: number, a: number | null, b: number | null) => splitMinutes(total, [{ label: 'Statistica', daysLeft: a }, { label: 'Fisica II', daysLeft: b }]);

describe('minuti divisi fra le materie', () => {
  test('senza una delle date: parti uguali, e lo dice', () => {
    expect(split(120, null, null).minutes).toEqual([60, 60]);
    expect(split(120, 3, null).minutes).toEqual([60, 60]);
    expect(split(15, null, null).minutes.reduce((a, b) => a + b)).toBe(15);
    expect(split(120, 3, null).rule).toContain('parti uguali');
  });
  test('con le date: più minuti al più vicino, in proporzione, mai sotto un quarto', () => {
    expect(split(120, 10, 20).minutes).toEqual([80, 40]);
    expect(split(120, 20, 10).minutes).toEqual([40, 80]);
    expect(split(120, 2, 30).minutes).toEqual([90, 30]);
    expect(split(120, 9, 9).minutes).toEqual([60, 60]);
  });
  test('la quota non salta: un giorno in più sposta pochi minuti', () => {
    for (let a = 2; a < 40; a++) for (let b = 2; b < 40; b++) {
      const [now, next] = [split(120, a, b).minutes[0]!, split(120, a + 1, b).minutes[0]!];
      expect(next).toBeLessThanOrEqual(now);
      if (a > 4 && b > 4) expect(now - next).toBeLessThanOrEqual(7);
      expect(now).toBeGreaterThanOrEqual(30);
      expect(now).toBeLessThanOrEqual(90);
    }
  });
  test('vigilia e giorno dell’esame: tutto a quella materia, anche se dell’altra manca la data', () => {
    for (const other of [null, 2, 15]) for (const near of [0, 1]) {
      expect(split(120, near, other).minutes).toEqual([120, 0]);
      expect(split(120, other, near).minutes).toEqual([0, 120]);
    }
    expect(split(120, 1, 15).only).toBe(true);
  });
  test('esami oggi e domani, o lo stesso giorno: metà ciascuno', () => {
    for (const [a, b] of [[0, 1], [1, 0], [0, 0], [1, 1]]) expect(split(120, a!, b!)).toMatchObject({ minutes: [60, 60], only: true });
  });
  test('esame passato: la materia esce e tutto va all’altra', () => {
    expect(split(120, -1, 10)).toMatchObject({ minutes: [120, 0].reverse(), rule: null });
    expect(split(120, null, -5).minutes).toEqual([120, 0]);
    expect(split(120, -1, -2).minutes).toEqual([0, 0]);
  });
});
