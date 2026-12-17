import { expect, test } from 'vitest';
import { mulberry32, pick, randInt, shuffle } from '../src/index.ts';

test('mulberry32 deterministico, randInt nei limiti', () => {
  const a = mulberry32(1), b = mulberry32(1);
  expect([a(), a()]).toEqual([b(), b()]);
  const r = mulberry32(9);
  const seen = new Set<number>();
  for (let i = 0; i < 1000; i++) {
    const x = randInt(r, 2, 5);
    expect(x >= 2 && x <= 5 && Number.isInteger(x)).toBe(true);
    seen.add(x);
  }
  expect([...seen].sort()).toEqual([2, 3, 4, 5]);
});

test('mulberry32 in [0,1), seed diversi danno sequenze diverse', () => {
  const r = mulberry32(42);
  for (let i = 0; i < 1000; i++) { const x = r(); expect(x >= 0 && x < 1).toBe(true); }
  expect(mulberry32(1)()).not.toBe(mulberry32(2)());
});

test('pick e shuffle', () => {
  const xs = ['a', 'b', 'c', 'd'] as const;
  const r = mulberry32(3);
  for (let i = 0; i < 100; i++) expect(xs).toContain(pick(r, xs));
  const s = shuffle(mulberry32(5), xs);
  expect([...s].sort()).toEqual([...xs]);
  expect(xs).toEqual(['a', 'b', 'c', 'd']); // l'input non viene modificato
  expect(shuffle(mulberry32(5), xs)).toEqual(s);
});
