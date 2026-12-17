import os from 'node:os';
import { afterEach, beforeEach, expect, test } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../src/app.ts';
import { loadConfig } from '../../src/config.ts';
import { openStore, type ProgressStore } from '../../src/store/db.ts';

let app: FastifyInstance;
let store: ProgressStore;
beforeEach(() => {
  store = openStore(':memory:');
  app = buildApp({ config: loadConfig({ SO_DATA_DIR: os.tmpdir() }), store });
});
afterEach(async () => {
  await app.close();
  store.close();
});

const post = (payload: unknown) => app.inject({ method: 'POST', url: '/api/attempts', payload: payload as object });
const good = { kind: 'numeric', exerciseId: 'scheduling', chapter: 13, outcome: 'pass', durationMs: 5000, simulationId: null };

test('POST /api/attempts valida e salva, at messo dal server', async () => {
  const ok = await post(good);
  expect(ok.statusCode).toBe(201);
  expect(ok.json()).toEqual({ ok: true });
  const saved = store.listAttempts();
  expect(saved).toHaveLength(1);
  expect(saved[0]).toMatchObject({ exerciseId: 'scheduling', chapter: 13, outcome: 'pass' });
  expect(Number.isNaN(Date.parse(saved[0].at))).toBe(false);
});

test('at inviato dal client viene ignorato', async () => {
  await post({ ...good, at: '1999-01-01T00:00:00Z' });
  expect(store.listAttempts()[0].at).not.toBe('1999-01-01T00:00:00Z');
});

test('400 per chapter o outcome non validi, o campi mancanti', async () => {
  expect((await post({ ...good, chapter: 14 })).statusCode).toBe(400);
  expect((await post({ ...good, chapter: 0 })).statusCode).toBe(400);
  expect((await post({ ...good, outcome: 'boh' })).statusCode).toBe(400);
  expect((await post({ ...good, kind: 'altro' })).statusCode).toBe(400);
  expect((await post({ kind: 'numeric' })).statusCode).toBe(400);
  expect(store.listAttempts()).toHaveLength(0);
});
