import { expect, test } from 'vitest';
import { hasCode, minutesUsed, parseRExerciseId } from '@so/shared';

test('appello e posto dall’id', () => {
  expect(parseRExerciseId('2026-07-06-e1')).toEqual({ appello: '2026-07-06', slot: 'E1' });
  expect(parseRExerciseId('2026-07-06-e5')).toBeNull();
  expect(parseRExerciseId('t-media')).toBeNull();
});

test('c’è del codice solo se qualcosa di eseguibile cambia rispetto allo scheletro', () => {
  const starter = '# Esercizio 1\ndata(quakes)\n\n# 1. medie\n';
  expect(hasCode(starter, starter)).toBe(false);
  expect(hasCode('', starter)).toBe(false);
  expect(hasCode('  \n# solo un commento', starter)).toBe(false);
  expect(hasCode(`${starter}\n# non so farlo\n\n`, starter)).toBe(false);
  expect(hasCode(`${starter}medie <- 1`, starter)).toBe(true);
  expect(hasCode(`${starter}hist(x, col = "#fff")`, starter)).toBe(true);
});

test('minuti usati', () => {
  expect(minutesUsed('2026-12-25T10:00:00.000Z', '2026-12-25T12:34:40.000Z')).toBe(155);
  expect(minutesUsed('2026-12-25T10:00:00.000Z', '2026-12-25T09:59:00.000Z')).toBe(0);
});
