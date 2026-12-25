/** Le rotte di «Oggi», con archivi veri e la banca vera; le note mancano. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { SUBJECTS, type CalcExercise, type SubjectOverview, type TodayView } from '@so/shared';
import { buildApp } from '../../src/app.ts';
import { createCalcModule } from '../../src/calc/module.ts';
import { loadConfig } from '../../src/config.ts';
import type { CodeExerciseModule } from '../../src/exercises/types.ts';
import { openStore, type ProgressStore } from '../../src/store/db.ts';
import { openSubject, type SubjectContext } from '../../src/subjects/context.ts';
import { loadTheoryBank } from '../../src/theory/bank.ts';
import { NOW, rExercises } from './fixtures.ts';

const calc: CalcExercise[] = [1, 2, 3].map((n) => ({
  id: `k${n}`, title: `Calcolo ${n}`, chapter: n, study: [`${n}.1`], source: { note: 'n', section: 's' },
  instance: () => ({ text: 'Quanto fa?', parts: [{ id: 'x', label: 'x', value: 2, unit: '' }], steps: [] }),
}));
const rModule: CodeExerciseModule = {
  kind: 'r', list: () => rExercises,
  view: (id) => ({ ...rExercises.find((e) => e.id === id)!, trace: '', originalTrace: '', starter: '', language: 'r', fileName: 'x.R', hintCount: 0, source: { note: '', section: '', link: '' } }),
  solution: () => null, hint: () => null, chapterOf: () => 1, grade: () => Promise.reject(new Error('non serve')),
};
let tmp: string;
let soStore: ProgressStore;
let subjects: SubjectContext[];
let app: FastifyInstance;
beforeEach(() => {
  vi.useFakeTimers({ now: new Date(NOW), toFake: ['Date'] });
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'so-oggi-'));
  const config = { ...loadConfig({ SO_DATA_DIR: tmp, SO_VAULT_DIR: path.join(tmp, 'niente') }), webDist: path.join(tmp, 'nope') };
  soStore = openStore(':memory:');
  subjects = [openSubject(config, SUBJECTS.statistica, [rModule], createCalcModule(calc)), openSubject(config, SUBJECTS.fisica, [], createCalcModule(calc))];
  app = buildApp({ config, store: soStore, bank: loadTheoryBank(path.join(config.contentDir, 'theory')), subjects });
});
afterEach(async () => {
  await app.close();
  for (const s of subjects) s.store.close();
  soStore.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  vi.useRealTimers();
});
/** Le note, con quattro sezioni a capitolo, tutte lette. */
async function studied(): Promise<void> {
  for (const { profile } of subjects) {
    for (const { note, n } of profile.chapters) {
      const file = path.join(tmp, 'niente', note);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, `# Nota ${n}\n\n${[1, 2, 3, 4].map((x) => `## ${x}. Sezione\n\n${'parola '.repeat(40)}\n`).join('\n')}`);
      for (const x of [1, 2, 3, 4]) {
        const r = await app.inject({ method: 'POST', url: `/api${profile.prefix}/study/${n}/${n}.${x}/status`, payload: { status: 'fatta' } });
        expect(r.statusCode, r.body).toBe(200);
      }
    }
  }
}
const get = async () => (await app.inject('/api/today')).json() as TodayView;
const put = (payload: unknown) => app.inject({ method: 'PUT', url: '/api/today/settings', payload: payload as object });

test('la prima volta: 120 minuti, nessuna data, niente tentativi; le note mancano e lo dice', async () => {
  const view = await get();
  expect(view).toMatchObject({ day: '2027-01-04', minutesPerDay: 120 });
  expect(view.subjects.map((s) => [s.id, s.examDate, s.daysLeft])).toEqual([['statistica', null, null], ['fisica', null, null]]);
  expect(view.subjects.every((s) => s.items.length > 0 && s.notices.length > 0)).toBe(true);
});

test('si salva solo ciò che cambia: due schede non si cancellano le date a vicenda', async () => {
  expect((await put({ examDates: { statistica: '2027-01-20' } })).statusCode).toBe(200);
  expect((await put({ examDates: { fisica: '2027-01-25' } })).statusCode).toBe(200);
  expect((await put({ minutesPerDay: 90 })).statusCode).toBe(200);
  const view = await get();
  expect(view).toMatchObject({ minutesPerDay: 90, subjects: [{ examDate: '2027-01-20', daysLeft: 16 }, { examDate: '2027-01-25', daysLeft: 21 }] });
  const overview = (await app.inject('/api/subjects')).json() as SubjectOverview[];
  expect(overview.map((s) => s.examDate)).toEqual([null, '2027-01-20', '2027-01-25']);
  await put({ examDates: { statistica: null } });
  expect((await get()).subjects.map((s) => s.examDate)).toEqual([null, '2027-01-25']);
});

test.each([
  [{ examDates: { fisica: '2027-02-30' } }, 'data dell’esame di Fisica II'],
  [{ examDates: { statistica: '' } }, 'data dell’esame di Statistica'],
  [{ examDates: { statistica: '2027-01-20', fisica: 'domani' } }, 'Fisica II'],
  [{ examDates: { so: '2027-01-20' } }, 'so'],
  [{ minutesPerDay: 14 }, 'da 15 a 480'], [{ minutesPerDay: 481 }, 'da 15 a 480'], [{ minutesPerDay: 60.5 }, 'da 15 a 480'],
  [{}, 'data o minuti'], [{ altro: 1 }, 'altro'], [[], 'data o minuti'],
])('400 per %j, con un messaggio chiaro e senza salvare nulla', async (body, message) => {
  const r = await put(body);
  expect(r.statusCode).toBe(400);
  expect(r.json().error).toContain(message);
  expect((await get()).subjects.map((s) => s.examDate)).toEqual([null, null]);
  expect((await get()).minutesPerDay).toBe(120);
});

test('impostazioni ed elenco salvati illeggibili: si riparte dai valori iniziali', async () => {
  for (const { store } of subjects) store.setSetting('study', '{"examDate":');
  subjects[0]!.store.setSetting('today-minutes', 'molti');
  subjects[0]!.store.setSetting('today-day', '{"day":"2027-01-04"}');
  const view = await get();
  expect(view.minutesPerDay).toBe(120);
  expect(view.subjects[0]!.items.length).toBeGreaterThan(0);
});

test('una voce fatta dalla sua pagina è segnata alla richiesta dopo; due richieste danno lo stesso elenco', async () => {
  vi.setSystemTime(new Date('2027-01-02T09:00:00.000Z'));
  await studied();
  vi.setSystemTime(new Date(NOW));
  const before = await get();
  expect(await get()).toEqual(before);
  const item = before.subjects[1]!.items.find((i) => i.type === 'numeric')!;
  const id = item.type === 'numeric' ? item.module.slice('calc:'.length) : '';
  vi.setSystemTime(new Date('2027-01-04T10:00:00.000Z'));
  await app.inject({ method: 'POST', url: `/api/fisica/calc/${id}/check`, payload: { seed: 0, answers: { x: '2' } } });
  const after = await get();
  expect(after.subjects[1]!.items.filter((i) => i.done)).toEqual([{ ...item, done: true }]);
  expect(after.subjects[1]!.doneMinutes).toBe(15);
  expect(after.subjects[0]).toEqual(before.subjects[0]);
});

test('niente finisce nei progressi di Sistemi Operativi', async () => {
  await put({ minutesPerDay: 60, examDates: { fisica: '2027-01-25' } });
  await get();
  for (const key of ['study', 'plan-day', 'today-minutes', 'today-day']) expect(soStore.getSetting(key)).toBeNull();
});

test('Statistica: la prova consegnata segna la voce, quella in corso diventa «riprendila»', async () => {
  vi.setSystemTime(new Date('2027-01-02T09:00:00.000Z'));
  await studied();
  vi.setSystemTime(new Date(NOW));
  const [stat] = subjects;
  for (const e of ['e1', 'e2', 'e3', 'e4']) stat!.store.addAttempt({ kind: 'r', exerciseId: `2026-01-22-${e}`, chapter: 1, outcome: 'pass', durationMs: 0, at: '2026-12-30T10:00:00.000Z', simulationId: null });
  await put({ examDates: { statistica: '2027-01-12' } });
  const rehearsal = async () => (await get()).subjects.flatMap((s) => s.items.filter((i) => i.type === 'rehearsal'));
  expect(await rehearsal()).toMatchObject([{ title: expect.stringContaining('2026-06-25'), path: '/statistica/prove', minutes: 180 }]);
  const start = await app.inject({ method: 'POST', url: '/api/statistica/exams', payload: { kind: 'appello', key: '2026-06-25', durationMin: 180 } });
  expect(start.statusCode, start.body).toBeLessThan(300);
  const { id } = start.json().spec as { id: string };
  vi.setSystemTime(new Date('2027-01-04T10:00:00.000Z'));
  expect(await rehearsal()).toMatchObject([{ title: expect.stringMatching(/^Riprendi la prova: .*2026-06-25/), path: `/statistica/prove/${id}`, minutes: 120 }]);
  expect((await app.inject({ method: 'POST', url: `/api/statistica/exams/${id}/submit`, payload: { work: {} } })).statusCode).toBeLessThan(300);
  expect(await rehearsal()).toMatchObject([{ done: true }]);
  // La prossima è quella del 6 luglio, a 4 giorni.
  vi.setSystemTime(new Date('2027-01-08T09:00:00.000Z'));
  expect(await rehearsal()).toMatchObject([{ title: expect.stringContaining('2026-07-06') }]);
});

test('Fisica: le domande d’orale vere entrano nel piano e l’esito le segna', async () => {
  const fis = subjects[1]!;
  const [q] = fis.oral!.list();
  fis.store.setBox(`orale:${q!.id}`, { box: 1, lastReview: '2027-01-01T09:00:00.000Z' });
  const item = async () => (await get()).subjects[1]!.items.find((i) => i.type === 'oral');
  expect(await item()).toMatchObject({ id: q!.id, review: true, minutes: 5 });
  expect((await app.inject({ method: 'POST', url: `/api/fisica/oral/${q!.id}/outcome`, payload: { run: 'g', said: [], durationMs: 1 } })).statusCode).toBe(200);
  expect(await item()).toMatchObject({ id: q!.id, done: true });
});
