/** Il calcolo montato in una materia: rotte, panoramica, tappe e progressi. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { SUBJECTS, type CalcExercise, type LessonView, type ProgressSummary, type SubjectOverview } from '@so/shared';
import { buildApp } from '../../src/app.ts';
import { FISICA } from '../../src/calc/fisica/index.ts';
import { createCalcModule } from '../../src/calc/module.ts';
import { loadStatistica } from '../../src/calc/statistica/index.ts';
import { loadConfig, type Config } from '../../src/config.ts';
import { openStore, type ProgressStore } from '../../src/store/db.ts';
import { openSubject, type SubjectContext } from '../../src/subjects/context.ts';
import { loadTheoryBank } from '../../src/theory/bank.ts';

const exercise = (id: string, title: string, study: string[]): CalcExercise => ({
  id, title, chapter: 3, study, source: { note: 'Nota', section: 'Esercizio' },
  instance: () => ({ text: 'Dati', parts: [{ id: 'f', label: 'Quota', value: 2, unit: '' }], steps: ['passo'] }),
});
const EXERCISES = [exercise('energia', 'Energia in un condensatore', ['3.5']), exercise('dielettrico', 'Dielettrico inserito', ['3.6', '3.5'])];
const words = (n: number) => Array.from({ length: n }, (_, i) => `parola${i}`).join(' ');

let tmp: string;
let config: Config;
let soStore: ProgressStore;
let subjects: SubjectContext[];
let app: FastifyInstance;

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'so-calc-'));
  config = { ...loadConfig({ SO_DATA_DIR: path.join(tmp, 'data'), SO_CONTENT_DIR: path.join(tmp, 'content'), SO_VAULT_DIR: path.join(tmp, 'vault') }), webDist: path.join(tmp, 'nope') };
  const note = path.join(config.vaultDir, SUBJECTS.fisica.chapters[2]!.note);
  fs.mkdirSync(path.dirname(note), { recursive: true });
  fs.writeFileSync(note, `# Gauss\n\n## 5. Energia\n\n${words(50)}\n\n## 6. Dielettrici\n\n${words(50)}\n`);
  soStore = openStore(':memory:');
  subjects = [
    openSubject(config, SUBJECTS.statistica, [], createCalcModule([])),
    openSubject(config, SUBJECTS.fisica, [], createCalcModule(EXERCISES)),
  ];
  app = buildApp({ config, store: soStore, bank: loadTheoryBank(''), modules: [], subjects });
});
afterEach(async () => {
  await app.close();
  for (const s of subjects) s.store.close();
  soStore.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});

const get = async <T = unknown>(url: string) => (await app.inject(url)).json() as T;
/** Come fa la pagina: `record` è falso quando quei dati (quel seme) sono già stati corretti una volta. */
const answer = (id: string, value: string, seed = 0, record = true) =>
  app.inject({ method: 'POST', url: `/api/fisica/calc/${id}/check`, payload: { seed, record, answers: { f: value } } });
const overview = async (id: string) => (await get<SubjectOverview[]>('/api/subjects')).find((s) => s.id === id)!;
const lesson = (sezione: string) => get<LessonView>(`/api/fisica/study/3/${sezione}`);
const stepCounts = async () => (await get<{ chapter: number; steps: { sezione: string; practice: number }[] }[]>('/api/fisica/study'))[2]!.steps.map((s) => [s.sezione, s.practice]);

test('rotte del calcolo sotto la materia; Sistemi Operativi non ne ha', async () => {
  expect(await get('/api/fisica/calc')).toMatchObject([{ id: 'energia' }, { id: 'dielettrico' }]);
  expect(await get('/api/statistica/calc')).toEqual([]);
  expect((await app.inject('/api/calc')).statusCode).toBe(404);
});

test('panoramica: gli esercizi di calcolo contano come esercizi', async () => {
  const fisica = await overview('fisica');
  expect(fisica).toMatchObject({ calc: true, exercises: true });
  expect(fisica.missing).not.toContain('Non ci sono ancora esercizi.');
  expect(await overview('statistica')).toMatchObject({ calc: false, exercises: false, missing: expect.arrayContaining(['Non ci sono ancora esercizi.']) });
  expect(await overview('so')).toMatchObject({ calc: false });
});

test('la tappa mostra gli esercizi che la citano, segna i superati e l’indice li conta', async () => {
  // Il dielettrico cita anche la 3.6, che viene dopo: alla 3.5 è «più avanti».
  expect((await lesson('3.5')).practice).toEqual([
    expect.objectContaining({ id: 'energia', kind: 'calc', passed: false, after: null }),
    expect.objectContaining({ id: 'dielettrico', kind: 'calc', passed: false, after: { chapter: 3, sezione: '3.6' } }),
  ]);
  expect(await stepCounts()).toEqual([['3.5', 1], ['3.6', 1]]);
  await answer('energia', '7');
  expect((await lesson('3.5')).practice[0]).toMatchObject({ id: 'energia', passed: false });
  // Corretto con gli stessi dati: non conta. Con dati nuovi sì.
  await answer('energia', '2', 0, false);
  expect((await lesson('3.5')).practice[0]).toMatchObject({ id: 'energia', passed: false });
  await answer('energia', '2', 5);
  expect((await lesson('3.5')).practice[0]).toMatchObject({ id: 'energia', passed: true });
});

test('progressi: titolo dell’esercizio fra i più sbagliati e conto nel capitolo', async () => {
  await answer('energia', '7');
  await answer('energia', '2', 0, false);
  await answer('energia', '2', 5);
  const s = await get<ProgressSummary>('/api/fisica/progress/summary');
  expect(s.mostFailed).toEqual([{ kind: 'numeric', exerciseId: 'calc:energia', title: 'Energia in un condensatore', fails: 1, attempts: 2, recovered: true }]);
  expect(s.byChapter[2]).toMatchObject({ attempts: 2, passed: 1 });
  expect((await get<ProgressSummary>('/api/progress/summary')).byChapter.every((c) => c.attempts === 0)).toBe(true);
});

test('un esercizio di calcolo tolto non compare fra i più sbagliati', async () => {
  subjects[1]!.store.addAttempt({ kind: 'numeric', exerciseId: 'calc:sparito', chapter: 3, outcome: 'fail', durationMs: 0, at: new Date().toISOString(), simulationId: null });
  expect((await get<ProgressSummary>('/api/fisica/progress/summary')).mostFailed).toEqual([]);
});

/** Con le note vere: ogni esercizio si raggiunge studiando. */
const real = loadConfig({});
const realNotes = [SUBJECTS.fisica, SUBJECTS.statistica].every((s) => fs.existsSync(path.join(real.vaultDir, s.chapters[0]!.note)));
test.skipIf(!realNotes).each([
  ['fisica', FISICA], ['statistica', loadStatistica(real.contentDir)],
] as const)('note vere: ogni esercizio di %s è pronto in una tappa e una sola', async (id, exercises) => {
  const subject = openSubject({ ...config, vaultDir: real.vaultDir, dataDir: path.join(tmp, 'vere') }, SUBJECTS[id], [], createCalcModule([...exercises]));
  const other = buildApp({ config: { ...config, vaultDir: real.vaultDir }, store: soStore, subjects: [subject] });
  const paths = (await other.inject(`/api/${id}/study`)).json() as { chapter: number; steps: { sezione: string; practice: number }[] }[];
  const ready: string[] = [];
  const cited = new Set<string>();
  for (const { chapter, steps } of paths) {
    for (const { sezione, practice } of steps) {
      const view = (await other.inject(`/api/${id}/study/${chapter}/${sezione}`)).json() as LessonView;
      for (const p of view.practice) for (const s of view.sezioni) if (p.study!.includes(s)) cited.add(`${p.id} ${s}`);
      const now = view.practice.filter((p) => !p.after);
      expect(now.length, `${chapter}/${sezione}`).toBe(practice);
      ready.push(...now.map((p) => p.id));
    }
  }
  expect(ready.sort()).toEqual(exercises.map((e) => e.id).sort());
  // Nessun riferimento a sezioni che le note non hanno.
  expect([...cited].sort()).toEqual(exercises.flatMap((e) => e.study.map((s) => `${e.id} ${s}`)).sort());
  await other.close();
  subject.store.close();
});
