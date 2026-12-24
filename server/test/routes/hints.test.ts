import { readFileSync } from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { buildApp } from '../../src/app.ts';
import { loadConfig } from '../../src/config.ts';
import { createExecutor } from '../../src/runner/executor.ts';
import { detectSandbox } from '../../src/runner/sandbox.ts';
import { createScriptModule } from '../../src/script/module.ts';
import { openStore, type ProgressStore } from '../../src/store/db.ts';

const contentDir = join(import.meta.dirname, '../fixtures');
const hints = (JSON.parse(readFileSync(join(contentDir, 'scripts/t-eco/exercise.json'), 'utf8')) as { hints: string[] }).hints;
const executor = createExecutor(await detectSandbox());

let app: FastifyInstance;
let store: ProgressStore;
beforeEach(() => {
  store = openStore(':memory:');
  app = buildApp({
    config: loadConfig({ SO_DATA_DIR: os.tmpdir() }), store, executor,
    modules: [createScriptModule(contentDir, executor)],
  });
});
afterEach(async () => {
  await app.close();
  store.close();
});

const get = (url: string) => app.inject(url);

test('la vista dice quanti suggerimenti ci sono, non quali', async () => {
  const r = await get('/api/exercises/script/t-eco');
  expect(r.json()).toMatchObject({ hintCount: 3 });
  for (const h of hints) expect(r.body).not.toContain(h);
  expect(store.listHelp()).toEqual([]);
});

test('un suggerimento alla volta, e ognuno consegnato resta registrato', async () => {
  for (const n of [1, 2, 3]) {
    expect((await get(`/api/exercises/script/t-eco/hints/${n}`)).json()).toEqual({ n, text: hints[n - 1] });
  }
  const help = store.listHelp();
  expect(help.map((h) => [h.kind, h.exerciseId, h.what])).toEqual(Array.from({ length: 3 }, () => ['script', 't-eco', 'hint']));
  expect(Number.isNaN(Date.parse(help[0]!.at))).toBe(false);
});

test('fuori intervallo o esercizio inesistente: 404 senza registrare', async () => {
  for (const url of ['t-eco/hints/0', 't-eco/hints/4', 't-eco/hints/1.0', 't-eco/hints/x', 't-eco/hints/__proto__', 'nope/hints/1']) {
    expect((await get(`/api/exercises/script/${url}`)).statusCode, url).toBe(404);
  }
  expect((await get('/api/exercises/boh/t-eco/hints/1')).statusCode).toBe(404);
  expect(store.listHelp()).toEqual([]);
});

test('HEAD non consegna niente e non registra un aiuto', async () => {
  for (const url of ['/api/exercises/script/t-eco/hints/1', '/api/exercises/script/t-eco/solution']) {
    expect((await app.inject({ method: 'HEAD', url })).statusCode).toBe(404);
  }
  expect(store.listHelp()).toEqual([]);
});

test('la soluzione viene registrata, anche quando la mostra il report di una simulazione', async () => {
  expect((await get('/api/exercises/script/nope/solution')).statusCode).toBe(404);
  expect(store.listHelp()).toEqual([]);
  expect((await get('/api/exercises/script/t-eco/solution')).statusCode).toBe(200);
  const seen = expect.objectContaining({ kind: 'script', exerciseId: 't-eco', what: 'solution' });
  expect(store.listHelp()).toEqual([seen]);
  expect((await get('/api/exercises/script/t-eco/solution?da=report')).statusCode).toBe(200);
  expect(store.listHelp()).toEqual([seen, seen]);
});

describe('promemoria', () => {
  test('titolo e testo di ogni scheda', async () => {
    for (const key of ['bash', 'grep-awk', 'c-processi', 'c-pthread', 'java-monitor']) {
      const r = await get(`/api/promemoria/${key}`);
      expect(r.statusCode, key).toBe(200);
      const { title, markdown } = r.json() as { title: string; markdown: string };
      expect(title.length).toBeGreaterThan(3);
      expect(markdown).not.toContain(`# ${title}`);
      expect(markdown).toContain('```');
    }
  });

  test('chiave fuori elenco: 404, mai un percorso dal client', async () => {
    for (const key of ['boh', '..%2FERRATA', 'bash.md', 'constructor']) {
      expect((await get(`/api/promemoria/${key}`)).statusCode, key).toBe(404);
    }
  });
});

describe('contenuti veri', () => {
  let real: FastifyInstance;
  let realStore: ProgressStore;
  const content = join(import.meta.dirname, '../../../content');
  beforeAll(() => {
    realStore = openStore(':memory:');
    real = buildApp({ config: loadConfig({ SO_DATA_DIR: os.tmpdir() }), store: realStore, executor, modules: [createScriptModule(content, executor)] });
  });
  afterAll(async () => { await real.close(); realStore.close(); });

  test('lo scheletro di s24 non suggerisce pgrep né kill', async () => {
    const v = (await real.inject('/api/exercises/script/s24-termina-programma')).json() as { starter: string };
    expect(v.starter).not.toMatch(/pgrep|kill/);
  });
});
