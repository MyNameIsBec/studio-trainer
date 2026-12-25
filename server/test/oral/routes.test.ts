/** L'orale montato in una materia: rotte, ripasso, riepilogo, tappe e panoramica. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { SUBJECTS, type LessonView, type OralCard, type OralExam, type OralSummary, type OralView, type ProgressSummary, type SubjectOverview } from '@so/shared';
import { buildApp } from '../../src/app.ts';
import { loadConfig, type Config } from '../../src/config.ts';
import { oralExams } from '../../src/oral/exams.ts';
import { openStore, type ProgressStore } from '../../src/store/db.ts';
import { openSubject, type SubjectContext } from '../../src/subjects/context.ts';
import { loadTheoryBank } from '../../src/theory/bank.ts';

const question = (id: string, study: string[], extra = {}) => ({
  id, question: `Domanda ${id}?`, study, minutes: 3,
  points: [{ text: 'indispensabile', key: true }, { text: 'altro uno' }, { text: 'altro due' }, { text: 'altro tre' }],
  answer: ['Risposta segreta.'], followUps: [{ question: 'E poi?', answer: 'Ecco.' }], mistake: 'Errore tipico.', ...extra,
});
const words = (n: number) => Array.from({ length: n }, (_, i) => `parola${i}`).join(' ');

let tmp: string;
let config: Config;
let soStore: ProgressStore;
let subjects: SubjectContext[];
let app: FastifyInstance;

function start(): void {
  soStore = openStore(':memory:');
  subjects = [openSubject(config, SUBJECTS.statistica), openSubject(config, SUBJECTS.fisica)];
  app = buildApp({ config, store: soStore, bank: loadTheoryBank(''), modules: [], subjects });
}
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-20T10:00:00.000Z') });
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'so-oral-'));
  config = { ...loadConfig({ SO_DATA_DIR: path.join(tmp, 'data'), SO_CONTENT_DIR: path.join(tmp, 'content'), SO_VAULT_DIR: path.join(tmp, 'vault') }), webDist: path.join(tmp, 'nope') };
  const note = path.join(config.vaultDir, SUBJECTS.fisica.chapters[2]!.note);
  fs.mkdirSync(path.dirname(note), { recursive: true });
  fs.writeFileSync(note, `# Gauss\n\n## 5. Energia\n\n${words(50)}\n\n## 6. Dielettrici\n\n${words(50)}\n`);
  const dir = path.join(config.contentDir, 'fisica', 'orale');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'cap03.json'), JSON.stringify({
    chapter: 3, questions: [question('o03-energia', ['3.5']), question('o03-dielettrico', ['3.6', '3.5'], { outside: 'manca', noteError: 'La nota sbaglia.' })],
  }));
  fs.writeFileSync(path.join(dir, 'cap01.json'), JSON.stringify({ chapter: 1, questions: [question('o01-molla', ['1.2'])] }));
  start();
});
async function stop(): Promise<void> {
  await app.close();
  for (const s of subjects) s.store.close();
  soStore.close();
}
afterEach(async () => {
  await stop();
  vi.useRealTimers();
  fs.rmSync(tmp, { recursive: true, force: true });
});

const get = async <T = unknown>(url: string) => (await app.inject(url)).json() as T;
const send = (id: string, body: object) => app.inject({ method: 'POST', url: `/api/fisica/oral/${id}/outcome`, payload: body });
const outcome = async (id: string, said: number[], run = `${id}-${said.join('')}-${Date.now()}`) => (await send(id, { run, said, durationMs: 60_000 })).json();
const list = () => get<OralSummary[]>('/api/fisica/oral');
const status = async (id: string) => { const q = (await list()).find((x) => x.id === id)!; return [q.status, q.due]; };
const store = () => subjects[1]!.store;
const summary = (s = '/fisica') => get<ProgressSummary>(`/api${s}/progress/summary`);
const tomorrow = () => vi.setSystemTime(new Date('2026-12-21T10:00:00.000Z'));

test('solo la materia che ha le domande ha l’orale', async () => {
  expect((await app.inject('/api/statistica/oral')).statusCode).toBe(404);
  expect((await app.inject('/api/oral')).statusCode).toBe(404);
  const overview = await get<SubjectOverview[]>('/api/subjects');
  expect(overview.map((s) => [s.id, s.oral])).toEqual([['so', undefined], ['statistica', undefined], ['fisica', true]]);
  expect(await summary('')).not.toHaveProperty('oral');
  expect(await summary('/statistica')).not.toHaveProperty('oral');
});

test('elenco e domanda non anticipano né punti né risposta', async () => {
  expect(await list()).toEqual([
    { id: 'o01-molla', question: 'Domanda o01-molla?', minutes: 3, chapter: 1, status: 'mai', due: false },
    { id: 'o03-energia', question: 'Domanda o03-energia?', minutes: 3, chapter: 3, status: 'mai', due: false },
    { id: 'o03-dielettrico', question: 'Domanda o03-dielettrico?', minutes: 3, chapter: 3, outside: 'manca', status: 'mai', due: false },
  ]);
  expect(await get('/api/fisica/oral/o03-energia')).toEqual({ id: 'o03-energia', question: 'Domanda o03-energia?', minutes: 3, chapter: 3 });
  expect((await app.inject('/api/fisica/oral/boh')).statusCode).toBe(404);
  expect((await app.inject('/api/fisica/oral/boh/card')).statusCode).toBe(404);
});

test('il confronto dà punti, risposta, approfondimenti e sezioni con il titolo; non registra', async () => {
  const card = await get<OralCard>('/api/fisica/oral/o03-dielettrico/card');
  expect(card).toMatchObject({ answer: ['Risposta segreta.'], mistake: 'Errore tipico.', outside: 'manca', noteError: 'La nota sbaglia.', followUps: [{ question: 'E poi?', answer: 'Ecco.' }] });
  expect(card.points[0]).toEqual({ text: 'indispensabile', key: true });
  expect(card.links).toEqual([{ chapter: 3, sezione: '3.6', title: 'Dielettrici' }, { chapter: 3, sezione: '3.5', title: 'Energia' }]);
  expect(store().listAttempts()).toEqual([]);
});

test('andata bene: conta nel capitolo e torna fra qualche giorno', async () => {
  expect(await outcome('o03-energia', [0, 1, 2])).toEqual({ passed: true, nextInDays: 1 });
  expect(store().listAttempts()).toMatchObject([{ kind: 'theory', exerciseId: 'orale:o03-energia', chapter: 3, outcome: 'pass', durationMs: 60_000 }]);
  expect(await status('o03-energia')).toEqual(['bene', false]);
  expect((await summary()).byChapter[2]).toMatchObject({ attempts: 1, passed: 1 });
  tomorrow();
  expect(await outcome('o03-energia', [0, 1, 2])).toEqual({ passed: true, nextInDays: 3 });
});

test('senza l’indispensabile è andata male e domani è fra quelle da ripetere', async () => {
  expect(await outcome('o03-energia', [1, 2, 3])).toEqual({ passed: false, nextInDays: 1 });
  expect(await status('o03-energia')).toEqual(['da-ripetere', false]);
  expect((await summary()).oral).toEqual([]);
  tomorrow();
  expect(await status('o03-energia')).toEqual(['da-ripetere', true]);
  expect((await summary()).oral).toEqual([{ id: 'o03-energia', question: 'Domanda o03-energia?', chapter: 3 }]);
  // Le domande dei quiz restano contate a parte.
  expect((await summary()).byChapter[2]!.due).toBe(0);
});

test('lo stesso esito inviato due volte si registra una volta sola', async () => {
  const first = await outcome('o03-energia', [0, 1, 2], 'giro-1');
  expect(await outcome('o03-energia', [0, 1, 2], 'giro-1')).toEqual(first);
  expect(store().listAttempts()).toHaveLength(1);
  await outcome('o01-molla', [0, 1, 2], 'giro-1');
  await outcome('o03-energia', [0, 1, 2], 'giro-2');
  expect(store().listAttempts()).toHaveLength(3);
});

test('gli esiti di una prova intera si riconoscono, una volta sola ciascuno; gli altri no', async () => {
  const inExam = (id: string, run: string) => send(id, { run, exam: 'p1', said: [0, 1, 2], durationMs: 1 });
  const exams = () => oralExams(store().listAttempts(), '2026-12-20');
  await outcome('o01-molla', [0, 1, 2], 'sola');
  expect(exams()).toEqual({ lastDay: null, halfway: false });
  await inExam('o01-molla', 'a');
  await inExam('o01-molla', 'a');
  await inExam('o03-energia', 'b');
  expect(store().listAttempts()).toHaveLength(3);
  expect(exams()).toEqual({ lastDay: null, halfway: true });
  await inExam('o03-dielettrico', 'c');
  expect(exams()).toEqual({ lastDay: '2026-12-20', halfway: false });
  expect((await send('o01-molla', { run: 'r', exam: 'p:1', said: [], durationMs: 1 })).statusCode).toBe(400);
});

test('esiti non validi: rifiutati, niente di salvato', async () => {
  const good = { run: 'r', said: [0], durationMs: 1 };
  for (const bad of [{ ...good, said: [4] }, { ...good, said: [-1] }, { ...good, said: [0, 0] }, { ...good, said: ['0'] }, { ...good, run: '' }, { ...good, durationMs: -1 }, {}]) {
    expect((await send('o03-energia', bad)).statusCode, JSON.stringify(bad)).toBe(400);
  }
  expect((await send('boh', good)).statusCode).toBe(404);
  expect(store().listAttempts()).toEqual([]);
});

test('la prossima domanda: per capitolo, non quella appena fatta', async () => {
  expect(await get<OralView>('/api/fisica/oral/next?chapter=3&not=o03-energia')).toEqual({ id: 'o03-dielettrico', question: 'Domanda o03-dielettrico?', minutes: 3, chapter: 3, outside: 'manca' });
  expect((await get<OralView>('/api/fisica/oral/next')).id).toMatch(/^o0[13]-/);
  expect((await app.inject('/api/fisica/oral/next?chapter=5')).statusCode).toBe(404);
  expect((await app.inject('/api/fisica/oral/next?chapter=x')).statusCode).toBe(400);
});

test('la prova senza esercizi di calcolo resta orale', async () => {
  const exam = await get<OralExam>('/api/fisica/oral/exam');
  expect(exam.exercise).toBeNull();
  expect(exam.questions.map((q) => q.chapter).sort()).toEqual([1, 3]);
});

test('la prova chiede solo capitoli di cui si sono fatte le tappe', async () => {
  await stop();
  for (const n of [1, 2, 3, 4, 5]) {
    const note = path.join(config.vaultDir, SUBJECTS.fisica.chapters[n - 1]!.note);
    fs.mkdirSync(path.dirname(note), { recursive: true });
    fs.writeFileSync(note, `# Nota\n\n## 1. Sezione\n\n${words(50)}\n`);
    fs.writeFileSync(path.join(config.contentDir, 'fisica', 'orale', `cap0${n}.json`), JSON.stringify({ chapter: n, questions: [question(`o0${n}-a`, [`${n}.1`])] }));
  }
  start();
  for (const n of [1, 2, 3]) expect((await app.inject({ method: 'POST', url: `/api/fisica/study/${n}/${n}.1/status`, payload: { status: 'fatta' } })).statusCode).toBe(200);
  for (let i = 0; i < 30; i++) expect((await get<OralExam>('/api/fisica/oral/exam')).questions.map((q) => q.chapter).sort()).toEqual([1, 2, 3]);
});

test('la tappa propone le domande della sezione; quella che chiede anche una sezione dopo è più avanti', async () => {
  const lesson = await get<LessonView>('/api/fisica/study/3/3.5');
  expect(lesson.oral).toEqual([
    { id: 'o03-energia', question: 'Domanda o03-energia?', minutes: 3, passed: false, after: null },
    { id: 'o03-dielettrico', question: 'Domanda o03-dielettrico?', minutes: 3, passed: false, after: { chapter: 3, sezione: '3.6' } },
  ]);
  await outcome('o03-energia', [0, 1, 2]);
  expect((await get<LessonView>('/api/fisica/study/3/3.5')).oral![0]).toMatchObject({ id: 'o03-energia', passed: true });
  expect((await get<LessonView>('/api/fisica/study/3/3.6')).oral).toMatchObject([{ id: 'o03-dielettrico', after: null }]);
});

test('un file guasto toglie l’orale, non la materia', async () => {
  await stop();
  fs.writeFileSync(path.join(config.contentDir, 'fisica', 'orale', 'cap02.json'), '{');
  start();
  expect((await app.inject('/api/fisica/oral')).statusCode).toBe(404);
  const fisica = (await get<SubjectOverview[]>('/api/subjects')).find((s) => s.id === 'fisica')!;
  expect(fisica.missing.join(' ')).toMatch(/Domande d’orale non caricate: .*cap02\.json/);
  expect(await get<LessonView>('/api/fisica/study/3/3.5')).not.toHaveProperty('oral');
});
