import { expect, test } from 'vitest';
import { oralVerdict, type OralPoint } from '../src/oral.ts';

const points: OralPoint[] = [{ text: 'a' }, { text: 'B', key: true }, { text: 'c' }, { text: 'D', key: true }, { text: 'e' }];

test('servono tutti gli indispensabili e almeno metà degli altri', () => {
  expect(oralVerdict(points, [1, 3, 0, 2])).toMatchObject({ passed: true, keys: { said: 2, total: 2 }, others: { said: 2, total: 3 } });
  expect(oralVerdict(points, [1, 3, 0]).passed).toBe(false); // 1 su 3 è meno di metà
  expect(oralVerdict(points, [0, 1, 2, 4]).passed).toBe(false); // manca un indispensabile
  expect(oralVerdict(points, []).passed).toBe(false);
  expect(oralVerdict(points.slice(0, 2), [1]).passed).toBe(false);
  expect(oralVerdict(points.slice(0, 3), [1, 2]).passed).toBe(true); // metà esatta basta
});

test('i punti mancati: prima gli indispensabili', () => {
  expect(oralVerdict(points, [1]).missed.map((p) => p.text)).toEqual(['D', 'a', 'c', 'e']);
});
