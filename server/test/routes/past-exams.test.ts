/** Prove vere, storico e ripasso passando dalle route. */
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { CodeKind, ExerciseSummary, GradeReport, SimulationOverview, SimulationSpec, SimulationView, SubmittedSimulation } from '@so/shared';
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
    { id: b.spec.id, label: 'Prova in itinere', submittedAt: expect.any(String), passed: 2, total: 6 },
    { id: a.spec.id, label: 'Prova in itinere 29/04/2026', submittedAt: expect.any(String), passed: 2, total: 6 },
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

test('ripasso: rispondere aggiorna Leitner; il report dice cosa è stato superato dopo la consegna', async () => {
  const v = await start();
  const q = v.theory[0]!.questions[0]!;
  store.addAttempt({ kind: 'program', exerciseId: 't07-tf-multipli', chapter: 3, outcome: 'pass', durationMs: 1, at: '2000-01-01T00:00:00.000Z', simulationId: null });
  await post(`/api/simulations/${v.spec.id}/submit`, empty);
  expect((await get<SubmittedSimulation>(`/api/simulations/${v.spec.id}`)).redone).toEqual([]);
  await new Promise((r) => setTimeout(r, 5));
  const r = await post('/api/theory/answer', { questionId: q.id, selected: bank.get(q.id)!.correct });
  expect(r.json()).toMatchObject({ correct: true, box: 2 });
  expect(store.getBox(q.id)?.box).toBe(2);
  store.addAttempt({ kind: 'program', exerciseId: 'f06-itinere-f2-f1-exec', chapter: 3, outcome: 'pass', durationMs: 1, at: new Date().toISOString(), simulationId: null });
  store.addAttempt({ kind: 'script', exerciseId: 's20-media-colonna', chapter: 3, outcome: 'fail', durationMs: 1, at: new Date().toISOString(), simulationId: null });
  expect((await get<SubmittedSimulation>(`/api/simulations/${v.spec.id}`)).redone!.sort())
    .toEqual(['program/f06-itinere-f2-f1-exec', `theory/${q.id}`].sort());
});

test('anche lo scheduling rifatto dopo la consegna non è più da rifare', async () => {
  store.saveSimulation({ ...oldSpec('sched'), mode: 'completo', scheduling: { seed: 4, algo: 'RR' } });
  await post('/api/simulations/sched/submit', empty);
  await new Promise((r) => setTimeout(r, 5));
  store.addAttempt({ kind: 'numeric', exerciseId: 'scheduling:RR', chapter: 13, outcome: 'pass', durationMs: 0, at: new Date().toISOString(), simulationId: null });
  expect((await get<SubmittedSimulation>('/api/simulations/sched')).redone).toEqual(['numeric/scheduling:RR']);
});
