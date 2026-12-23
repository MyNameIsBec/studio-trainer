/** Prove vere, storico e ripasso passando dalle route. */
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { PAST_EXAMS } from '@so/shared';
import type { CodeKind, ExerciseSummary, GradeReport, SimulationOverview, SimulationReview, SimulationSpec, SimulationView, SubmittedSimulation } from '@so/shared';
import { buildApp } from '../../src/app.ts';
import { loadConfig } from '../../src/config.ts';
import type { CodeExerciseModule } from '../../src/exercises/types.ts';
import { openStore, type ProgressStore } from '../../src/store/db.ts';
import { loadTheoryBank } from '../../src/theory/bank.ts';

const bank = loadTheoryBank(path.join(import.meta.dirname, '../../../content/theory'));
const config = loadConfig({ SO_DATA_DIR: os.tmpdir() });
const graded = (kind: CodeKind, exerciseId: string, outcome: GradeReport['outcome']): GradeReport =>
  ({ kind, exerciseId, outcome, checks: [], warnings: [], notices: [], durationMs: 5 });

function stub(kind: CodeKind, ids: string[]): CodeExerciseModule {
  const family = (id: string) => (id.startsWith('t') ? { family: 'pthread', variant: 'thread-function' } : { family: id.startsWith('f') ? 'fork-pipe' : kind });
  const list = ids.map((id) => ({ id, kind, chapter: 3, title: id, ...family(id) }) as ExerciseSummary);
  return {
    kind, list: () => list,
    grade: async (id) => graded(kind, id, kind === 'script' ? 'fail' : 'pass'),
    view: (id) => (list.some((x) => x.id === id) ? {
      id, kind, chapter: 3, title: id, family: kind, trace: 'T', originalTrace: 'O', starter: 's', language: 'c', fileName: 'a.c',
      source: { note: '', section: '', link: '' }, hintCount: 0,
    } : null),
    solution: () => ({ code: '', notes: [], errata: [] }),
    hint: () => null,
    chapterOf: (id) => (list.some((x) => x.id === id) ? 3 : null),
  };
}

let app: FastifyInstance;
let store: ProgressStore;
beforeEach(() => {
  store = openStore(':memory:');
  app = buildApp({
    config, store, bank,
    modules: [stub('script', ['s20-media-colonna']), stub('program', ['f06-itinere-f2-f1-exec', 't07-tf-multipli']), stub('monitor', [])],
  });
});
afterEach(async () => { await app.close(); store.close(); });

const get = async <T>(url: string): Promise<T> => (await app.inject({ method: 'GET', url })).json() as T;
const post = (url: string, payload: object) => app.inject({ method: 'POST', url, payload });
const ITINERE = { pastExam: 'itinere-2026-04-29' };
const empty = { code: { programs: {} }, theory: {} };
const start = async (body: object = ITINERE): Promise<SimulationView> => {
  const r = await post('/api/simulations', body);
  expect(r.statusCode, r.body).toBe(200);
  return r.json();
};

test('avvio di una prova vera: parti esatte, teoria uscita, 80 minuti, nessuna soluzione', async () => {
  const v = await start();
  expect(v.spec).toMatchObject({ pastExam: 'itinere-2026-04-29', mode: 'itinere', durationMin: 80, shuffled: true });
  expect(v.programs.map((p) => p.id)).toEqual(['f06-itinere-f2-f1-exec', 't07-tf-multipli']);
  expect([v.script, v.monitor]).toEqual([null, null]);
  expect(v.theory.map((b) => b.topic)).toEqual(['frammentazione']);
  expect(JSON.stringify(v)).not.toMatch(/correct|spiegazione/);
  expect((await get<SimulationView>(`/api/simulations/${v.spec.id}`))).toEqual(v);
});

test('richiesta non valida: chiave ignota, o pastExam con altre scelte; contenuti mancanti 422', async () => {
  for (const body of [
    { pastExam: 'boh' }, { ...ITINERE, mode: 'itinere' }, { ...ITINERE, durationMin: 60 }, { ...ITINERE, withC: false },
    { ...ITINERE, withScheduling: false }, {},
  ]) expect((await post('/api/simulations', body)).statusCode, JSON.stringify(body)).toBe(400);
  const r = await post('/api/simulations', { pastExam: 'finale-2026-06-11' });
  expect(r.statusCode).toBe(422);
  expect(r.json().error).toContain('monitor');
  expect(store.listSimulations()).toEqual([]);
});

test('la pagina iniziale dice quali prove vere si possono fare', async () => {
  const { pastExams } = await get<SimulationOverview>('/api/simulations');
  expect(pastExams).toHaveLength(7);
  expect(pastExams.find((p) => p.key === 'itinere-2026-04-29')!.missing).toEqual([]);
  expect(pastExams.find((p) => p.key === 'finale-2026-06-11')!.missing).toEqual(['il monitor Java non è ancora disponibile']);
});

test('storico: solo le consegnate, dalla più recente, con superati su totale', async () => {
  const a = await start();
  expect((await get<SimulationOverview>('/api/simulations')).history).toEqual([]);
  expect((await get<SimulationOverview>('/api/simulations')).open).toMatchObject([{ id: a.spec.id, pastExam: 'itinere-2026-04-29' }]);
  await post(`/api/simulations/${a.spec.id}/submit`, empty);
  await new Promise((r) => setTimeout(r, 5));
  const b = await start({ mode: 'itinere', seed: 1 });
  await post(`/api/simulations/${b.spec.id}/submit`, empty);
  await start(); // aperta: non è nello storico
  const { history } = await get<SimulationOverview>('/api/simulations');
  expect(history).toEqual([
    { id: b.spec.id, label: 'Prova in itinere', submittedAt: expect.any(String), passed: 2, total: 6, ungraded: 0 },
    { id: a.spec.id, label: 'Prova in itinere 29/04/2026', submittedAt: expect.any(String), passed: 2, total: 6, ungraded: 0 },
  ]);
  expect(history[0]!.submittedAt > history[1]!.submittedAt).toBe(true);
});

/** Una prova salvata prima di questo cambiamento: niente `pastExam` né `shuffled`. */
const oldSpec = (id: string): SimulationSpec => ({
  id, seed: 3, mode: 'itinere', startedAt: '2026-12-01T10:00:00.000Z', deadline: '2026-12-01T11:20:00.000Z', durationMin: 80,
  script: null, programs: ['t07-tf-multipli'], monitor: null, monitorFollowUp: [],
  theoryBlocks: [{ topic: 'posix', questions: bank.byTopic('posix').filter((q) => q.type === 'mcq').slice(0, 4).map((q) => q.id) }],
});

test('una prova di prima del cambiamento si riapre, si consegna ed entra nello storico com’era', async () => {
  store.saveSimulation(oldSpec('vecchia'));
  const open = await get<SimulationView>('/api/simulations/vecchia');
  expect(open.spec).toEqual(oldSpec('vecchia'));
  expect(open.theory[0]!.questions.map((q) => q.options)).toEqual(oldSpec('vecchia').theoryBlocks[0]!.questions.map((id) => bank.get(id)!.options));
  expect((await post('/api/simulations/vecchia/submit', empty)).statusCode).toBe(200);
  const done = await get<SubmittedSimulation>('/api/simulations/vecchia');
  expect(done.view.spec.shuffled).toBeUndefined();
  expect((await get<SimulationOverview>('/api/simulations')).history).toMatchObject([{ id: 'vecchia', label: 'Prova in itinere', passed: 1, total: 5 }]);
});

test('anche lo scheduling rifatto dopo la consegna non è più da rifare', async () => {
  store.saveSimulation({ ...oldSpec('sched'), mode: 'completo', scheduling: { seed: 4, algo: 'RR' } });
  await post('/api/simulations/sched/submit', empty);
  await new Promise((r) => setTimeout(r, 5));
  store.addAttempt({ kind: 'numeric', exerciseId: 'scheduling:RR', chapter: 13, outcome: 'pass', durationMs: 0, at: new Date().toISOString(), simulationId: null });
  expect((await get<SimulationReview>('/api/simulations/sched/review')).redone).toEqual(['numeric/scheduling:RR']);
});

const after = () => new Promise((r) => setTimeout(r, 5));
const attempt = (kind: 'program' | 'script', exerciseId: string, outcome: 'pass' | 'fail' | 'error', at = new Date().toISOString()) =>
  store.addAttempt({ kind, exerciseId, chapter: 3, outcome, durationMs: 1, at, simulationId: null });
const reviewOf = (id: string) => get<SimulationReview>(`/api/simulations/${id}/review`);

test('in prova una risposta sbagliata o in bianco torna in scatola 1; quelle giuste non muovono nulla; una sola volta', async () => {
  const v = await start();
  const [wrong, blank, right, rightNew] = v.theory[0]!.questions;
  const before = { box: 5 as const, lastReview: '2026-12-01T00:00:00.000Z' };
  for (const q of [wrong!, blank!, right!]) store.setBox(q.id, before);
  const answer = (id: string, ok: boolean) => (ok ? bank.get(id)!.correct : [0, 1, 2, 3].filter((i) => !bank.get(id)!.correct.includes(i)));
  const theory = { [wrong!.id]: answer(wrong!.id, false), [right!.id]: answer(right!.id, true), [rightNew!.id]: answer(rightNew!.id, true) };
  const report = (await post(`/api/simulations/${v.spec.id}/submit`, { ...empty, theory })).json();
  const submittedAt = store.getSimulation(v.spec.id)!.submittedAt!;
  expect(store.getBox(wrong!.id)).toEqual({ box: 1, lastReview: submittedAt });
  expect(store.getBox(blank!.id)).toEqual({ box: 1, lastReview: submittedAt });
  expect(store.getBox(right!.id)).toEqual(before);
  expect(store.getBox(rightNew!.id)).toBeNull();
  expect(report.theory.map((t: { box: number }) => t.box)).toEqual([1, 1, 5, 1]);

  // nel ripasso, giusta: scatola 2; una seconda consegna non la riporta indietro
  const r = await post('/api/theory/answer', { questionId: wrong!.id, selected: answer(wrong!.id, true) });
  expect(r.json()).toMatchObject({ correct: true, box: 2 });
  expect((await post(`/api/simulations/${v.spec.id}/submit`, empty)).statusCode).toBe(409);
  expect(store.getBox(wrong!.id)!.box).toBe(2);
});

test('la vista del ripasso: solo le domande sbagliate e gli esercizi da riprendere, senza risposte né spiegazioni', async () => {
  const v = await start();
  const [first] = v.theory[0]!.questions;
  expect((await app.inject(`/api/simulations/${v.spec.id}/review`)).statusCode).toBe(409);
  expect((await app.inject('/api/simulations/boh/review')).statusCode).toBe(404);
  await post(`/api/simulations/${v.spec.id}/submit`, { ...empty, theory: { [first!.id]: bank.get(first!.id)!.correct } });
  const body = (await app.inject(`/api/simulations/${v.spec.id}/review`)).body;
  for (const secret of ['correct', 'spiegazione', '"box"']) expect(body).not.toContain(secret);
  for (const q of v.theory[0]!.questions) expect(body).not.toContain(bank.get(q.id)!.spiegazione.slice(0, 30));
  const review = JSON.parse(body) as SimulationReview;
  expect(review).toMatchObject({ id: v.spec.id, mode: 'itinere', pastExam: 'itinere-2026-04-29', redone: [], scheduling: null });
  expect(review.questions).toEqual(v.theory[0]!.questions.slice(1));
  expect(review.exercises).toEqual([]); // lo stub promuove il C
});

test('vale l’ultimo risultato dopo la consegna, per esercizi e domande; prima della consegna non conta', async () => {
  const v = await start({ mode: 'itinere', seed: 2 });
  attempt('program', 't07-tf-multipli', 'pass', '2000-01-01T00:00:00.000Z');
  await post(`/api/simulations/${v.spec.id}/submit`, empty);
  const q = v.theory[0]!.questions[0]!;
  expect((await reviewOf(v.spec.id)).redone).toEqual([]);
  await after();
  attempt('program', 'f06-itinere-f2-f1-exec', 'pass');
  attempt('program', 't07-tf-multipli', 'pass');
  await post('/api/theory/answer', { questionId: q.id, selected: bank.get(q.id)!.correct });
  expect((await reviewOf(v.spec.id)).redone.sort()).toEqual(['program/f06-itinere-f2-f1-exec', 'program/t07-tf-multipli', `theory/${q.id}`].sort());
  await after();
  attempt('program', 'f06-itinere-f2-f1-exec', 'fail');
  attempt('program', 't07-tf-multipli', 'error');
  expect((await reviewOf(v.spec.id)).redone).toEqual([`theory/${q.id}`]);
});

test('un esercizio non corretto per il computer: contato nello storico e mandato al ripasso', async () => {
  await app.close();
  const programs = stub('program', ['f06-itinere-f2-f1-exec', 't07-tf-multipli']);
  programs.grade = async (id) => (id === 't07-tf-multipli' ? { ...graded('program', id, 'error'), infrastructure: true } : graded('program', id, 'fail'));
  app = buildApp({ config, store, bank, modules: [programs] });
  const v = await start();
  await post(`/api/simulations/${v.spec.id}/submit`, empty);
  expect((await get<SimulationOverview>('/api/simulations')).history).toMatchObject([{ passed: 0, total: 5, ungraded: 1 }]);
  const { exercises } = await reviewOf(v.spec.id);
  expect(exercises.map((e) => [e.view.id, e.ungraded])).toEqual([['f06-itinere-f2-f1-exec', false], ['t07-tf-multipli', true]]);
});

test('l’elenco delle prove vere dice se il monitor ha le domande di coda', async () => {
  const { pastExams } = await get<SimulationOverview>('/api/simulations');
  for (const p of pastExams) {
    const monitor = PAST_EXAMS.find((e) => e.key === p.key)!.monitor;
    expect(p.followUp, p.key).toBe(monitor !== null && bank.byMonitor(monitor).length > 0);
  }
});
