import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../src/app.ts';
import { loadConfig } from '../../src/config.ts';
import { openStore, type ProgressStore } from '../../src/store/db.ts';
import { loadTheoryBank } from '../../src/theory/bank.ts';

const bank = loadTheoryBank(path.join(import.meta.dirname, '../fixtures/theory'));
let app: FastifyInstance;
let store: ProgressStore;
beforeEach(() => {
  store = openStore(':memory:');
  app = buildApp({ config: loadConfig({ SO_DATA_DIR: os.tmpdir() }), store, bank });
});
afterEach(async () => {
  await app.close();
  store.close();
});

const get = (url: string) => app.inject({ method: 'GET', url });
const post = (url: string, payload: object) => app.inject({ method: 'POST', url, payload });
const answer = async (questionId: string, selected: number[]) => (await post('/api/theory/answer', { questionId, selected })).json();
const flag = (questionId: string, reason: string) => post('/api/theory/flag', { questionId, reason });
const quiz = async (query: string) => (await get(`/api/theory/quiz?${query}`)).json();

test('POST /api/theory/answer: insieme esatto, aggiorna box e tentativi', async () => {
  const r = await answer('c07-q001', [1]);
  expect(r).toEqual({
    questionId: 'c07-q001', correct: true, correctIndices: [1], spiegazione: 'Spiegazione di prova abbastanza lunga.',
    sezione: '7.5.3', box: 2,
    link: 'obsidian://open?vault=AppuntiObsidian&file=Sistemi%20Operativi%2FTeoria%2F07%20-%20Gestione%20della%20Memoria%20Virtuale',
  });
  expect(await answer('c07-q001', [1, 2])).toMatchObject({ correct: false, box: 1 });
  expect(store.listAttempts({ kind: 'theory' })).toMatchObject([
    { exerciseId: 'c07-q001', chapter: 7, outcome: 'pass', simulationId: null },
    { exerciseId: 'c07-q001', chapter: 7, outcome: 'fail' },
  ]);
  expect(store.getBox('c07-q001')?.box).toBe(1);
});

test('risposte multiple: conta l’insieme, non l’ordine', async () => {
  expect((await answer('c07-q002', [2, 0])).correct).toBe(true);
  expect((await answer('c07-q002', [0])).correct).toBe(false);
});

test('risposta non valida: 400 o 404 senza tentativi', async () => {
  const bad: [object, number][] = [
    [{ questionId: 'c07-q001' }, 400], [{ questionId: 'c07-q001', selected: [] }, 400],
    [{ questionId: 'c07-q001', selected: [4] }, 400], [{ questionId: 'c07-q003', selected: [2] }, 400],
    [{ questionId: 'c07-q001', selected: ['1'] }, 400], [{ questionId: 'nope', selected: [0] }, 404],
  ];
  for (const [body, status] of bad) expect((await post('/api/theory/answer', body)).statusCode).toBe(status);
  expect(store.listAttempts()).toHaveLength(0);
});

test('la vista quiz non contiene correct né spiegazione', async () => {
  const qs = await quiz('chapter=7');
  expect(qs[0]).toEqual({
    id: 'c07-q001', chapter: 7, type: 'mcq', sezione: '7.5.3', stem: 'Domanda c07-q001?',
    options: ['A', 'B', 'C', 'D'], multiple: false, extra: false,
  });
  expect(qs[1].multiple).toBe(true);
  for (const q of qs) {
    expect(q).not.toHaveProperty('correct');
    expect(q).not.toHaveProperty('spiegazione');
  }
});

test('quiz: ordine Leitner e size', async () => {
  await answer('c07-q001', [1]); // giusta: non più dovuta
  await answer('c07-q003', [1]); // sbagliata: torna per prima
  expect((await quiz('chapter=7')).map((q: { id: string }) => q.id)).toEqual(['c07-q003', 'c07-q002', 'c07-q001']);
  expect(await quiz('chapter=7&size=1')).toHaveLength(1);
});

test('quiz: parametri non validi', async () => {
  for (const q of ['', 'chapter=0', 'chapter=x', 'chapter=7&size=0', 'chapter=7&set=extra'])
    expect((await get(`/api/theory/quiz?${q}`)).statusCode, q).toBe(400);
  expect((await get('/api/theory/quiz?set=nope')).statusCode).toBe(404);
});

test('domande di coda: escluse dal capitolo, servite tutte per monitor', async () => {
  expect((await quiz('chapter=10')).map((q: { id: string }) => q.id)).toEqual(['c10-q001']);
  await answer('c10-q002', [1]);
  expect((await quiz('monitor=m01-aeroporto&size=1')).map((q: { monitor: string }) => q.monitor))
    .toEqual(['m01-aeroporto', 'm01-aeroporto']);
  expect(await quiz('monitor=nessuno')).toEqual([]);
});

test('insieme extra: separato, attribuito al suo capitolo, marcato extra', async () => {
  expect((await quiz('set=extra'))[0]).toMatchObject({ extra: true, chapter: 8, sezione: 'extra', topic: 'inode' });
  await answer('x08-q001', [1]);
  expect(store.listAttempts()[0]?.chapter).toBe(8);
});

test('chapters: conteggi e percentuale di risposte corrette', async () => {
  let body = (await get('/api/theory/chapters')).json();
  expect(body.chapters[0]).toEqual({ chapter: 7, title: 'Gestione della Memoria Virtuale', count: 3, correctPct: null });
  expect(body.extraSets).toEqual([{ key: 'extra', chapter: 8, title: 'Extra (non nel PDF): link e i-node', count: 1, correctPct: null }]);
  await answer('c07-q001', [1]);
  await answer('c07-q001', [0]);
  await answer('c07-q002', [0, 2]);
  await answer('c10-q002', [1]); // domanda di coda: non entra nella percentuale del capitolo 10
  body = (await get('/api/theory/chapters')).json();
  expect(body.chapters.map((c: { correctPct: number | null }) => c.correctPct)).toEqual([67, null]);
});

test('chapters: con un errore la percentuale non arriva a 100, con una giusta non scende a 0 (come la dashboard)', async () => {
  const add = (exerciseId: string, outcome: 'pass' | 'fail', times: number) => {
    for (let i = 0; i < times; i++) store.addAttempt({ kind: 'theory', exerciseId, chapter: 1, outcome, durationMs: 0, at: new Date().toISOString(), simulationId: null });
  };
  add('c07-q001', 'pass', 299); add('c07-q001', 'fail', 1);
  add('c10-q001', 'fail', 299); add('c10-q001', 'pass', 1);
  const { chapters } = (await get('/api/theory/chapters')).json();
  expect(chapters.map((c: { chapter: number; correctPct: number }) => [c.chapter, c.correctPct])).toEqual([[7, 99], [10, 1]]);
});

test('flag salvato', async () => {
  const r = await flag('c07-q001', '  opzione B ambigua ');
  expect(r.statusCode).toBe(201);
  expect(store.listFlags()).toMatchObject([{ questionId: 'c07-q001', reason: 'opzione B ambigua' }]);
  expect(Number.isNaN(Date.parse(store.listFlags()[0]!.at))).toBe(false);
});

test('flag non valido', async () => {
  expect((await flag('c07-q001', '   ')).statusCode).toBe(400);
  expect((await flag('c07-q001', 'x'.repeat(501))).statusCode).toBe(400);
  expect((await flag('nope', 'motivo')).statusCode).toBe(404);
  expect(store.listFlags()).toHaveLength(0);
});

test('ripetere la risposta giusta non fa salire di scatola, ma i tentativi restano', async () => {
  for (let i = 0; i < 5; i++) expect((await answer('c07-q001', [1])).box).toBe(2);
  expect(store.getBox('c07-q001')?.box).toBe(2);
  expect(store.listAttempts({ kind: 'theory' })).toHaveLength(5);
});

test('scatola e tentativo si salvano insieme o per niente', async () => {
  store.addAttempt = () => { throw new Error('disco pieno'); };
  const r = await post('/api/theory/answer', { questionId: 'c07-q001', selected: [1] });
  expect(r.statusCode).toBe(500);
  expect(store.getBox('c07-q001')).toBeNull();
});
