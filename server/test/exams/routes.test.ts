/** Le prove di Statistica: una sola in corso, nessun aiuto prima della consegna, correzione un esercizio alla volta. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import {
  R_SLOTS, SUBJECTS, type ExerciseSummary, type GradeReport, type ProgressSummary, type RExamOverview, type RExamReport, type RExamView, type RExamWork, type RGradingExam, type ROpenExam,
} from '@so/shared';
import { buildApp } from '../../src/app.ts';
import { loadConfig } from '../../src/config.ts';
import { examTrace } from '../../src/exams/routes.ts';
import type { RModule } from '../../src/r/module.ts';
import { openStore, type ProgressStore } from '../../src/store/db.ts';
import { loadTheoryBank } from '../../src/theory/bank.ts';

const DATES = ['2026-01-22', '2026-02-05', '2026-02-19', '2026-04-10'];
const CHAPTER = { E1: 1, E2: 2, E3: 5, E4: 3 };
const STUDY = { E1: ['1.3', '4.2'], E2: ['2.4'], E3: ['5.1'], E4: ['3.5', '1.3'] };
const URL = '/api/statistica/exams';

/** Il codice decide l'esito: "giusto", "rotto" (guasto del computer), "lancia" (il correttore si interrompe). */
const reportOf = (exerciseId: string, source: string): GradeReport => {
  const base = { exerciseId, kind: 'r' as const, warnings: [], notices: [], durationMs: 7 };
  if (source.includes('lento')) return { ...base, outcome: 'fail', interrupted: true, checks: [{ name: 'esecuzione', passed: false, severity: 'error', message: 'tempo scaduto' }] };
  if (source.includes('rotto')) return { ...base, outcome: 'error', infrastructure: true, checks: [] };
  const passed = source.includes('giusto');
  return { ...base, outcome: passed ? 'pass' : 'fail', checks: [{ name: 'esecuzione', passed: true, severity: 'error', message: '' }, { name: 'Medie', passed, severity: 'error', message: '', ...(!passed && { missing: 'medie' }) }] };
};

let grade: ReturnType<typeof vi.fn<RModule['grade']>>;
let items: (ExerciseSummary & { slot: keyof typeof CHAPTER })[];
let module: RModule;
let store: ProgressStore;
let soStore: ProgressStore;
let app: FastifyInstance;

const build = () => buildApp({
  config: { ...loadConfig({ SO_DATA_DIR: os.tmpdir() }), vaultDir: path.join(os.tmpdir(), 'nessun-vault') }, store: soStore, bank: loadTheoryBank(''), modules: [],
  subjects: [{ profile: SUBJECTS.statistica, store, bank: loadTheoryBank('', SUBJECTS.statistica), modules: [module] }],
});
beforeEach(() => {
  items = DATES.flatMap((d) => R_SLOTS.map((slot) => ({
    id: `${d}-${slot.toLowerCase()}`, kind: 'r' as const, title: `Titolo rivelatore ${d} ${slot}`, chapter: CHAPTER[slot], family: 'famiglia-rivelatrice', exam: `Appello ${d}`, study: STUDY[slot], slot,
  })));
  const get = (id: string) => items.find((e) => e.id === id);
  grade = vi.fn<RModule['grade']>(async (id, source) => {
    if (source.includes('lancia')) throw new Error('boh');
    return reportOf(id, source);
  });
  module = {
    kind: 'r', grade, missingTools: [],
    list: () => items,
    view: (id) => {
      const e = get(id);
      return e ? { ...e, trace: `Traccia ${id}`, originalTrace: 'ORIGINALE', starter: '# scheletro\n', language: 'r', fileName: 'script.R', hintCount: 3, source: { note: 'NOTA-SVOLTA', section: '1', link: 'obsidian://svolta' } } : null;
    },
    run: async () => ({ stdout: '', plots: [], durationMs: 1 }),
    solution: () => ({ code: 'SOLUZIONE', notes: [], errata: [], commento: 'MODELLO' }),
    hint: () => 'SUGGERIMENTO',
    chapterOf: (id) => get(id)?.chapter ?? null,
  };
  store = openStore(':memory:');
  soStore = openStore(':memory:');
  app = build();
});
afterEach(async () => { vi.useRealTimers(); await app.close(); store.close(); soStore.close(); });

const get = async <T>(url: string) => (await app.inject(url)).json() as T;
const post = (url: string, payload: object) => app.inject({ method: 'POST', url, payload });
const start = async (body: object = { kind: 'appello', key: DATES[0], durationMin: 180 }) => {
  const r = await post(URL, body);
  expect(r.statusCode, r.body).toBe(200);
  return r.json() as ROpenExam;
};
const work = (codes: Partial<Record<keyof typeof CHAPTER, string>>): RExamWork =>
  Object.fromEntries(Object.entries(codes).map(([slot, code]) => [slot, { code, comment: `commento ${slot}` }]));
const submit = (e: ROpenExam, w: RExamWork) => post(`${URL}/${e.spec.id}/submit`, { work: w });
const gradeSlot = (e: ROpenExam, slot: string, again?: true) => post(`${URL}/${e.spec.id}/grade`, { slot, again });
const finish = async (e: ROpenExam, w: RExamWork): Promise<RExamReport> => {
  expect((await submit(e, w)).statusCode).toBe(200);
  for (const slot of R_SLOTS) await gradeSlot(e, slot);
  return get<RExamReport>(`${URL}/${e.spec.id}`);
};

test('avvio di un appello: i suoi quattro esercizi, senza nulla che aiuti', async () => {
  const exam = await start({ kind: 'appello', key: DATES[1], durationMin: 120 });
  expect(exam).toMatchObject({ state: 'aperta', spec: { kind: 'appello', label: `Appello ${DATES[1]}`, durationMin: 120 } });
  expect(exam.exercises).toEqual(R_SLOTS.map((slot) => {
    const id = `${DATES[1]}-${slot.toLowerCase()}`;
    return { slot, id, trace: `Traccia ${id}`, starter: '# scheletro\n' };
  }));
  const payloads = [JSON.stringify(exam), (await app.inject(`${URL}/${exam.spec.id}`)).body, (await app.inject(URL)).body];
  for (const p of payloads) {
    for (const secret of ['rivelator', 'rivelatrice', 'ORIGINALE', 'svolta', 'SVOLTA', 'SOLUZIONE', 'MODELLO', 'SUGGERIMENTO', 'hintCount', 'study', 'chapter']) expect(p).not.toContain(secret);
  }
});

test('mista: quattro appelli diversi e un nome che non dice quali', async () => {
  const { spec } = await start({ kind: 'mista', durationMin: 180 });
  expect(spec.label).toBe('Prova mista');
  expect(new Set(spec.exercises.map((e) => e.id.slice(0, 10))).size).toBe(4);
});

test('richieste non valide', async () => {
  const bad = [{}, { kind: 'appello', durationMin: 180 }, { kind: 'mista', durationMin: 5 }, { kind: 'mista', durationMin: 1000 }, { kind: 'mista', durationMin: 90.5 }, { kind: 'mista' }];
  for (const body of bad) expect((await post(URL, body)).statusCode, JSON.stringify(body)).toBe(400);
  expect((await post(URL, { kind: 'appello', key: '2020-01-01', durationMin: 180 })).statusCode).toBe(404);
  expect((await app.inject(`${URL}/nope`)).statusCode).toBe(404);
  expect((await post(`${URL}/nope/submit`, { work: {} })).statusCode).toBe(404);
  expect((await post(`${URL}/nope/grade`, { slot: 'E1' })).statusCode).toBe(404);
  items = items.filter((e) => !e.id.startsWith(DATES[3]!));
  expect((await post(URL, { kind: 'mista', durationMin: 180 })).statusCode).toBe(422);
  expect((await get<RExamOverview>(URL)).mixed).toBeNull();
});

test('una sola prova in corso; abbandonata o consegnata, se ne può cominciare un’altra', async () => {
  const first = await start();
  const again = await post(URL, { kind: 'mista', durationMin: 180 });
  expect(again.statusCode).toBe(409);
  expect(again.json().error).toMatch(/già una prova in corso/);
  expect((await get<RExamOverview>(URL)).open).toEqual({ id: first.spec.id, label: first.spec.label, startedAt: first.spec.startedAt, durationMin: 180 });
  expect((await app.inject({ method: 'DELETE', url: `${URL}/${first.spec.id}` })).statusCode).toBe(204);
  expect((await app.inject(`${URL}/${first.spec.id}`)).statusCode).toBe(404);
  const second = await start();
  await submit(second, {});
  expect((await app.inject({ method: 'DELETE', url: `${URL}/${second.spec.id}` })).statusCode).toBe(409);
  // Consegnata ma non ancora corretta: non blocca.
  await start({ kind: 'mista', durationMin: 180 });
});

test('due avvii insieme: ne parte uno solo', async () => {
  const both = await Promise.all([1, 2].map(() => post(URL, { kind: 'mista', durationMin: 180 })));
  expect(both.map((r) => r.statusCode).sort()).toEqual([200, 409]);
});

test('consegna: il lavoro è salvo subito, poi si corregge un posto alla volta', async () => {
  const e = await start();
  const r = await submit(e, work({ E1: 'giusto', E2: 'sbagliato' }));
  expect(r.json()).toMatchObject({ state: 'in-correzione', total: 4, left: [...R_SLOTS] });
  expect(grade).not.toHaveBeenCalled();
  expect((await submit(e, work({ E1: 'altro' }))).statusCode).toBe(409);
  expect((await gradeSlot(e, 'E1')).json()).toMatchObject({ state: 'in-correzione', left: ['E2', 'E3', 'E4'] } satisfies Partial<RGradingExam>);
  expect(store.listAttempts()).toEqual([{ kind: 'r', exerciseId: `${DATES[0]}-e1`, chapter: 1, outcome: 'pass', durationMs: 7, at: r.json().submittedAt, simulationId: e.spec.id }]);
  // L'app riparte a metà correzione: si riprende da dov'era, con il lavoro consegnato.
  await app.close();
  app = build();
  expect(await get<RExamView>(`${URL}/${e.spec.id}`)).toMatchObject({ state: 'in-correzione', left: ['E2', 'E3', 'E4'] });
  for (const slot of ['E2', 'E3']) await gradeSlot(e, slot);
  const done = (await gradeSlot(e, 'E4')).json() as RExamReport;
  expect(done.state).toBe('consegnata');
  expect(grade.mock.calls).toEqual([[`${DATES[0]}-e1`, 'giusto'], [`${DATES[0]}-e2`, 'sbagliato'], [`${DATES[0]}-e3`, '# scheletro\n'], [`${DATES[0]}-e4`, '# scheletro\n']]);
  expect(done.exercises.map((x) => [x.slot, x.report.outcome, x.blank, x.comment])).toEqual([
    ['E1', 'pass', false, 'commento E1'], ['E2', 'fail', false, 'commento E2'], ['E3', 'fail', true, ''], ['E4', 'fail', true, ''],
  ]);
  expect(done.exercises[1]).toMatchObject({ title: `Titolo rivelatore ${DATES[0]} E2`, exam: `Appello ${DATES[0]}`, code: 'sbagliato', source: { link: 'obsidian://svolta' } });
  // Solo ciò che serve agli esercizi non superati, per capitolo; la regressione di E1 sta nelle sezioni, non nel suo capitolo.
  expect(done.review.map((c) => [c.chapter, c.sections.map((s) => s.sezione)])).toEqual([[1, ['1.3']], [2, ['2.4']], [3, ['3.5']], [5, ['5.1']]]);
  expect(done.redo.map((x) => x.slot)).toEqual(['E2', 'E3', 'E4']);
});

test('lo stesso esercizio chiesto due volte si corregge e si registra una volta; mai due R insieme', async () => {
  const e = await start();
  await submit(e, work({ E1: 'giusto' }));
  let running = 0;
  let most = 0;
  grade.mockImplementation(async (id, source) => {
    most = Math.max(most, ++running);
    await new Promise((r) => setTimeout(r, 5));
    running--;
    return reportOf(id, source);
  });
  await Promise.all([gradeSlot(e, 'E1'), gradeSlot(e, 'E1'), gradeSlot(e, 'E2')]);
  await gradeSlot(e, 'E1');
  expect(most).toBe(1);
  expect(grade).toHaveBeenCalledTimes(2);
  expect(store.listAttempts()).toHaveLength(2);
});

test('un guasto non è un tentativo; riprovando si corregge il lavoro consegnato', async () => {
  const e = await start();
  let report = await finish(e, work({ E1: 'giusto', E2: 'rotto giusto', E3: 'lancia', E4: 'sbagliato' }));
  expect(report.exercises.map((x) => x.report.infrastructure === true)).toEqual([false, true, true, false]);
  expect(store.listAttempts().map((a) => a.exerciseId.slice(-2))).toEqual(['e1', 'e4']);
  expect(report.redo.map((x) => x.slot)).toEqual(['E4']);
  expect((await get<RExamOverview>(URL)).history).toEqual([{ id: e.spec.id, label: e.spec.label, submittedAt: report.submittedAt, passed: 1, total: 4, pending: 2 }]);
  grade.mockImplementation(async (id) => reportOf(id, 'giusto'));
  report = (await gradeSlot(e, 'E2')).json();
  expect(report.exercises[1]).toMatchObject({ code: 'rotto giusto', report: { outcome: 'pass' } });
  expect(store.listAttempts().filter((a) => a.exerciseId.endsWith('e2'))).toHaveLength(1);
  expect((await get<RExamOverview>(URL)).history[0]).toMatchObject({ passed: 2, pending: 1 });
});

test('prima della consegna non si corregge', async () => {
  const e = await start();
  expect((await gradeSlot(e, 'E1')).statusCode).toBe(409);
  await submit(e, {});
  expect((await gradeSlot(e, 'E9')).statusCode).toBe(400);
});

test('prima di cominciare: che cosa si è già fatto di ogni appello, e quanto è nuova la mista', async () => {
  expect((await get<RExamOverview>(URL)).mixed).toEqual({ history: ['nuovo', 'nuovo', 'nuovo', 'nuovo'] });
  await post(`/api/statistica/exercises/r/${DATES[0]}-e1/grade`, { source: 'giusto' });
  await post(`/api/statistica/exercises/r/${DATES[0]}-e2/grade`, { source: 'no' });
  await get(`/api/statistica/exercises/r/${DATES[0]}-e3/solution`);
  const { appelli } = await get<RExamOverview>(URL);
  expect(appelli.map((a) => a.key)).toEqual(DATES);
  expect(appelli[0]!.exercises.map((x) => x.history)).toEqual(['superato', 'non-superato', 'soluzione-vista', 'nuovo']);
  expect(appelli[1]!.exercises.map((x) => x.history)).toEqual(['nuovo', 'nuovo', 'nuovo', 'nuovo']);
});

test('«Da rifare»: esce dall’elenco solo ciò che poi si supera', async () => {
  const e = await start();
  await finish(e, work({ E1: 'giusto', E2: 'giusto', E3: 'no', E4: 'no' }));
  const redo = async () => (await get<RExamOverview>(URL)).redo;
  expect(await redo()).toEqual(['E3', 'E4'].map((slot) => ({ id: `${DATES[0]}-${slot.toLowerCase()}`, slot, title: `Titolo rivelatore ${DATES[0]} ${slot}`, exam: `Appello ${DATES[0]}` })));
  await post(`/api/statistica/exercises/r/${DATES[0]}-e3/grade`, { source: 'giusto' });
  await post(`/api/statistica/exercises/r/${DATES[0]}-e4/grade`, { source: 'no' });
  expect((await redo()).map((x) => x.slot)).toEqual(['E4']);
  expect((await get<RExamReport>(`${URL}/${e.spec.id}`)).redo.map((x) => x.slot)).toEqual(['E4']);
});

test('elenco degli esercizi e riepilogo: i tentativi in prova contano e si riconoscono', async () => {
  const e = await start();
  await finish(e, work({ E1: 'giusto', E2: 'no' }));
  await post(`/api/statistica/exercises/r/${DATES[1]}-e1/grade`, { source: 'no' });
  const list = await get<ExerciseSummary[]>('/api/statistica/exercises?kind=r');
  const of = (id: string) => list.find((x) => x.id === id)!;
  expect(of(`${DATES[0]}-e1`)).toMatchObject({ passed: true, inExam: { id: e.spec.id, passed: true } });
  expect(of(`${DATES[0]}-e2`)).toMatchObject({ passed: false, inExam: { id: e.spec.id, passed: false } });
  expect(of(`${DATES[1]}-e1`)).not.toHaveProperty('inExam');
  const { mostFailed, byKind } = await get<ProgressSummary>('/api/statistica/progress/summary');
  expect(byKind.find((k) => k.kind === 'r')).toEqual({ kind: 'r', attempts: 5, passed: 1 });
  expect(mostFailed.find((m) => m.exerciseId === `${DATES[0]}-e2`)).toMatchObject({ fails: 1, inExam: 1 });
  expect(mostFailed.find((m) => m.exerciseId === `${DATES[1]}-e1`)).not.toHaveProperty('inExam');
});

const historyIn = async (key: string) => (await get<RExamOverview>(URL)).appelli.find((a) => a.key === key)!.exercises.map((x) => x.history);

test('una prova abbandonata lascia il segno: i suoi esercizi non sono più nuovi, e la mista ne preferisce altri', async () => {
  const e = await start();
  await app.inject({ method: 'DELETE', url: `${URL}/${e.spec.id}` });
  expect(await historyIn(DATES[0]!)).toEqual(R_SLOTS.map(() => 'visto-in-prova'));
  expect(await historyIn(DATES[1]!)).toEqual(R_SLOTS.map(() => 'nuovo'));
  // Con quattro appelli uno per posto: la mista deve toccare anche questo, ma con un solo esercizio già visto.
  expect((await get<RExamOverview>(URL)).mixed!.history.filter((h) => h !== 'nuovo')).toEqual(['visto-in-prova']);
  expect((await get<RExamOverview>(URL)).history).toEqual([]);
});

test('una prova consegnata con R guasto conta come vista', async () => {
  await finish(await start(), work({ E1: 'rotto', E2: 'rotto', E3: 'rotto', E4: 'rotto' }));
  expect(store.listAttempts()).toEqual([]);
  expect(await historyIn(DATES[0]!)).toEqual(R_SLOTS.map(() => 'visto-in-prova'));
});

test('tempo scaduto: si ricorregge solo a richiesta; l’esito e il tentativo restano uno solo', async () => {
  const e = await start();
  await finish(e, work({ E1: 'lento', E2: 'no', E3: 'giusto', E4: 'giusto' }));
  const ofE1 = () => store.listAttempts().filter((a) => a.exerciseId.endsWith('e1'));
  const before = ofE1();
  expect(before).toMatchObject([{ outcome: 'fail', simulationId: e.spec.id }]);
  const calls = grade.mock.calls.length;
  await gradeSlot(e, 'E1'); // un'altra scheda che corregge: niente da fare
  await gradeSlot(e, 'E2', true); // un esito vero non si rifà
  expect(grade).toHaveBeenCalledTimes(calls);

  grade.mockImplementation(async (id) => reportOf(id, 'rotto'));
  const broken = await gradeSlot(e, 'E1', true);
  expect([broken.statusCode, broken.json().error]).toEqual([503, expect.stringContaining('R non è partito')]);
  expect((await get<RExamReport>(`${URL}/${e.spec.id}`)).exercises[0]!.report).toMatchObject({ interrupted: true, outcome: 'fail' });
  expect(ofE1()).toEqual(before);

  grade.mockImplementation(async (id) => reportOf(id, 'giusto'));
  const done = (await gradeSlot(e, 'E1', true)).json() as RExamReport;
  expect(done.exercises[0]).toMatchObject({ code: 'lento', report: { outcome: 'pass' } });
  expect(done.redo.map((x) => x.slot)).toEqual(['E2']);
  expect(ofE1()).toEqual([{ ...before[0]!, outcome: 'pass' }]);
});

test('la nuova correzione non tocca i tentativi fatti fuori dalla prova', async () => {
  const e = await start();
  await finish(e, work({ E1: 'lento' }));
  await post(`/api/statistica/exercises/r/${DATES[0]}-e1/grade`, { source: 'no' });
  grade.mockImplementation(async (id) => reportOf(id, 'giusto'));
  await gradeSlot(e, 'E1', true);
  expect(store.listAttempts().filter((a) => a.exerciseId.endsWith('e1')).map((a) => [a.simulationId, a.outcome])).toEqual([[e.spec.id, 'pass'], [null, 'fail']]);
});

test('aiuti letti durante la prova: la pagina dell’esercizio avvisa e il resoconto lo dice, anche se era già superato', async () => {
  const exercise = `/api/statistica/exercises/r/${DATES[0]}`;
  await post(`${exercise}-e1/grade`, { source: 'giusto' });
  await get(`${exercise}-e4/solution`); // prima: non conta
  expect(await get(`${exercise}-e1`)).not.toHaveProperty('inOpenExam');
  await new Promise((r) => setTimeout(r, 5));
  const e = await start();
  expect(await get(`${exercise}-e1`)).toMatchObject({ inOpenExam: true });
  expect(await get(`/api/statistica/exercises/r/${DATES[1]}-e1`)).not.toHaveProperty('inOpenExam');
  expect((await app.inject('/api/statistica/exercises?kind=r')).body).not.toContain('inOpenExam');
  await get(`${exercise}-e1/solution`);
  await get(`${exercise}-e2/hints/1`);
  await get(`${exercise}-e2/hints/2`);
  await get(`${exercise}-e2/solution`);
  await new Promise((r) => setTimeout(r, 5));
  const report = await finish(e, {});
  await get(`${exercise}-e3/solution`); // dopo la consegna: non conta
  expect((await get<RExamReport>(`${URL}/${e.spec.id}`)).exercises.map((x) => x.help)).toEqual([['solution'], ['hint', 'solution'], undefined, undefined]);
  expect(report.exercises[0]!.help).toEqual(['solution']);
  expect(await get(`${exercise}-e1`)).not.toHaveProperty('inOpenExam');
});

test('la correzione in corso dice che cosa è stato consegnato: serve a non buttare un testo diverso', async () => {
  const e = await start();
  const w = work({ E1: 'giusto' });
  expect((await submit(e, w)).json()).toMatchObject({ state: 'in-correzione', work: w });
});

test('in prova il commento modello si annuncia per dopo la consegna, in tutte le tracce vere', async () => {
  const dir = path.join(import.meta.dirname, '../../../content/statistica/r');
  const traces = fs.readdirSync(dir).filter((d) => /-e\d$/.test(d)).map((d) => fs.readFileSync(path.join(dir, d, 'trace.md'), 'utf8'));
  expect(traces).toHaveLength(28);
  for (const t of traces) {
    expect(t).toContain('e poi confrontali con il commento modello');
    expect(examTrace(t)).not.toContain('e poi confrontali');
    expect(examTrace(t)).toContain('dopo la consegna li confronterai con il commento modello');
  }
  const view = module.view;
  module.view = (id) => { const v = view(id); return v && { ...v, trace: traces[0]! }; };
  const e = await start();
  expect(e.exercises[0]!.trace).toBe(examTrace(traces[0]!));
  expect((await finish(e, {})).exercises[0]!.trace).toBe(traces[0]);
  expect((await get<{ trace: string }>(`/api/statistica/exercises/r/${DATES[0]}-e1`)).trace).toBe(traces[0]);
});

test('un esercizio tolto dai contenuti non blocca la prova', async () => {
  const e = await start();
  items = items.filter((x) => x.id !== `${DATES[0]}-e3`);
  expect((await get<ROpenExam>(`${URL}/${e.spec.id}`)).exercises.map((x) => x.slot)).toEqual(['E1', 'E2', 'E4']);
  expect((await finish(e, {})).exercises.map((x) => x.slot)).toEqual(['E1', 'E2', 'E4']);
});

test('R che manca si dice prima; Sistemi Operativi non ha queste prove', async () => {
  expect(await get(URL)).not.toHaveProperty('noR');
  module.missingTools = ['r'];
  expect(await get(URL)).toMatchObject({ noR: true });
  module.missingTools = [];
  module.missingPackages = ['MASS'];
  expect(await get(URL)).toMatchObject({ missingPackages: ['MASS'] });
  expect((await app.inject('/api/exams')).statusCode).toBe(404);
});

test('gli ultimi due appelli restano da parte: anteprima e prova mista usano gli stessi esercizi', async () => {
  const seven = [...DATES, '2026-06-08', '2026-06-25', '2026-07-06'];
  items = seven.flatMap((d) => R_SLOTS.map((slot) => ({ ...items[0]!, id: `${d}-${slot.toLowerCase()}`, exam: `Appello ${d}`, slot })));
  // Gli altri cinque già superati: senza la riserva, la mista prenderebbe proprio i due mai visti.
  for (const { id } of items.filter((e) => e.id < '2026-06-20')) store.addAttempt({ kind: 'r', exerciseId: id, chapter: 1, outcome: 'pass', durationMs: 1, at: '2026-12-01T10:00:00.000Z', simulationId: null });
  const before = await get<RExamOverview>(URL);
  expect(before.held).toEqual(['2026-06-25', '2026-07-06']);
  expect(before.mixed).toEqual({ history: R_SLOTS.map(() => 'superato') });
  const mixed = await start({ kind: 'mista', durationMin: 180 });
  expect(mixed.spec.exercises.every((e) => e.id < '2026-06-20')).toBe(true);
  expect(mixed.spec.exercises).toHaveLength(before.mixed!.history.length);
  await app.inject({ method: 'DELETE', url: `${URL}/${mixed.spec.id}` });
  // Avviato e abbandonato resta da parte: è ancora la prova finale. Consegnato no.
  const appello = await start({ kind: 'appello', key: '2026-06-25', durationMin: 180 });
  await app.inject({ method: 'DELETE', url: `${URL}/${appello.spec.id}` });
  expect((await get<RExamOverview>(URL)).held).toEqual(['2026-06-25', '2026-07-06']);
  await submit(await start({ kind: 'appello', key: '2026-06-25', durationMin: 180 }), {});
  const after = await get<RExamOverview>(URL);
  expect(after.held).toEqual(['2026-07-06']);
  const again = await start({ kind: 'mista', durationMin: 180 });
  const history = new Map(after.appelli.flatMap((a) => a.exercises.map((e) => [`${a.key}-${e.slot.toLowerCase()}`, e.history])));
  expect(again.spec.exercises.map((e) => history.get(e.id)).sort()).toEqual([...after.mixed!.history].sort());
  expect(again.spec.exercises.some((e) => e.id.startsWith('2026-07-06'))).toBe(false);
});

test('mista: l’anteprima è proprio la prova che parte, posto per posto', async () => {
  const seven = [...DATES, '2026-06-08', '2026-06-25', '2026-07-06'];
  items = seven.flatMap((d) => R_SLOTS.map((slot) => ({ ...items[0]!, id: `${d}-${slot.toLowerCase()}`, exam: `Appello ${d}`, slot })));
  // Di gennaio sono sbagliati E1 ed E2, il resto è superato: se ne può prendere uno solo, e a parità decide il seme.
  for (let i = 0; i < 10; i++) {
    for (const { id } of items.filter((e) => e.id < '2026-06-20')) {
      store.addAttempt({ kind: 'r', exerciseId: id, chapter: 1, outcome: ['2026-01-22-e1', '2026-01-22-e2'].includes(id) ? 'fail' : 'pass', durationMs: 1, at: '2026-12-01T10:00:00.000Z', simulationId: null });
    }
    const { mixed, appelli } = await get<RExamOverview>(URL);
    const { spec } = await start({ kind: 'mista', durationMin: 180 });
    expect(spec.exercises.map((e) => appelli.find((a) => e.id.startsWith(a.key))!.exercises.find((x) => x.slot === e.slot)!.history)).toEqual(mixed!.history);
    // Ogni volta da capo: una prova cominciata cambia ciò che si è visto.
    await app.close();
    store.close();
    store = openStore(':memory:');
    app = build();
  }
});
