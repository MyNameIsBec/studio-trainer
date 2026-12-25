/** Un archivio guasto toglie solo la sua materia; «Oggi», che tiene i suoi dati in quello di Statistica, lo dice. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { SUBJECTS, type SubjectId, type SubjectOverview, type TodayView } from '@so/shared';
import { buildApp } from '../../src/app.ts';
import { loadConfig, type Config } from '../../src/config.ts';
import { openStore } from '../../src/store/db.ts';
import { isUnavailable, openSubjectIfSound, progressFile, type SubjectContext, type UnavailableSubject } from '../../src/subjects/context.ts';

let tmp: string;
let config: Config;
let subjects: (SubjectContext | UnavailableSubject)[];
let app: FastifyInstance | undefined;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'so-guasto-'));
  config = { ...loadConfig({ SO_DATA_DIR: tmp }), webDist: path.join(tmp, 'nope') };
});
afterEach(async () => {
  await app?.close();
  for (const s of subjects) if (!isUnavailable(s)) s.store.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});
function mount(broken?: 'statistica' | 'fisica'): string {
  const file = progressFile(config, broken ?? 'statistica');
  if (broken) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, 'guasto '.repeat(900));
  }
  subjects = [openSubjectIfSound(config, SUBJECTS.statistica), openSubjectIfSound(config, SUBJECTS.fisica)];
  app = buildApp({ config, store: openStore(':memory:'), subjects });
  return file;
}
const get = async <T>(url: string) => (await app!.inject(url)).json() as T;
const overview = async (id: SubjectId) => (await get<SubjectOverview[]>('/api/subjects')).find((s) => s.id === id)!;

test.each(['statistica', 'fisica'] as const)('%s guasta: le altre rispondono, ogni suo indirizzo dice perché', async (broken) => {
  const file = mount(broken);
  const other = broken === 'statistica' ? 'fisica' : 'statistica';
  expect((await overview(broken)).unavailable).toContain(file);
  expect(await overview('so')).not.toHaveProperty('unavailable');
  expect(await overview(other)).not.toHaveProperty('unavailable');
  for (const url of ['study', 'study/1/1.1', 'progress/summary', 'theory/chapters', 'exercises?kind=r', 'exams', 'calc', 'oral']) {
    const r = await app!.inject(`/api/${broken}/${url}`);
    expect(r.statusCode, url).toBe(503);
    expect(r.json().error, url).toContain(file);
  }
  expect((await app!.inject({ method: 'POST', url: `/api/${broken}/attempts`, payload: {} })).statusCode).toBe(503);
  expect((await app!.inject(`/api/${other}/study`)).statusCode).toBe(200);
  expect(fs.readFileSync(file, 'utf8')).toBe('guasto '.repeat(900));
});

test('Statistica guasta: «Oggi» lo dice e non scrive nell’archivio di Fisica', async () => {
  mount('statistica');
  const r = await app!.inject('/api/today');
  expect(r.statusCode).toBe(503);
  expect(r.json().error).toMatch(/«Oggi» non è disponibile.*Statistica/);
  expect((await app!.inject({ method: 'PUT', url: '/api/today/settings', payload: { minutesPerDay: 60 } })).statusCode).toBe(503);
  const [, fisica] = subjects as [UnavailableSubject, SubjectContext];
  for (const key of ['today-minutes', 'today-day']) expect(fisica.store.getSetting(key)).toBeNull();
});

test('Fisica guasta: «Oggi» continua con la sola Statistica; riparata, torna nello stesso giorno', async () => {
  const file = mount('fisica');
  expect((await get<TodayView>('/api/today')).subjects.map((s) => s.id)).toEqual(['statistica']);
  await app!.close();
  for (const s of subjects) if (!isUnavailable(s)) s.store.close();
  fs.renameSync(file, `${file}.guasto`);
  mount();
  expect((await get<TodayView>('/api/today')).subjects.map((s) => s.id)).toEqual(['statistica', 'fisica']);
  expect(await overview('fisica')).not.toHaveProperty('unavailable');
});
