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
  test('vigilia e giorno dell’esame, con l’altro lontano o senza data: solo un ripasso leggero', () => {
    for (const other of [null, 6, 15]) for (const near of [0, 1]) {
      expect(split(120, near, other)).toMatchObject({ minutes: [30, 0], only: true, rule: expect.stringContaining('solo un ripasso leggero') });
      expect(split(120, other, near).minutes).toEqual([0, 30]);
    }
  });
  test('l’altro esame è entro 5 giorni: prima il ripasso leggero, il resto va lì', () => {
    for (const other of [2, 5]) {
      expect(split(120, 1, other)).toMatchObject({ minutes: [30, 90], only: false, rule: expect.stringMatching(/Statistica è domani: prima un ripasso leggero, poi il resto del tempo a Fisica II/) });
      expect(split(120, other, 0)).toMatchObject({ minutes: [90, 30], rule: expect.stringContaining('poi, dopo l’esame, il resto del tempo a Statistica') });
    }
    expect(split(15, 1, 3)).toMatchObject({ minutes: [15, 0], only: true });
  });
  test('esami oggi e domani: prima quello di oggi, il resto del tempo a quello di domani', () => {
    expect(split(120, 0, 1)).toMatchObject({ minutes: [30, 90], only: true, rule: 'L’esame di Statistica è oggi, quello di Fisica II domani: prima un ripasso leggero di Statistica, poi, dopo l’esame, il ripasso di Fisica II.' });
    expect(split(120, 1, 0)).toMatchObject({ minutes: [90, 30], rule: expect.stringMatching(/^L’esame di Fisica II è oggi, quello di Statistica domani/) });
    expect(split(15, 0, 1).minutes).toEqual([7, 8]);
  });
  test('esami lo stesso giorno, oggi o domani: ripasso leggero per tutti e due', () => {
    for (const d of [0, 1]) {
      expect(split(120, d, d)).toMatchObject({ minutes: [30, 30], only: true, rule: expect.stringContaining(`${d === 0 ? 'oggi' : 'domani'}: solo un ripasso leggero, al massimo 30 minuti ciascuno`) });
      expect(split(15, d, d).minutes).toEqual([7, 7]);
    }
  });
  test('esame passato: la materia esce e tutto va all’altra', () => {
    expect(split(120, -1, 10)).toMatchObject({ minutes: [120, 0].reverse(), rule: null });
    expect(split(120, null, -5).minutes).toEqual([120, 0]);
    expect(split(120, -1, -2).minutes).toEqual([0, 0]);
  });
});
