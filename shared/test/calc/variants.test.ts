import { expect, test } from 'vitest';
import { variantIndex } from '../../src/index.ts';

test('il seme 0 è la prima variante, gli altri si dividono le rimanenti in parti uguali', () => {
  const counts = Array.from({ length: 60 }, () => 0);
  for (let seed = 0; seed <= 999_999; seed++) counts[variantIndex(seed, 60)]!++;
  expect(counts[0]).toBe(1);
  expect(Math.max(...counts.slice(1)) - Math.min(...counts.slice(1))).toBeLessThanOrEqual(1);
});

test('una variante sola', () => {
  expect([0, 1, 7].map((s) => variantIndex(s, 1))).toEqual([0, 0, 0]);
});
