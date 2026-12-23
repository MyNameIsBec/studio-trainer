import { readFileSync } from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { buildApp } from '../../src/app.ts';
import { loadConfig } from '../../src/config.ts';
import { createExecutor } from '../../src/runner/executor.ts';
import { detectSandbox } from '../../src/runner/sandbox.ts';
import { createScriptModule } from '../../src/script/module.ts';
import { openStore, type ProgressStore } from '../../src/store/db.ts';

const contentDir = join(import.meta.dirname, '../fixtures');
const solution = readFileSync(join(contentDir, 'scripts/t-eco/solution.sh'), 'utf8');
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

test('list: con e senza filtro kind', async () => {
  const all = (await app.inject('/api/exercises')).json();
  expect(all).toEqual([{ id: 't-eco', kind: 'script', title: 'Conta righe e copia', study: ['12.5'], chapter: 12, family: 'file' }]);
  expect((await app.inject('/api/exercises?kind=script')).json()).toHaveLength(1);
  expect((await app.inject('/api/exercises?kind=monitor')).json()).toEqual([]);
  expect((await app.inject('/api/exercises?kind=boh')).statusCode).toBe(400);
});

test('view: traccia, starter, link Obsidian; 404 se assente', async () => {
  const v = (await app.inject('/api/exercises/script/t-eco')).json();
  expect(v).toMatchObject({ id: 't-eco', language: 'bash', fileName: 'script.sh', chapter: 12 });
  expect(v.starter).toContain('TODO');
  expect(v.trace).toContain('righe: N');
  expect(v.source.link).toBe('obsidian://open?vault=AppuntiObsidian&file=Sistemi%20Operativi%2FTeoria%2F12%20-%20Linux%20Scripting');
  expect((await app.inject('/api/exercises/script/nope')).statusCode).toBe(404);
  expect((await app.inject('/api/exercises/program/t-eco')).statusCode).toBe(404);
});

test('grade registra un tentativo; solution', async () => {
  const g = await app.inject({ method: 'POST', url: '/api/exercises/script/t-eco/grade', payload: { source: solution } });
  expect(g.statusCode).toBe(200);
  expect(g.json().outcome).toBe('pass');
  expect(store.listAttempts({ kind: 'script' })[0]).toMatchObject({ exerciseId: 't-eco', outcome: 'pass', chapter: 12 });
  const s = (await app.inject('/api/exercises/script/t-eco/solution')).json();
  expect(s.code).toBe(solution);
  expect(s.notes).toEqual(['wc -l < file stampa solo il numero.']);
  expect(s.errata).toEqual([]);
});

test('grade: 404 se esercizio assente, 400 se body non valido, 413 oltre 200 KB', async () => {
  const url = '/api/exercises/script/nope/grade';
  expect((await app.inject({ method: 'POST', url, payload: { source: 'x' } })).statusCode).toBe(404);
  expect((await app.inject({ method: 'POST', url: '/api/exercises/script/t-eco/grade', payload: { nope: 1 } })).statusCode).toBe(400);
  const big = await app.inject({ method: 'POST', url: '/api/exercises/script/t-eco/grade', payload: { source: 'x'.repeat(200 * 1024 + 1) } });
  expect(big.statusCode).toBe(413);
  expect(store.listAttempts()).toHaveLength(0);
});
