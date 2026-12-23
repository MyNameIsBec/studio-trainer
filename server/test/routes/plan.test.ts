import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { ExerciseSummary, StudyPlan } from '@so/shared';
import { buildApp } from '../../src/app.ts';
import { loadConfig } from '../../src/config.ts';
import type { CodeExerciseModule } from '../../src/exercises/types.ts';
import { romeDay } from '../../src/progress/plan.ts';
import { openStore, type ProgressStore } from '../../src/store/db.ts';
import { loadTheoryBank } from '../../src/theory/bank.ts';

const bank = loadTheoryBank(path.join(loadConfig({}).contentDir, 'theory'));
const scripts: ExerciseSummary[] = [{ id: 's1', kind: 'script', title: 'Uno', chapter: 12, family: 'bash' }];
const module_: CodeExerciseModule = {
  kind: 'script', list: () => scripts, view: () => null, solution: () => null, hint: () => null, chapterOf: () => 12,
  grade: () => Promise.reject(new Error('non serve')),
};

let app: FastifyInstance;
let store: ProgressStore;
beforeEach(() => {
  store = openStore(':memory:');
  // Senza vault: il piano deve uscire lo stesso, senza lezioni.
  app = buildApp({ config: loadConfig({ SO_DATA_DIR: os.tmpdir(), SO_VAULT_DIR: '/inesistente' }), store, bank, modules: [module_] });
});
afterEach(async () => {
  await app.close();
  store.close();
});

const get = async () => (await app.inject({ method: 'GET', url: '/api/plan' })).json() as StudyPlan;
const put = (payload: unknown) => app.inject({ method: 'PUT', url: '/api/settings', payload: payload as object });
const good = { examDate: '2027-01-21', mode: 'completo', minutesPerDay: 60 };

test('senza impostazioni: nessuna data, prova finale, 90 minuti', async () => {
  const plan = await get();
  expect(plan.settings).toEqual({ examDate: null, mode: 'finale', minutesPerDay: 90 });
  expect(plan.daysLeft).toBeNull();
  expect(plan.items.some((i) => i.type === 'code' && i.exerciseId === 's1')).toBe(true);
  expect(plan.items.some((i) => i.type === 'lesson')).toBe(false);
  expect(plan.readiness.map((r) => r.area)).toEqual(['script', 'c', 'monitor', 'theory']);
});

test('PUT /api/settings salva e il piano le usa', async () => {
  const r = await put(good);
  expect(r.statusCode).toBe(200);
  expect(r.json()).toEqual(good);
  expect((await get()).settings).toEqual(good);
  expect(store.getSetting('study')).not.toBeNull();
});

test('una data passata si salva, e i giorni escono negativi', async () => {
  expect((await put({ ...good, examDate: '2020-01-01' })).statusCode).toBe(200);
  expect((await get()).daysLeft).toBeLessThan(0);
});

test.each([
  { ...good, examDate: '2027-02-30' }, { ...good, examDate: '21/01/2027' }, { ...good, examDate: '' },
  { ...good, minutesPerDay: 14 }, { ...good, minutesPerDay: 481 }, { ...good, minutesPerDay: 30.5 },
  { ...good, mode: 'altro' }, { examDate: null }, { ...good, altro: 1 },
])('400 per %o, senza salvare nulla', async (body) => {
  const r = await put(body);
  expect(r.statusCode).toBe(400);
  expect(r.json().error).toBeTruthy();
  expect(store.getSetting('study')).toBeNull();
});

test('un’impostazione salvata illeggibile vale come assente', async () => {
  store.setSetting('study', '{"minutesPerDay":');
  expect((await get()).settings.minutesPerDay).toBe(90);
});

test('nessuna simulazione se la modalità non si può comporre', async () => {
  await put({ ...good, examDate: romeDay(new Date(Date.now() + 5 * 86_400_000).toISOString()) });
  expect((await get()).items.some((i) => i.type === 'simulation')).toBe(false);
});

test('quiz «nuove=1»: solo domande mai viste, come le promette il piano', async () => {
  const [first, second] = bank.byChapter(4);
  store.setBox(first!.id, { box: 1, lastReview: '2020-01-01T00:00:00.000Z' });
  const ids = (await app.inject({ method: 'GET', url: '/api/theory/quiz?chapter=4&size=3&nuove=1' })).json().map((q: { id: string }) => q.id);
  expect(ids).toHaveLength(3);
  expect(ids).not.toContain(first!.id);
  expect(ids[0]).toBe(second!.id);
});

test('l’elenco di oggi resta lo stesso: la voce fatta è segnata, le altre non cambiano', async () => {
  const before = await get();
  expect(store.getSetting('plan-day')).not.toBeNull();
  store.addAttempt({ kind: 'script', exerciseId: 's1', chapter: 12, outcome: 'pass', durationMs: 1, at: new Date().toISOString(), simulationId: null });
  const after = await get();
  expect(after.items.map(({ done: _, ...i }) => i)).toEqual(before.items);
  expect(after.items.find((i) => i.type === 'code')!.done).toBe(true);
});

test('un elenco salvato illeggibile si rifà', async () => {
  store.setSetting('plan-day', '{"day":');
  expect((await get()).items.length).toBeGreaterThan(0);
  store.setSetting('plan-day', JSON.stringify({ day: 5 }));
  expect((await get()).items.length).toBeGreaterThan(0);
});

test.each([
  [{ ...good, examDate: '2027-02-30' }, /data/], [{ ...good, minutesPerDay: 14 }, /minuti al giorno/],
  [{ ...good, mode: 'altro' }, /prova/], [{ ...good, altro: 1 }, /altro/],
])('il 400 dice quale campo è sbagliato: %o', async (body, message) => {
  const { error } = (await put(body)).json();
  expect(error).toMatch(message);
  expect(error.match(/AAAA-MM-GG/) !== null).toBe(String(message) === '/data/');
});

test('avvisi: la simulazione che non si può comporre e le note che non si leggono', async () => {
  await put({ ...good, examDate: romeDay(new Date(Date.now() + 5 * 86_400_000).toISOString()) });
  const { notices } = await get();
  expect(notices.join(' ')).toContain('nessun monitor Java');
  expect(notices.join(' ')).toContain('Cartella delle note non trovata');
});

test('«Ripassa» serve proprio le domande contate: non quelle sbagliate oggi', async () => {
  const [today, ...old] = bank.byChapter(4).slice(0, 8);
  for (const q of old) store.setBox(q.id, { box: 2, lastReview: '2020-01-01T00:00:00.000Z' });
  store.setBox(today!.id, { box: 1, lastReview: new Date().toISOString() });
  const item = (await get()).items.find((i) => i.type === 'theory' && i.review)!;
  if (item.type !== 'theory') throw new Error('manca il ripasso');
  expect(item.count).toBe(old.length);
  const url = `/api/theory/quiz?chapter=4&ripasso=1&size=${item.count}`;
  const served: string[] = (await app.inject({ method: 'GET', url })).json().map((q: { id: string }) => q.id);
  expect(served).toEqual(item.ids);
  expect(served).not.toContain(today!.id);
});

test('soluzione vista ieri e superato oggi: l’esercizio non si richiede di nuovo oggi', async () => {
  const at = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  store.addHelp('script', 's1', 'solution', at(0.9));
  store.addAttempt({ kind: 'script', exerciseId: 's1', chapter: 12, outcome: 'pass', durationMs: 1, at: at(0.0001), simulationId: null });
  expect((await get()).items.filter((i) => i.type === 'code' && !i.done)).toEqual([]);
});

test.each(['hint', 'solution'] as const)('superato entro 24 h da un aiuto (%s): non conta come padroneggiato', async (what) => {
  const at = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  store.addHelp('script', 's1', what, at(8.5));
  store.addAttempt({ kind: 'script', exerciseId: 's1', chapter: 12, outcome: 'pass', durationMs: 1, at: at(8), simulationId: null });
  expect((await get()).readiness.find((r) => r.area === 'script')!.done).toBe(0);
});

test('un esercizio dell’elenco che non esiste più esce, e la giornata si può finire', async () => {
  await get();
  const saved = JSON.parse(store.getSetting('plan-day')!);
  saved.items.push({ type: 'code', kind: 'script', exerciseId: 'sparito', title: 'X', minutes: 15, reason: 'nuovo' });
  saved.items.push({ type: 'lesson', chapter: 1, sezione: '9.9', title: 'X', minutes: 3, reason: 'x' });
  store.setSetting('plan-day', JSON.stringify(saved));
  const ids = (await get()).items.map((i) => (i.type === 'code' ? i.exerciseId : i.type));
  expect(ids).not.toContain('sparito');
  expect(ids).not.toContain('lesson');
});

test.each([
  null, 7, { type: 'altro' }, { type: 'code' }, { type: 'theory', chapter: 'x', ids: 3 }, { type: 'lesson', chapter: 1 },
])('una voce guasta (%o) in un elenco valido: niente 500, l’elenco si rifà', async (bad) => {
  const before = await get();
  const saved = JSON.parse(store.getSetting('plan-day')!);
  saved.items.push(bad);
  store.setSetting('plan-day', JSON.stringify(saved));
  const r = await app.inject({ method: 'GET', url: '/api/plan' });
  expect(r.statusCode).toBe(200);
  expect(r.json().items).toEqual(before.items);
});

test('un esercizio fallito oggi non dice più «nuovo»', async () => {
  await get();
  store.addAttempt({ kind: 'script', exerciseId: 's1', chapter: 12, outcome: 'fail', durationMs: 1, at: new Date().toISOString(), simulationId: null });
  expect((await get()).items.find((i) => i.type === 'code')).toMatchObject({ tried: true, reason: 'oggi non è ancora passato, riprovalo' });
});

test('le domande di coda dei monitor non fanno parte del piano', async () => {
  const plan = await get();
  const all = bank.chapters().reduce((n, c) => n + bank.byChapter(c.chapter).length, 0)
    + bank.extraSets().reduce((n, s) => n + bank.byExtra(s.key).length, 0);
  expect(plan.readiness.find((r) => r.area === 'theory')!.total).toBe(all);
});
