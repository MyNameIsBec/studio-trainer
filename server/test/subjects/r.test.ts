/** Il motore R montato nella sola Statistica: rotte, segno dei superati, tappe, domande di interpretazione. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { SUBJECTS, type LessonView, type ProgressSummary, type SubjectOverview, type TheoryQuestionView } from '@so/shared';
import { buildApp } from '../../src/app.ts';
import { loadConfig, type Config } from '../../src/config.ts';
import { createExecutor } from '../../src/runner/executor.ts';
import { openStore, type ProgressStore } from '../../src/store/db.ts';
import { openRModules, openSubject, type SubjectContext } from '../../src/subjects/context.ts';
import { isEmptyBank, loadTheoryBank } from '../../src/theory/bank.ts';

const executor = createExecutor({ bwrap: false, prlimit: false, systemdRun: false });
const words = (n: number) => Array.from({ length: n }, (_, i) => `parola${i}`).join(' ');
const ID = '2026-07-06-e1';

let tmp: string;
let config: Config;
let soStore: ProgressStore;
let statistica: SubjectContext;
let app: FastifyInstance;

const question = (id: string, extra: object = {}) =>
  ({ id, type: 'tf', sezione: '1.1', origine: 'esame', stem: 'Vero?', options: ['Vero', 'Falso'], correct: [0], spiegazione: 'Spiegazione abbastanza lunga.', ...extra });
function writeBank(questions: object[]): void {
  const dir = path.join(config.contentDir, 'statistica', 'theory');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'c01.json'), JSON.stringify({ chapter: 1, title: 'Descrittiva', note: 'N', questions }));
}

/** Copia l'esercizio vero; R assente (`install` null): le rotte si provano senza eseguire nulla. */
async function mount(): Promise<void> {
  const { modules, problems } = await openRModules(path.join(config.contentDir, 'statistica'), executor, null);
  statistica = openSubject(config, SUBJECTS.statistica, modules, undefined, problems);
  app = buildApp({ config, store: soStore, bank: loadTheoryBank(''), modules: [], subjects: [statistica] });
}

beforeEach(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'so-r-'));
  config = { ...loadConfig({ SO_DATA_DIR: path.join(tmp, 'data'), SO_CONTENT_DIR: path.join(tmp, 'content'), SO_VAULT_DIR: path.join(tmp, 'vault') }), webDist: path.join(tmp, 'nope') };
  // Un esercizio solo: la banca vera ne ha molti, e cambiano.
  fs.cpSync(path.join(loadConfig({}).contentDir, 'statistica', 'r', ID), path.join(config.contentDir, 'statistica', 'r', ID), { recursive: true });
  const note = path.join(config.vaultDir, SUBJECTS.statistica.chapters[0]!.note);
  fs.mkdirSync(path.dirname(note), { recursive: true });
  fs.writeFileSync(note, `# Descrittiva\n\n## 13. Variabili\n\n${words(50)}\n`);
  soStore = openStore(':memory:');
  writeBank([question('c01-q001'), question('c01-q002', { exercise: ID })]);
  await mount();
});
afterEach(async () => {
  await app.close();
  statistica.store.close();
  soStore.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});

const get = async <T = unknown>(url: string) => (await app.inject(url)).json() as T;
const post = (url: string, payload: object) => app.inject({ method: 'POST', url, payload });
const attempt = (kind: string) => ({ kind, exerciseId: ID, chapter: 1, outcome: 'pass', durationMs: 1, simulationId: null });

test('Sistemi Operativi non vede R', async () => {
  expect((await app.inject('/api/exercises?kind=r')).statusCode).toBe(400);
  expect((await app.inject(`/api/exercises/r/${ID}`)).statusCode).toBe(404);
  expect((await post(`/api/exercises/r/${ID}/run`, { source: '1' })).statusCode).toBe(404);
  expect((await post('/api/attempts', attempt('r'))).statusCode).toBe(400);
  expect((await post('/api/statistica/attempts', attempt('r'))).statusCode).toBe(201);
  expect((await get<ProgressSummary>('/api/progress/summary')).byKind.map((k) => k.kind)).not.toContain('r');
});

test('Statistica: elenco, scheda, Esegui e Correggi; un guasto non è un tentativo', async () => {
  expect(await get(`/api/statistica/exercises?kind=r`)).toEqual([expect.objectContaining({ id: ID, kind: 'r', passed: false, exam: 'Appello del 6 luglio 2026' })]);
  expect(await get(`/api/statistica/exercises/r/${ID}`)).toMatchObject({ language: 'r', studyLinks: expect.any(Array) });
  expect((await post(`/api/statistica/exercises/r/${ID}/run`, { source: '1' })).json()).toMatchObject({ infrastructure: true, plots: [] });
  expect((await post(`/api/statistica/exercises/r/${ID}/grade`, { source: '1' })).json()).toMatchObject({ infrastructure: true });
  expect(statistica.store.listAttempts()).toEqual([]);
});

test('dopo un superato: segno nell’elenco, nella tappa e titolo nei progressi', async () => {
  const lesson = () => get<LessonView>('/api/statistica/study/1/1.13');
  expect((await lesson()).practice).toEqual([expect.objectContaining({ id: ID, kind: 'r', passed: false })]);
  await post('/api/statistica/attempts', { ...attempt('r'), outcome: 'fail' });
  expect((await get<ProgressSummary>('/api/statistica/progress/summary')).mostFailed).toEqual([expect.objectContaining({ kind: 'r', exerciseId: ID, title: expect.stringContaining('Fiji') })]);
  // Nessun apice inverso di markdown nei titoli, che le pagine stampano così come sono.
  expect((await get<ProgressSummary>('/api/statistica/progress/summary')).mostFailed[0]!.title).not.toContain('`');
  expect((await lesson()).practice[0]!.title).not.toContain('`');
  await post('/api/statistica/attempts', attempt('r'));
  expect((await lesson()).practice[0]).toMatchObject({ passed: true });
  expect(await get('/api/statistica/exercises?kind=r')).toMatchObject([{ passed: true }]);
});

test('progressi: un esercizio conta per ogni capitolo che tocca, una volta sola nei totali', async () => {
  // L'E1 del 6 luglio: descrittiva (1.13, 1.17) e regressione (4.4, 4.7).
  await post('/api/statistica/attempts', attempt('r'));
  const s = await get<ProgressSummary>('/api/statistica/progress/summary');
  expect(s.byChapter.filter((c) => c.attempts > 0).map((c) => [c.chapter, c.attempts, c.passed])).toEqual([[1, 1, 1], [4, 1, 1]]);
  expect(s.byKind.find((k) => k.kind === 'r')).toEqual({ kind: 'r', attempts: 1, passed: 1 });
  // Un capitolo toccato non è più «Mai esercitato».
  expect(s.today.find((c) => c.chapter === 4)?.recentAttempts ?? 1).toBe(1);
});

test('domande di interpretazione: solo con l’esercizio, fuori dai quiz', async () => {
  expect(await get<TheoryQuestionView[]>(`/api/statistica/theory/quiz?exercise=${ID}`)).toEqual([expect.objectContaining({ id: 'c01-q002', exercise: ID })]);
  expect((await get<TheoryQuestionView[]>('/api/statistica/theory/quiz?chapter=1')).map((q) => q.id)).toEqual(['c01-q001']);
  expect((await app.inject(`/api/statistica/theory/quiz?chapter=1&exercise=${ID}`)).statusCode).toBe(400);
});

test('una banca con sole domande degli esercizi non ha quiz; in Sistemi Operativi il campo non vale', () => {
  writeBank([question('c01-q002', { exercise: ID })]);
  const dir = path.join(config.contentDir, 'statistica', 'theory');
  expect(isEmptyBank(loadTheoryBank(dir, SUBJECTS.statistica))).toBe(true);
  expect(() => loadTheoryBank(dir, SUBJECTS.so)).toThrow(/esercizio/);
});

test('un esercizio R guasto toglie solo gli esercizi R, e la materia dice perché', async () => {
  await app.close();
  statistica.store.close();
  fs.writeFileSync(path.join(config.contentDir, 'statistica', 'r', ID, 'exercise.json'), '{');
  await mount();
  const all = await get<SubjectOverview[]>('/api/subjects');
  expect(all.find((s) => s.id === 'statistica')).toMatchObject({ exercises: false, missing: expect.arrayContaining([expect.stringContaining('Esercizi in R non caricati')]) });
  expect(all.find((s) => s.id === 'so')).not.toHaveProperty('r');
  // Un messaggio solo, quello vero: non «non ci sono ancora esercizi».
  expect(all.find((s) => s.id === 'statistica')!.missing).not.toContain('Non ci sono ancora esercizi.');
  const list = await app.inject('/api/statistica/exercises?kind=r');
  expect(list.statusCode).toBe(503);
  expect(list.json()).toEqual({ error: expect.stringContaining('Esercizi in R non caricati') });
});

test('panoramica: Statistica dice che ha esercizi in R', async () => {
  expect((await get<SubjectOverview[]>('/api/subjects')).find((s) => s.id === 'statistica')).toMatchObject({ r: true, exercises: true });
});

test('la soluzione: registra l’aiuto solo a chi non ha superato; la scheda dice se è superato', async () => {
  const helps = () => statistica.store.listHelp().length;
  expect(await get(`/api/statistica/exercises/r/${ID}`)).toMatchObject({ passed: false });
  await get(`/api/statistica/exercises/r/${ID}/solution`);
  expect(helps()).toBe(1);
  await post('/api/statistica/attempts', attempt('r'));
  expect(await get(`/api/statistica/exercises/r/${ID}`)).toMatchObject({ passed: true });
  await get(`/api/statistica/exercises/r/${ID}/solution`);
  expect(helps()).toBe(1);
});

test('il quiz di Sistemi Operativi non conosce `exercise` e risponde come prima', async () => {
  const bad = await app.inject('/api/theory/quiz?exercise=x');
  expect(bad.statusCode).toBe(400);
  expect(bad.json()).toEqual({ error: 'serve uno solo tra chapter, set e monitor (size 1–100)' });
  expect((await app.inject('/api/theory/quiz?chapter=1&exercise=x')).statusCode).toBe(200);
});
