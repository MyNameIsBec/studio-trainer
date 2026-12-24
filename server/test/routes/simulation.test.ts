import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { examScheduling, solveScheduling } from '@so/shared';
import type { CodeKind, ExerciseSummary, GradeReport, SimulationSubmission, SimulationView } from '@so/shared';
import { buildApp } from '../../src/app.ts';
import { loadConfig } from '../../src/config.ts';
import type { CodeExerciseModule } from '../../src/exercises/types.ts';
import { openStore, type ProgressStore } from '../../src/store/db.ts';
import { loadTheoryBank } from '../../src/theory/bank.ts';

const bank = loadTheoryBank(path.join(import.meta.dirname, '../fixtures/simulation/theory'));
const config = loadConfig({ SO_DATA_DIR: os.tmpdir() });

const graded = (kind: CodeKind, exerciseId: string): GradeReport =>
  ({ kind, exerciseId, outcome: kind === 'script' ? 'fail' : 'pass', checks: [], warnings: [], notices: [], durationMs: 5 });

/** Modulo finto (F32): esiti fissi, e i campi che non devono arrivare al client durante la prova. */
function stub(kind: CodeKind, chapter: number, items: Partial<ExerciseSummary>[]) {
  const list = items.map((it) => ({ kind, chapter, title: `Titolo ${it.id}`, family: kind, ...it }) as ExerciseSummary);
  const grade = vi.fn(async (id: string, _source: string) => graded(kind, id));
  const module: CodeExerciseModule = {
    kind, grade,
    list: () => list,
    view(id) {
      const it = list.find((x) => x.id === id);
      return it ? {
        ...it, trace: `Traccia di ${id}`, originalTrace: `ORIGINALE con suggerimento`, starter: `// scheletro ${id}`,
        language: 'c', fileName: 'a.c', source: { note: 'NOTA-SOLUZIONE', section: '1', link: 'obsidian://NOTA-SOLUZIONE' }, hintCount: 3,
      } : null;
    },
    solution: () => ({ code: 'SOLUZIONE', notes: [], errata: [] }),
    hint: () => 'SUGGERIMENTO',
    chapterOf: (id) => (list.some((x) => x.id === id) ? chapter : null),
  };
  return { module, grade, list };
}

const modules = () => ({
  script: stub('script', 12, [{ id: 's-uno' }, { id: 's-due' }]),
  program: stub('program', 3, [
    { id: 'f-uno', family: 'fork-pipe' }, { id: 't-uno', family: 'pthread', variant: 'thread-function' }, { id: 'j-uno', family: 'java-thread' },
  ]),
  monitor: stub('monitor', 11, [{ id: 'm-uno' }, { id: 'm-due' }]),
});

let mods: ReturnType<typeof modules>;
let app: FastifyInstance;
let store: ProgressStore;
const build = (s: ProgressStore) => buildApp({ config, store: s, bank, modules: Object.values(mods).map((m) => m.module) });
beforeEach(() => {
  mods = modules();
  store = openStore(':memory:');
  app = build(store);
});
afterEach(async () => {
  vi.useRealTimers();
  await app.close();
  store.close();
});

const get = (url: string) => app.inject({ method: 'GET', url });
const post = (url: string, payload: object) => app.inject({ method: 'POST', url, payload });
const start = async (body: object): Promise<SimulationView> => {
  const r = await post('/api/simulations', body);
  expect(r.statusCode).toBe(200);
  return r.json();
};
const empty: SimulationSubmission = { code: { programs: {} }, theory: {} };
const submit = (v: SimulationView, body: object = empty) => post(`/api/simulations/${v.spec.id}/submit`, body);
const questionsOf = (v: SimulationView) => [...v.theory.flatMap((b) => b.questions), ...v.monitorFollowUp];

test('completo: avvio, vista senza soluzioni, consegna, seconda consegna 409', async () => {
  const v = await start({ mode: 'completo', seed: 7 });
  expect(v.theory.flatMap((b) => b.questions)).toHaveLength(8);
  expect(v.monitorFollowUp).toHaveLength(2);
  expect(v.theory[0]!.label.length).toBeGreaterThan(0);
  expect((await get(`/api/simulations/${v.spec.id}`)).json()).toEqual(v);

  const rep = (await submit(v)).json();
  expect(rep.code.script.outcome).toBe('fail');
  expect(rep.theory).toHaveLength(10);
  expect(mods.script.grade).toHaveBeenCalledWith(v.spec.script, '');
  const attempts = store.listAttempts();
  expect(attempts).toHaveLength(13); // script + programma + monitor + 8 domande + 2 di coda
  expect(attempts.every((a) => a.simulationId === v.spec.id)).toBe(true);

  const again = await submit(v);
  expect(again.statusCode).toBe(409);
  expect(again.json().error).toMatch(/già consegnata/);
  expect(store.listAttempts()).toHaveLength(13);
});

test('itinere: 2 programmi, 4 domande, 6 tentativi', async () => {
  const v = await start({ mode: 'itinere', seed: 3 });
  expect(v.programs.map((p) => p.id)).toEqual(['f-uno', 't-uno']);
  expect([v.script, v.monitor, v.monitorFollowUp]).toEqual([null, null, []]);
  expect(questionsOf(v)).toHaveLength(4);
  const rep = (await submit(v, { code: { programs: { 'f-uno': 'uno', 't-uno': 'due' } }, theory: {} })).json();
  expect(rep.code).toMatchObject({ script: null, monitor: null });
  expect(mods.program.grade.mock.calls).toEqual([['f-uno', 'uno'], ['t-uno', 'due']]);
  expect(store.listAttempts()).toHaveLength(6);
});

test('prima della consegna nessun payload rivela risposte, spiegazioni, soluzioni o suggerimenti', async () => {
  const v = await start({ mode: 'completo', seed: 7 });
  const payloads = [JSON.stringify(v), (await get(`/api/simulations/${v.spec.id}`)).body, (await get('/api/simulations')).body];
  for (const p of payloads) {
    for (const secret of ['correct', 'spiegazione', 'Spiegazione', 'SOLUZIONE', 'ORIGINALE', '"solution"']) expect(p).not.toContain(secret);
  }
});

test('dopo la consegna: report, vista completa e lavoro consegnato', async () => {
  const v = await start({ mode: 'completo', seed: 7 });
  const q = questionsOf(v)[0]!;
  const work: SimulationSubmission = { code: { script: 'echo ciao', programs: { [v.programs[0]!.id]: 'int main' }, monitor: 'class M' }, theory: { [q.id]: [1] } };
  const report = (await submit(v, work)).json();
  const saved = (await get(`/api/simulations/${v.spec.id}`)).json();
  expect(saved.report).toEqual(report);
  expect(saved.submission).toEqual(work);
  expect(saved.view.script.originalTrace).toContain('ORIGINALE');
  expect(saved.view.theory).toEqual(v.theory);
});

test('le risposte: insieme esatto; vuote, fuori intervallo o di altre domande non bloccano la consegna; le sbagliate in scatola 1', async () => {
  const v = await start({ mode: 'itinere', seed: 3 });
  const [a, b, c] = questionsOf(v);
  const right = bank.get(a!.id)!.correct;
  const before = { box: 4 as const, lastReview: '2026-12-01T00:00:00.000Z' };
  store.setBox(a!.id, before);
  const rep = (await submit(v, { code: { programs: {} }, theory: { [a!.id]: [...right].reverse(), [b!.id]: [9], [c!.id]: [], ignota: [0] } })).json();
  expect(rep.theory.map((t: { correct: boolean }) => t.correct)).toEqual([true, false, false, false]);
  expect(rep.theory[0]).toMatchObject({ questionId: a!.id, correctIndices: right, box: 4, spiegazione: bank.get(a!.id)!.spiegazione });
  expect(rep.theory[1].box).toBe(1);
  expect(store.getBox(a!.id)).toEqual(before); // giusta: non si muove
  expect([...store.allBoxes()].map(([id, s]) => [id, s.box]).sort()).toEqual([[a!.id, 4], [b!.id, 1], [c!.id, 1], [questionsOf(v)[3]!.id, 1]].sort());
});

test('400: richiesta non valida; 404 per una prova inesistente', async () => {
  for (const body of [{}, { mode: 'boh' }, { mode: 'finale', durationMin: 5 }, { mode: 'finale', durationMin: 241 }, { mode: 'itinere', withC: true }, { mode: 'completo', withC: false }, { mode: 'itinere', withScheduling: true }])
    expect((await post('/api/simulations', body)).statusCode, JSON.stringify(body)).toBe(400);
  const v = await start({ mode: 'itinere' });
  expect((await submit(v, { theory: 3 })).statusCode).toBe(400);
  expect((await get('/api/simulations/nope')).statusCode).toBe(404);
  expect((await post('/api/simulations/nope/submit', empty)).statusCode).toBe(404);
});

test('nei blocchi solo scelta multipla: un argomento con 3 mcq e un vero/falso non basta', async () => {
  for (let seed = 0; seed < 40; seed++) {
    const v = await start({ mode: 'itinere', seed });
    expect(v.theory[0]!.topic).not.toBe('linking');
    expect(v.theory[0]!.questions.every((q) => q.type === 'mcq')).toBe(true);
  }
});

test('finale con withC e durata scelta', async () => {
  const v = await start({ mode: 'finale', withC: true, durationMin: 45 });
  expect(v.programs.map((p) => p.id)).toEqual(['f-uno']);
  expect(Date.parse(v.spec.deadline) - Date.parse(v.spec.startedAt)).toBe(45 * 60_000);
});

test('senza monitor: la pagina iniziale lo dice, itinere funziona, finale risponde 422 con il motivo', async () => {
  mods.monitor.list.length = 0;
  const { modes } = (await get('/api/simulations')).json();
  expect(modes).toEqual([
    { mode: 'itinere', missing: [] }, { mode: 'finale', missing: ['nessun monitor Java'] }, { mode: 'completo', missing: ['nessun monitor Java'] },
  ]);
  const r = await post('/api/simulations', { mode: 'finale' });
  expect(r.statusCode).toBe(422);
  expect(r.json().error).toContain('nessun monitor Java');
  await start({ mode: 'itinere' });
});

test('senza JDK: finale, completo e prove vere con un monitor dicono «manca il JDK»; itinere funziona', async () => {
  mods.monitor.module.missingTools = ['jdk'];
  const { modes, pastExams } = (await get('/api/simulations')).json();
  expect(modes).toEqual([
    { mode: 'itinere', missing: [] }, { mode: 'finale', missing: ['manca il JDK'] }, { mode: 'completo', missing: ['manca il JDK'] },
  ]);
  const past = (key: string) => pastExams.find((e: { key: string }) => e.key === key).missing;
  expect(past('finale-2026-06-11')).toContain('manca il JDK');
  expect(past('itinere-2026-04-29')).not.toContain('manca il JDK');
  const r = await post('/api/simulations', { mode: 'finale' });
  expect([r.statusCode, r.json().error]).toEqual([422, 'Prova finale non disponibile: manca il JDK']);
  await start({ mode: 'itinere' });
});

test('elenco: prove aperte, poi l’ultima consegnata', async () => {
  expect((await get('/api/simulations')).json()).toMatchObject({ open: [], last: null });
  const v = await start({ mode: 'itinere' });
  const { id, mode, startedAt, deadline } = v.spec;
  expect((await get('/api/simulations')).json()).toMatchObject({ open: [{ id, mode, startedAt, deadline, grading: false }], last: null });
  await submit(v);
  expect((await get('/api/simulations')).json()).toMatchObject({ open: [], last: { id, mode } });
});

test('abbandono: solo prima della consegna', async () => {
  const del = (id: string) => app.inject({ method: 'DELETE', url: `/api/simulations/${id}` });
  const a = await start({ mode: 'itinere' });
  expect((await del(a.spec.id)).statusCode).toBe(204);
  expect((await get(`/api/simulations/${a.spec.id}`)).statusCode).toBe(404);
  const b = await start({ mode: 'finale' });
  await submit(b);
  expect((await del(b.spec.id)).statusCode).toBe(409);
  expect((await get(`/api/simulations/${b.spec.id}`)).json().report.id).toBe(b.spec.id);
  expect((await del('nope')).statusCode).toBe(404);
});

test('due consegne insieme: una sola correzione; durante la correzione la prova risulta «grading»', async () => {
  const v = await start({ mode: 'itinere' });
  let release!: () => void;
  const gate = new Promise<void>((r) => { release = r; });
  mods.program.grade.mockImplementation(async (id) => { await gate; return graded('program', id); });
  const first = submit(v), second = submit(v);
  await vi.waitFor(() => expect(mods.program.grade).toHaveBeenCalled());
  expect((await get(`/api/simulations/${v.spec.id}`)).json()).toMatchObject({ spec: { id: v.spec.id }, grading: true });
  expect((await app.inject({ method: 'DELETE', url: `/api/simulations/${v.spec.id}` })).statusCode).toBe(409);
  expect((await get('/api/simulations')).json().open).toMatchObject([{ id: v.spec.id, grading: true }]);
  release();
  expect([(await first).statusCode, (await second).statusCode]).toEqual([200, 409]);
  expect(mods.program.grade).toHaveBeenCalledTimes(2); // un programma alla volta, una volta sola
  expect(store.listAttempts()).toHaveLength(6);
  expect((await get(`/api/simulations/${v.spec.id}`)).json().report).toBeTruthy();
});

test('late guarda l’arrivo della consegna, non la fine della correzione', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-23T10:00:00.000Z') });
  const v = await start({ mode: 'itinere', durationMin: 10 });
  vi.setSystemTime(Date.parse(v.spec.deadline) + 1000);
  mods.program.grade.mockImplementation(async (id) => { vi.setSystemTime(Date.now() + 60_000); return graded('program', id); });
  expect((await submit(v)).json().late).toBe(false);
  const w = await start({ mode: 'itinere', durationMin: 10 });
  vi.setSystemTime(Date.parse(w.spec.deadline) + 31_000);
  expect((await submit(w)).json().late).toBe(true);
});

test('un correttore che lancia o un sorgente enorme non fanno perdere il resto', async () => {
  const v = await start({ mode: 'completo', seed: 7 });
  mods.script.grade.mockRejectedValue(new Error('gcc sparito'));
  const rep = (await submit(v, { code: { script: 'x', programs: {}, monitor: 'y'.repeat(3 * 1024 * 1024) }, theory: {} })).json();
  expect(rep.code.script).toMatchObject({ kind: 'script', exerciseId: v.spec.script, outcome: 'error' });
  expect(rep.code.script.notices[0]).toMatch(/correttore si è interrotto/);
  expect(rep.code.script.notices[0]).not.toContain('gcc sparito');
  expect(rep.code.monitor).toMatchObject({ outcome: 'error' });
  expect(rep.code.monitor.notices[0]).toMatch(/200 KB/);
  expect(mods.monitor.grade).not.toHaveBeenCalled();
  expect(rep.code.programs[0].outcome).toBe('pass');
  // il correttore che lancia è un guasto del computer: niente tentativo; il sorgente enorme è dello studente
  expect(rep.code.script.infrastructure).toBe(true);
  expect(rep.code.monitor.infrastructure).toBeUndefined();
  expect(store.listAttempts()).toHaveLength(12);
  expect(store.listAttempts({ kind: 'monitor' })).toMatchObject([{ outcome: 'fail' }]);
});

test('se il salvataggio fallisce non resta nulla a metà e si può riprovare', async () => {
  const v = await start({ mode: 'itinere' });
  const addAttempt = store.addAttempt;
  store.addAttempt = () => { throw new Error('disco pieno'); };
  expect((await submit(v)).statusCode).toBe(500);
  store.addAttempt = addAttempt;
  expect(store.listAttempts()).toHaveLength(0);
  expect((await submit(v)).statusCode).toBe(200);
});

test('client che chiude la pagina durante la correzione: il report viene salvato lo stesso', async () => {
  const v = await start({ mode: 'itinere' });
  let release!: () => void;
  const gate = new Promise<void>((r) => { release = r; });
  mods.program.grade.mockImplementation(async (id) => { await gate; return graded('program', id); });
  const base = await app.listen({ host: '127.0.0.1', port: 0 });
  const abort = new AbortController();
  const req = fetch(`${base}/api/simulations/${v.spec.id}/submit`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(empty), signal: abort.signal,
  }).catch((e: Error) => e.name);
  await vi.waitFor(() => expect(mods.program.grade).toHaveBeenCalled());
  abort.abort();
  expect(await req).toBe('AbortError');
  release();
  await vi.waitFor(async () => expect((await get(`/api/simulations/${v.spec.id}`)).json().report).toBeTruthy());
});

test('riavvio del server a prova aperta, anche con un esercizio tolto dai contenuti nel frattempo', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'so-sim-'));
  try {
    const file = path.join(dir, 'p.sqlite');
    let s = openStore(file), a = build(s);
    const v = (await a.inject({ method: 'POST', url: '/api/simulations', payload: { mode: 'itinere' } })).json() as SimulationView;
    await a.close(); s.close();
    s = openStore(file); a = build(s);
    expect((await a.inject(`/api/simulations/${v.spec.id}`)).json()).toEqual(v);
    mods.program.list.splice(0, 1); // f-uno
    expect((await a.inject(`/api/simulations/${v.spec.id}`)).json().programs.map((p: { id: string }) => p.id)).toEqual(['t-uno']);
    const rep = (await a.inject({ method: 'POST', url: `/api/simulations/${v.spec.id}/submit`, payload: empty })).json();
    expect(rep.code.programs.map((p: GradeReport) => p.exerciseId)).toEqual(['t-uno']);
    await a.close(); s.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('errore di compilazione in prova: salvato come fallimento e contato nel totale', async () => {
  const v = await start({ mode: 'itinere', seed: 3 });
  mods.program.grade.mockImplementation(async (id) => ({ ...graded('program', id), outcome: id === 'f-uno' ? 'error' : 'pass' }));
  const rep = (await submit(v)).json();
  expect(rep.byKind[0]).toEqual({ kind: 'program', passed: 1, total: 2 });
  expect(store.listAttempts({ kind: 'program' }).map((a) => a.outcome)).toEqual(['fail', 'pass']);
});

test('guasto del computer in prova: consegna riuscita, parte fuori dal punteggio e dai tentativi', async () => {
  const v = await start({ mode: 'completo', seed: 7 });
  mods.monitor.grade.mockImplementation(async (id) => ({ ...graded('monitor', id), outcome: 'error', infrastructure: true }));
  const r = await submit(v);
  expect(r.statusCode).toBe(200);
  const rep = r.json();
  expect(rep.code.monitor).toMatchObject({ outcome: 'error', infrastructure: true });
  expect(rep.byKind.map((k: { kind: string }) => k.kind)).toEqual(['script', 'program', 'theory']);
  expect(rep.byChapter.some((c: { chapter: number }) => c.chapter === 11)).toBe(false);
  expect(rep.weak.some((c: { chapter: number }) => c.chapter === 11)).toBe(false);
  expect(store.listAttempts()).toHaveLength(12);
  expect(store.listAttempts({ kind: 'monitor' })).toEqual([]);
  expect((await get(`/api/simulations/${v.spec.id}`)).json().report).toEqual(rep);
});

test('dashboard: i tentativi di una prova contano come gli altri', async () => {
  const v = await start({ mode: 'itinere', seed: 3 });
  mods.program.grade.mockImplementation(async (id) => ({ ...graded('program', id), outcome: id === 'f-uno' ? 'error' : 'pass' }));
  await submit(v);
  const s = (await get('/api/progress/summary')).json();
  expect(s.byChapter[2]).toMatchObject({ chapter: 3, attempts: 2, passed: 1 });
  expect(s.byKind.find((k: { kind: string }) => k.kind === 'theory')).toMatchObject({ attempts: 4, passed: 0 });
  expect(s.mostFailed).toEqual([{ kind: 'program', exerciseId: 'f-uno', title: 'Titolo f-uno', fails: 1, attempts: 1, recovered: false }]);
});

test('scheduling: istanza nella prova, soluzione in nessun payload; risposta esatta superata, 14 tentativi', async () => {
  const v = await start({ mode: 'completo', seed: 7, withScheduling: true });
  const plain = await start({ mode: 'completo', seed: 7 });
  expect('scheduling' in plain.spec).toBe(false);
  expect({ ...v, spec: null }).toEqual({ ...plain, spec: null }); // le altre parti sono identiche
  expect(Object.keys(v.spec.scheduling!).sort()).toEqual(['algo', 'seed']);
  for (const p of [JSON.stringify(v), (await get(`/api/simulations/${v.spec.id}`)).body, (await get('/api/simulations')).body]) {
    for (const secret of ['expected', 'timeline', 'perProc', 'steps', 'avg']) expect(p).not.toContain(secret);
  }
  const { timeline, perProc, avg } = solveScheduling(examScheduling(v.spec.scheduling!));
  const work = { ...empty, scheduling: { timeline, perProc, avg } };
  const rep = (await submit(v, work)).json();
  expect(rep.scheduling.every((f: { ok: boolean }) => f.ok)).toBe(true);
  expect(rep.byKind.at(-1)).toEqual({ kind: 'numeric', passed: 1, total: 1 });
  expect((await get(`/api/simulations/${v.spec.id}`)).json()).toMatchObject({ report: rep, submission: work });
  const attempts = store.listAttempts();
  expect(attempts).toHaveLength(14);
  expect(attempts.filter((a) => a.kind === 'numeric')).toMatchObject([
    { exerciseId: `scheduling:${v.spec.scheduling!.algo}`, chapter: 13, outcome: 'pass', simulationId: v.spec.id },
  ]);
});

test.each([
  ['assente', undefined], ['null', null], ['testo', 'boh'], ['forma sbagliata', { timeline: 3, perProc: [null], avg: 'x' }],
  ['in bianco', { timeline: [], perProc: {}, avg: {} }],
])('scheduling %s: errato, mai una consegna rifiutata', async (_, scheduling) => {
  const v = await start({ mode: 'finale', withScheduling: true });
  const r = await submit(v, { ...empty, scheduling });
  expect(r.statusCode).toBe(200);
  expect(r.json().scheduling.some((f: { ok: boolean }) => f.ok)).toBe(false);
  expect(r.json().byChapter.find((c: { chapter: number }) => c.chapter === 13)).toMatchObject({ passed: 0, total: 1 });
  expect(store.listAttempts().filter((a) => a.kind === 'numeric')).toMatchObject([{ outcome: 'fail' }]);
});

test('una prova senza scheduling ignora una risposta di scheduling', async () => {
  const v = await start({ mode: 'finale' });
  const rep = (await submit(v, { ...empty, scheduling: { timeline: [] } })).json();
  expect('scheduling' in rep).toBe(false);
  expect(store.listAttempts().some((a) => a.kind === 'numeric')).toBe(false);
});

test('scheduling e guasto del computer insieme: 13 tentativi, e solo la parte guasta esce dal totale', async () => {
  const v = await start({ mode: 'completo', seed: 7, withScheduling: true });
  mods.monitor.grade.mockImplementation(async (id) => ({ ...graded('monitor', id), outcome: 'error', infrastructure: true }));
  mods.program.grade.mockImplementation(async (id) => ({ ...graded('program', id), outcome: 'error' }));
  const rep = (await submit(v)).json();
  expect(rep.byKind.map((k: { kind: string; total: number }) => [k.kind, k.total])).toEqual([['script', 1], ['program', 1], ['theory', 10], ['numeric', 1]]);
  expect(store.listAttempts()).toHaveLength(13);
  expect(store.listAttempts({ kind: 'program' })).toMatchObject([{ outcome: 'fail' }]);
  const s = (await get('/api/progress/summary')).json();
  expect(s.byChapter[12]).toMatchObject({ chapter: 13, attempts: 1, passed: 0 });
  expect(s.mostFailed.map((m: { exerciseId: string }) => m.exerciseId)).toContain(`scheduling:${v.spec.scheduling!.algo}`);
});
