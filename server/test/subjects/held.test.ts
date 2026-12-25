/** Gli appelli tenuti da parte come prove finali, con esercizi e note veri: né le tappe né l'elenco li propongono come gli altri. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { SUBJECTS, type ChapterPath, type ExerciseSummary, type LessonView, type RExamOverview } from '@so/shared';
import { buildApp } from '../../src/app.ts';
import { createCalcModule } from '../../src/calc/module.ts';
import { loadStatistica } from '../../src/calc/statistica/index.ts';
import { loadConfig } from '../../src/config.ts';
import { createExecutor } from '../../src/runner/executor.ts';
import { openStore, type ProgressStore } from '../../src/store/db.ts';
import { openRModules, openSubject, type SubjectContext } from '../../src/subjects/context.ts';

const executor = createExecutor({ bwrap: false, prlimit: false, systemdRun: false });
const HELD = ['2026-06-25', '2026-07-06'];
const isHeld = (id: string): boolean => HELD.includes(id.slice(0, 10));

let tmp: string;
let soStore: ProgressStore;
let statistica: SubjectContext;
let app: FastifyInstance;
beforeEach(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'so-parte-'));
  const config = { ...loadConfig({ SO_DATA_DIR: tmp }), webDist: path.join(tmp, 'nope') };
  const { modules } = await openRModules(path.join(config.contentDir, 'statistica'), executor, null);
  statistica = openSubject(config, SUBJECTS.statistica, modules, createCalcModule(loadStatistica(config.contentDir)));
  soStore = openStore(':memory:');
  app = buildApp({ config, store: soStore, subjects: [statistica] });
});
afterEach(async () => {
  await app.close();
  statistica.store.close();
  soStore.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});
const get = async <T>(url: string) => (await app.inject(url)).json() as T;
/** Ogni tappa di Statistica: "capitolo/sezione", quanti esercizi annuncia il percorso, la pratica. */
async function steps(): Promise<{ at: string; sezioni: string[]; count: number; practice: LessonView['practice'] }[]> {
  const found = [];
  for (const { chapter, steps: list } of await get<ChapterPath[]>('/api/statistica/study')) {
    for (const { sezione, sezioni, practice: count } of list) {
      const { practice } = await get<LessonView>(`/api/statistica/study/${chapter}/${sezione}`);
      found.push({ at: `${chapter}/${sezione}`, sezioni, count, practice });
    }
  }
  return found;
}
const start = async (key: string): Promise<string> =>
  ((await app.inject({ method: 'POST', url: '/api/statistica/exams', payload: { kind: 'appello', key, durationMin: 180 } })).json() as { spec: { id: string } }).spec.id;

test('tappe: un esercizio da parte c’è solo dove non c’è altra pratica, segnato e fuori dal conto', async () => {
  const all = await steps();
  expect(all.length).toBeGreaterThan(50);
  for (const { at, count, practice } of all) {
    for (const p of practice) expect(p.held === true, `${at} ${p.id}`).toBe(p.kind === 'r' && isHeld(p.id));
    if (practice.some((p) => p.held)) expect(practice.every((p) => p.held), at).toBe(true);
    expect(count, at).toBe(practice.filter((p) => !p.after && !p.held).length);
  }
  // Le tappe che li proponevano per primi.
  for (const sezione of ['2.21', '3.18', '3.19', '4.7', '5.8']) {
    const mine = all.find((s) => s.sezioni.includes(sezione))!;
    expect(mine.practice.filter((p) => !p.held && isHeld(p.id)), sezione).toEqual([]);
  }
});

test('la regola è quella delle prove: avviato l’appello torna fra gli altri, abbandonato resta da parte', async () => {
  const flagged = async () => [...new Set((await get<ExerciseSummary[]>('/api/statistica/exercises?kind=r')).filter((e) => e.held).map((e) => e.id.slice(0, 10)))];
  expect(await flagged()).toEqual(HELD);
  expect((await get<RExamOverview>('/api/statistica/exams')).held).toEqual(HELD);
  const id = await start(HELD[0]!);
  expect(await flagged()).toEqual([HELD[1]]);
  const offered = (await steps()).flatMap((s) => s.practice.filter((p) => !p.held).map((p) => p.id.slice(0, 10)));
  expect(offered).toContain(HELD[0]);
  expect(offered).not.toContain(HELD[1]);
  await app.inject({ method: 'DELETE', url: `/api/statistica/exams/${id}` });
  expect(await flagged()).toEqual(HELD);
});
