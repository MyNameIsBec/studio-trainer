import { expect, test } from 'vitest';
import { dueQuestions, INTERVAL_DAYS, isDue, nextState, selectQuiz, unseenQuestions, type LeitnerState } from '../../src/theory/leitner.ts';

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

test('le scadenze sono a giorni di calendario a Roma, non a 24 ore', () => {
  const lastNight = { box: 2, lastReview: '2026-12-23T20:00:00Z' } as const; // le 21 a Roma
  expect(isDue(lastNight, '2026-12-23T22:00:00Z')).toBe(false); // ancora il 23
  expect(isDue(lastNight, '2026-12-23T23:30:00Z')).toBe(true); // a Roma è il 24
  expect(isDue(lastNight, '2026-12-24T08:00:00Z')).toBe(true);
  expect(nextState(lastNight, true, '2026-12-24T08:00:00Z').box).toBe(3);
});

test('due risposte giuste nello stesso giorno promuovono una volta sola', () => {
  const first = nextState({ box: 2, lastReview: '2026-12-20T10:00:00Z' }, true, '2026-12-24T08:00:00Z');
  expect(nextState(first, true, '2026-12-24T20:00:00Z')).toEqual(first);
});

test('ripasso di oggi: senza le domande già risposte oggi, prima quelle di argomenti d’esame', () => {
  const st = states({
    oggi: [1, '2026-12-17T07:00:00Z'], vecchia: [3, '2026-12-01T00:00:00Z'], errore: [1, '2026-12-16T00:00:00Z'],
    tema: [4, '2026-12-01T00:00:00Z'], lontana: [5, '2026-12-16T00:00:00Z'],
  });
  const ids = ['oggi', 'vecchia', 'errore', 'tema', 'lontana', 'mai'];
  expect(dueQuestions(ids, st, '2026-12-17T09:00:00Z', (id) => id === 'tema')).toEqual(['tema', 'errore', 'vecchia']);
});

test('domande mai viste: prima quelle di argomenti d’esame, poi nell’ordine del file', () => {
  const st = states({ b: [2, '2026-12-16T00:00:00Z'] });
  expect(unseenQuestions(['a', 'b', 'c', 'd'], st, (id) => id === 'c')).toEqual(['c', 'a', 'd']);
});
