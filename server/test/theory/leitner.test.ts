import { expect, test } from 'vitest';
import { INTERVAL_DAYS, isDue, nextState, selectQuiz, type LeitnerState } from '../../src/theory/leitner.ts';

const NOW = '2026-12-17T09:00:00Z';
const OLD = '2026-12-01T09:00:00Z';

test('intervalli delle 5 scatole', () => {
  expect([...INTERVAL_DAYS]).toEqual([0, 1, 3, 7, 14]);
});

test('nextState', () => {
  expect(nextState(null, true, NOW)).toEqual({ box: 2, lastReview: NOW });
  expect(nextState(null, false, NOW)).toEqual({ box: 1, lastReview: NOW });
  expect(nextState({ box: 2, lastReview: OLD }, true, NOW).box).toBe(3);
  expect(nextState({ box: 5, lastReview: OLD }, true, NOW).box).toBe(5);
  expect(nextState({ box: 4, lastReview: OLD }, false, NOW).box).toBe(1);
});

test('isDue: box 3 dovuta dopo 3 giorni', () => {
  expect(isDue({ box: 3, lastReview: '2026-12-14T09:00:00Z' }, '2026-12-17T09:00:00.000Z')).toBe(true);
  expect(isDue({ box: 3, lastReview: '2026-12-15T09:00:00Z' }, '2026-12-17T09:00:00Z')).toBe(false);
  expect(isDue({ box: 1, lastReview: NOW }, NOW)).toBe(true);
});

const states = (o: Record<string, [LeitnerState['box'], string]>) =>
  new Map(Object.entries(o).map(([id, [box, lastReview]]) => [id, { box, lastReview }]));

test('selectQuiz: prima gli errori, poi le nuove, poi le dovute', () => {
  const st = states({
    a: [1, '2026-12-16T00:00:00Z'], b: [1, '2026-12-15T00:00:00Z'],
    c: [2, '2026-12-10T00:00:00Z'], d: [5, '2026-12-16T00:00:00Z'],
  });
  expect(selectQuiz(['a', 'b', 'c', 'd', 'e'], st, '2026-12-17T00:00:00Z', 4)).toEqual(['b', 'a', 'e', 'c']);
});

test('selectQuiz: dovute per scatola, non dovute per scadenza più vicina, nuove in ordine di file', () => {
  const st = states({
    lontana: [5, '2026-12-16T00:00:00Z'], // scade il 30
    vicina: [3, '2026-12-16T00:00:00Z'], // scade il 19
    q4: [4, '2026-12-01T00:00:00Z'], q2: [2, '2026-12-01T00:00:00Z'],
  });
  expect(selectQuiz(['lontana', 'n2', 'vicina', 'q4', 'n1', 'q2'], st, '2026-12-17T00:00:00Z', 10))
    .toEqual(['n2', 'n1', 'q2', 'q4', 'vicina', 'lontana']);
});

test('nextState: una risposta giusta su una domanda non dovuta non promuove', () => {
  const prev = { box: 3, lastReview: '2026-12-16T09:00:00Z' } as const;
  expect(nextState(prev, true, NOW)).toEqual(prev);
  expect(nextState(prev, false, NOW)).toEqual({ box: 1, lastReview: NOW });
});

test('nuova domanda indovinata 5 volte nello stesso minuto: resta in scatola 2', () => {
  let s: LeitnerState | null = null;
  for (let i = 0; i < 5; i++) s = nextState(s, true, `2026-12-17T09:00:${10 + i}Z`);
  expect(s).toEqual({ box: 2, lastReview: '2026-12-17T09:00:10Z' });
});
