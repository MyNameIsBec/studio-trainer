import { expect, test } from 'vitest';
import { mulberry32, type ChapterPath } from '@so/shared';
import { oralRecordId, type OralItem } from '../../src/oral/bank.ts';
import { pickExam, pickNext, studied } from '../../src/oral/select.ts';
import type { LeitnerState } from '../../src/theory/leitner.ts';

const NOW = '2026-12-20T10:00:00.000Z';
const TODAY = '2026-12-20T08:00:00.000Z';
const item = (chapter: number, name: string): OralItem => ({
  id: `o0${chapter}-${name}`, chapter, question: '?', study: [`${chapter}.1`], minutes: 2,
  points: [{ text: 'a', key: true }, { text: 'b' }], answer: ['x'], followUps: [{ question: '?', answer: '.' }], mistake: 'm',
});
const items = [1, 2, 3, 4, 5].flatMap((c) => ['a', 'b', 'c'].map((n) => item(c, n)));
const boxes = (o: Record<string, [LeitnerState['box'], string]>) =>
  new Map(Object.entries(o).map(([id, [box, lastReview]]) => [oralRecordId(id), { box, lastReview }]));
/** Che cosa esce con molti semi diversi. */
const many = <T>(f: (seed: number) => T): T[] => Array.from({ length: 200 }, (_, seed) => f(seed));
const next = (b: ReturnType<typeof boxes>, o: { chapter?: number; not?: string } = {}) =>
  new Set(many((s) => pickNext(items, b, NOW, mulberry32(s), o)?.id));

test('prima quelle andate male nei giorni scorsi', () => {
  expect(next(boxes({ 'o02-b': [1, '2026-12-18T10:00:00.000Z'] }))).toEqual(new Set(['o02-b']));
});

test('a caso fra le mai provate, dentro il capitolo chiesto', () => {
  expect(next(boxes({}), { chapter: 3 })).toEqual(new Set(['o03-a', 'o03-b', 'o03-c']));
  expect(next(boxes({})).size).toBeGreaterThan(10);
  expect(pickNext(items, new Map(), NOW, mulberry32(1), { chapter: 8 })).toBeNull();
});

test('una domanda andata male oggi non torna subito: né quella appena fatta né le altre di oggi', () => {
  const b = boxes({ 'o03-a': [1, TODAY], 'o03-b': [1, TODAY] });
  expect(next(b, { chapter: 3, not: 'o03-a' })).toEqual(new Set(['o03-c']));
  // Se le ha fatte tutte oggi, si può continuare: solo non la stessa due volte di fila.
  const all = boxes({ 'o03-a': [1, TODAY], 'o03-b': [1, TODAY], 'o03-c': [2, TODAY] });
  expect(next(all, { chapter: 3, not: 'o03-b' })).toEqual(new Set(['o03-a']));
});

const exercises = [1, 2, 3, 4, 5].flatMap((c) => ['x', 'y'].map((n) => ({ id: `${n}${c}`, title: `Esercizio ${n}${c}`, chapter: c, study: [] })));
const even = new Map([1, 2, 3, 4, 5].map((c) => [c, 0.5]));
const exam = (seed: number, o: Partial<Parameters<typeof pickExam>[0]> = {}) =>
  pickExam({ items, boxes: new Map(), exercises, lastTry: new Map(), weights: even, now: NOW, rng: mulberry32(seed), ...o });

test('prova: tre domande di capitoli diversi e un esercizio di un quarto capitolo', () => {
  for (const e of many((s) => exam(s))) {
    expect(e.questions).toHaveLength(3);
    expect(new Set([...e.questions.map((q) => q.chapter), e.exercise!.chapter]).size).toBe(4);
    expect(Number.isInteger(e.exercise!.seed) && e.exercise!.seed >= 0 && e.exercise!.seed < 2 ** 32).toBe(true);
    expect(e.questions[0]).not.toHaveProperty('points');
    expect(e.questions[0]).not.toHaveProperty('answer');
  }
  expect(new Set(many((s) => JSON.stringify(exam(s)))).size).toBeGreaterThan(100);
});

test('i capitoli deboli escono più spesso, gli altri non spariscono', () => {
  const weights = new Map([[1, 0], [2, 1.2], [3, 0.1], [4, 0.1], [5, 0.1]]);
  const all = many((s) => exam(s, { weights }).questions.map((q) => q.chapter)).flat();
  const times = (c: number) => all.filter((x) => x === c).length;
  expect(times(2)).toBeGreaterThan(150);
  expect(times(1)).toBeGreaterThan(0);
  expect(times(2)).toBeGreaterThan(1.5 * times(1)); // gli altri quattro si dividono i due posti rimasti
});

test('nel capitolo: le domande non fatte da tempo e gli esercizi non fatti da tempo', () => {
  const b = boxes({ 'o02-a': [3, '2026-12-19T10:00:00.000Z'], 'o02-b': [2, '2026-11-01T10:00:00.000Z'], 'o02-c': [4, '2026-12-18T10:00:00.000Z'] });
  const lastTry = new Map([['x2', '2026-12-01T10:00:00.000Z'], ['y2', '2026-11-01T10:00:00.000Z']]);
  for (const e of many((s) => exam(s, { boxes: b, lastTry }))) {
    const q = e.questions.find((x) => x.chapter === 2);
    if (q) expect(q.id).toBe('o02-b');
    if (e.exercise!.chapter === 2) expect(e.exercise!.id).toBe('y2');
  }
});

test('con pochi capitoli la prova si accorcia; senza esercizi resta orale', () => {
  const few = exam(1, { items: items.filter((i) => i.chapter < 3), exercises: exercises.filter((e) => e.chapter === 1) });
  expect(few.questions.map((q) => q.chapter).sort()).toEqual([1, 2]);
  expect(few.exercise).toMatchObject({ chapter: 1 });
  expect(exam(1, { exercises: [] }).exercise).toBeNull();
});

test('prova d’orale: solo domande di tappe fatte, se i capitoli bastano', () => {
  const chapter = (n: number, status: 'fatta' | 'da-fare'): ChapterPath => ({
    chapter: n, title: `${n}`, steps: [{ sezione: `${n}.1`, sezioni: [`${n}.1`], title: 't', minutes: 5, status, optional: false, questions: 0, practice: 0 }],
  });
  const chapters = (paths: ChapterPath[], least: number) => [...new Set(studied(items, paths, least).map((q) => q.chapter))];
  const paths = [chapter(1, 'fatta'), chapter(2, 'fatta'), chapter(3, 'fatta'), chapter(4, 'da-fare')];
  // Il capitolo 5 non ha tappe leggibili: non si sa se è stato studiato.
  expect(chapters(paths, 3)).toEqual([1, 2, 3]);
  expect(chapters(paths, 4)).toEqual([1, 2, 3, 4, 5]);
});
