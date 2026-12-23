import path from 'node:path';
import { expect, test } from 'vitest';
import { loadTheoryBank, TheoryFileSchema } from '../../src/theory/bank.ts';

const FIXTURES = path.join(import.meta.dirname, '../fixtures');
const bank = loadTheoryBank(path.join(FIXTURES, 'theory'));

test('domande di coda: escluse dal capitolo e dagli argomenti, raccolte per monitor', () => {
  expect(bank.byChapter(10).map((q) => q.id)).toEqual(['c10-q001']);
  expect(bank.byTopic('posticipazione')).toEqual([]);
  expect(bank.byMonitor('m01-aeroporto').map((q) => [q.id, q.chapter])).toEqual([['c10-q002', 10], ['c10-q003', 10]]);
  expect(bank.chapters()).toEqual([
    { chapter: 7, title: 'Gestione della Memoria Virtuale', count: 3 },
    { chapter: 10, title: 'Deadlock e Posticipazione Indefinita', count: 1 },
  ]);
});

test('insieme extra: separato, attribuito al suo capitolo, marcato extra', () => {
  expect(bank.extraSets()).toEqual([{ key: 'extra', chapter: 8, title: expect.any(String), count: 1 }]);
  expect(bank.byExtra('extra')[0]?.extra).toBe(true);
  expect(bank.byChapter(8)).toEqual([]);
  expect(bank.byTopic('inode')).toMatchObject([{ id: 'x08-q001', chapter: 8, extra: true }]);
});

test('get restituisce capitolo e nota', () => {
  expect(bank.get('c07-q001')).toMatchObject({ chapter: 7, extra: false, note: 'Sistemi Operativi/Teoria/07 - Gestione della Memoria Virtuale.md' });
  expect(bank.get('c99-q999')).toBeNull();
});

test('schema: topic di un altro capitolo → errore con percorso del file', () => {
  expect(() => loadTheoryBank(path.join(FIXTURES, 'theory-bad'))).toThrow(/cap07\.json[\s\S]*deadlock/);
});

const good = {
  id: 'c07-q001', type: 'mcq', sezione: '7.5.3', origine: 'sezione', stem: 'S?', options: ['a', 'b', 'c', 'd'],
  correct: [1], spiegazione: 'x'.repeat(20),
};
const parse = (q: object, file: object = {}) =>
  TheoryFileSchema.safeParse({ chapter: 7, title: 'T', note: 'n.md', ...file, questions: [{ ...good, ...q }] }).success;

test('schema: vincoli delle domande', () => {
  expect(parse({})).toBe(true);
  expect(parse({ type: 'tf', options: ['Vero', 'Falso'], correct: [0] })).toBe(true);
  expect(parse({ sezione: 'approfondimenti' })).toBe(true);
  expect(parse({ sezione: '7' })).toBe(true);
  expect(parse({ sezione: 'lab.8' })).toBe(false); // il laboratorio è del capitolo 3
  expect(parse({ id: 'c03-q001', sezione: 'lab.8' }, { chapter: 3 })).toBe(true);
  const bad: object[] = [
    { id: 'c7-q1' }, { id: 'c08-q001' }, { id: 'x07-q001' }, { type: 'altro' }, { options: ['a', 'b', 'c'] },
    { options: ['a', 'a', 'c', 'd'] }, { correct: [] }, { correct: [4] }, { correct: [1, 1] }, { correct: [0, 1, 2, 3] },
    { type: 'tf', options: ['Sì', 'No'], correct: [0] }, { type: 'tf', options: ['Vero|Falso'], correct: [0] }, { type: 'tf', options: ['Vero', 'Falso'], correct: [0, 1] },
    { origine: 'boh' }, { sezione: '7.' }, { sezione: 'sette' }, { sezione: 'extra' }, { spiegazione: 'corta' }, { topic: 'inesistente' },
    { monitor: 'm01' },
  ];
  for (const q of bad) expect(parse(q), JSON.stringify(q)).toBe(false);
  expect(parse({ id: 'c10-q001', sezione: '10.1', monitor: 'm01' }, { chapter: 10 })).toBe(true);
  expect(parse({ id: 'c10-q001', sezione: '10.1', monitor: 'm01', type: 'tf', options: ['Vero', 'Falso'], correct: [0] }, { chapter: 10 })).toBe(false);
});

test('schema: insieme extra', () => {
  const x = { id: 'x08-q001', sezione: 'extra', topic: 'inode' };
  const file = { chapter: 8, extra: true };
  expect(parse(x, file)).toBe(true);
  expect(parse({ ...x, topic: undefined }, file)).toBe(false);
  expect(parse({ ...x, sezione: '8.1' }, file)).toBe(false);
  expect(parse({ ...x, id: 'c08-q001' }, file)).toBe(false);
  expect(parse({ ...x, topic: 'linking' }, { chapter: 2, extra: true })).toBe(false);
  // gli argomenti extra stanno solo negli insiemi extra
  expect(parse({ id: 'c08-q001', sezione: '8.1', topic: 'inode' }, { chapter: 8 })).toBe(false);
});
