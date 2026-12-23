import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { CHAPTERS, type CodeExerciseView, type ExerciseSummary, type PracticeItem } from '@so/shared';
import { buildApp } from '../../src/app.ts';
import { loadConfig } from '../../src/config.ts';
import type { CodeExerciseModule } from '../../src/exercises/types.ts';
import { openStore, type ProgressStore } from '../../src/store/db.ts';
import { loadTheoryBank } from '../../src/theory/bank.ts';

const bank = loadTheoryBank(path.join(import.meta.dirname, '../fixtures/theory'));
const words = (n: number): string => Array.from({ length: n }, (_, i) => `parola${i}`).join(' ');
const NOTE = `# 07 - Titolo\n\n[[a|←]]\n\n---\n\n## 7.4 Prima\n${words(50)}\n## 7.5 Strategia\n### 7.5.3 Anomalia di Belady\n${words(400)}\n## 7.6 Altro\n${words(50)}`;

const exercise = (id: string, study: string[]): ExerciseSummary => ({ id, kind: 'script', title: `Esercizio ${id}`, chapter: 12, family: 'bash', study });
const list = [exercise('uno', ['7.6', '7.5.3']), exercise('due', ['7.5']), exercise('tre', ['7.5.3']), exercise('altro', ['12.approfondimenti'])];
const fakeModule: CodeExerciseModule = {
  kind: 'script',
  list: () => list,
  view: (id) => {
    const ex = list.find((e) => e.id === id);
    return ex ? ({ ...ex, trace: '', originalTrace: '', starter: '', language: 'bash', fileName: 'x.sh', source: { note: '', section: '', link: '' }, hintCount: 0 } satisfies CodeExerciseView) : null;
  },
  grade: () => Promise.reject(new Error('non usato')),
  solution: () => null,
  hint: () => null,
  chapterOf: () => 12,
};

let vault: string;
let app: FastifyInstance;
let store: ProgressStore;
const start = (vaultDir: string): void => {
  app = buildApp({ config: { ...loadConfig({ SO_DATA_DIR: os.tmpdir() }), vaultDir }, store, bank, modules: [fakeModule] });
};
beforeEach(() => {
  vault = fs.mkdtempSync(path.join(os.tmpdir(), 'so-vault-'));
  const file = path.join(vault, CHAPTERS[6]!.note);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, NOTE);
  store = openStore(':memory:');
  start(vault);
});
afterEach(async () => {
  await app.close();
  store.close();
  fs.rmSync(vault, { recursive: true, force: true });
});

const get = (url: string) => app.inject({ method: 'GET', url });
const post = (url: string, payload: object) => app.inject({ method: 'POST', url, payload });
const lesson = async (sezione: string) => (await get(`/api/study/7/${sezione}`)).json();
const answer = (questionId: string, selected: number[]) => post('/api/theory/answer', { questionId, selected });

test('GET /api/study/:chapter/:sezione: testo, vicini, domande ed esercizi della tappa', async () => {
  const v = await lesson('7.5.3');
  expect(v).toMatchObject({
    chapter: 7, sezione: '7.5.3', sezioni: ['7.5', '7.5.3'], title: 'Strategia · Anomalia di Belady', status: 'da-fare',
    prev: '7.4', next: '7.6', link: expect.stringMatching(/^obsidian:\/\/open\?vault=AppuntiObsidian&file=.*07/),
  });
  expect(v.markdown).toContain('parola399');
  expect(v.pretest.id).toBe(v.check[0].id);
  // "uno" chiede anche 7.6, che viene dopo: qui non si propone ancora
  expect(v.practice.map((p: PracticeItem) => [p.id, p.after])).toEqual([['due', null], ['tre', null], ['uno', { chapter: 7, sezione: '7.6' }]]);
});

test('la sezione unita a un’altra apre la stessa tappa', async () => {
  expect((await lesson('7.5')).sezione).toBe('7.5.3');
});

test('né la lezione né il pretest rivelano risposte o spiegazioni', async () => {
  const text = (await get('/api/study/7/7.5.3')).body;
  expect(text).not.toMatch(/"correct"|"correctIndices"|spiegazione/i);
  const r = await post('/api/study/7/7.5.3/pretest', { questionId: 'c07-q001', selected: [0] });
  expect(r.json()).toEqual({ correct: false });
  expect((await post('/api/study/7/7.5/pretest', { questionId: 'c07-q001', selected: [1] })).json()).toEqual({ correct: true });
});

test('il pretest non tocca tentativi, scatole né stato della lezione', async () => {
  await post('/api/study/7/7.5.3/pretest', { questionId: 'c07-q001', selected: [0] });
  expect(store.listAttempts()).toEqual([]);
  expect(store.allBoxes().size).toBe(0);
  expect(store.listLessons()).toEqual([]);
});

test('pretest non valido: 400, oppure 404 se la domanda è di un’altra tappa', async () => {
  for (const body of [{}, { questionId: 'c07-q001', selected: [] }, { questionId: 'c07-q001', selected: [9] }])
    expect((await post('/api/study/7/7.5.3/pretest', body)).statusCode).toBe(400);
  expect((await post('/api/study/7/7.6/pretest', { questionId: 'c07-q001', selected: [1] })).statusCode).toBe(404);
  expect((await post('/api/study/7/7.5.3/pretest', { questionId: 'nope', selected: [1] })).statusCode).toBe(404);
});

test('verifica: prima le domande mai viste, anche rispetto agli errori da ripassare', async () => {
  fs.writeFileSync(path.join(vault, CHAPTERS[6]!.note), `### 7.5.3 Belady\npoche parole\n### 7.5.4 LRU\n${words(50)}`);
  const ids = async () => (await lesson('7.5.4')).check.map((q: { id: string }) => q.id);
  expect(await ids()).toEqual(['c07-q001', 'c07-q002']);
  await answer('c07-q001', [3]); // sbagliata: nel quiz verrebbe prima di tutte
  expect(await ids()).toEqual(['c07-q002', 'c07-q001']);
});

test('esercizi: quelli superati vanno in fondo', async () => {
  store.addAttempt({ kind: 'script', exerciseId: 'due', chapter: 12, outcome: 'pass', durationMs: 1, at: new Date().toISOString(), simulationId: null });
  const { practice } = await lesson('7.5.3');
  expect(practice.map((p: { id: string; passed: boolean }) => [p.id, p.passed])).toEqual([['tre', false], ['due', true], ['uno', false]]);
});

test('stato: si salva sulla tappa, compare nel percorso e una tappa fatta resta fatta', async () => {
  const set = (sezione: string, status: string) => post(`/api/study/7/${sezione}/status`, { status });
  expect((await set('7.5', 'iniziata')).json()).toEqual({ status: 'iniziata' });
  expect((await lesson('7.5.3')).status).toBe('iniziata');
  await set('7.5.3', 'fatta');
  expect((await set('7.5.3', 'iniziata')).json()).toEqual({ status: 'fatta' });
  const chapter = (await get('/api/study')).json()[6];
  expect(chapter.steps[1]).toMatchObject({ sezione: '7.5.3', status: 'fatta', at: expect.any(String), practice: 2 });
  expect(chapter.steps[0]).not.toHaveProperty('at');
  expect((await set('7.5.3', 'boh')).statusCode).toBe(400);
  expect((await set('7.9', 'fatta')).statusCode).toBe(404);
  expect(store.listLessons()).toHaveLength(1);
});

test('capitolo o sezione inesistenti: 404 con un messaggio in italiano', async () => {
  for (const url of ['/api/study/14/1.1', '/api/study/0/1.1', '/api/study/x/1.1', '/api/study/7/7.9']) {
    const r = await get(url);
    expect(r.statusCode, url).toBe(404);
    expect(r.json().error, url).toMatch(/non esiste|rinominata/);
  }
});

test('vault assente: 503 con spiegazione su ogni rotta, mai 500; gli esercizi si aprono lo stesso', async () => {
  await app.close();
  start(path.join(vault, 'nope'));
  const all = [get('/api/study'), get('/api/study/7/7.6'), post('/api/study/7/7.6/status', { status: 'fatta' }),
    post('/api/study/7/7.5.3/pretest', { questionId: 'c07-q001', selected: [1] })];
  for (const r of await Promise.all(all)) {
    expect(r.statusCode).toBe(503);
    expect(r.json().error).toContain('Cartella delle note non trovata');
  }
  const view = await get('/api/exercises/script/due');
  expect(view.statusCode).toBe(200);
  expect(view.json().studyLinks).toEqual([{ chapter: 7, sezione: '7.5', title: null }]);
});

test('l’esercizio porta i link alle sezioni che servono, con il titolo', async () => {
  expect((await get('/api/exercises/script/uno')).json().studyLinks).toEqual([
    { chapter: 7, sezione: '7.6', title: 'Altro' }, { chapter: 7, sezione: '7.5.3', title: 'Anomalia di Belady' },
  ]);
});
