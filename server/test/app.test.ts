import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { buildApp } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { openStore } from '../src/store/db.ts';

let tmpDir: string;
beforeAll(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'so-app-'));
});
afterAll(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

test('host sempre 127.0.0.1, porta di default 5180', () => {
  expect(loadConfig({})).toMatchObject({ host: '127.0.0.1', port: 5180 });
  expect(loadConfig({ SO_HOST: '0.0.0.0', SO_PORT: '6000' })).toMatchObject({ host: '127.0.0.1', port: 6000 });
});

test('GET /api/health', async () => {
  const app = buildApp({ config: loadConfig({ SO_DATA_DIR: tmpDir }), store: openStore(':memory:') });
  const r = await app.inject('/api/health');
  expect(r.statusCode).toBe(200);
  expect(r.json()).toEqual({ ok: true });
});

test('rotta /api sconosciuta: 404 JSON; senza build web nessun fallback SPA', async () => {
  const app = buildApp({ config: { ...loadConfig({ SO_DATA_DIR: tmpDir }), webDist: path.join(tmpDir, 'nope') }, store: openStore(':memory:') });
  expect((await app.inject('/api/nope')).statusCode).toBe(404);
  expect((await app.inject('/teoria')).statusCode).toBe(404);
});

test('con build web: statico e fallback SPA su index.html (non per /api)', async () => {
  const dist = path.join(tmpDir, 'dist');
  fs.mkdirSync(dist);
  fs.writeFileSync(path.join(dist, 'index.html'), '<!doctype html><title>spa</title>');
  const app = buildApp({ config: { ...loadConfig({ SO_DATA_DIR: tmpDir }), webDist: dist }, store: openStore(':memory:') });
  const spa = await app.inject('/teoria');
  expect(spa.statusCode).toBe(200);
  expect(spa.body).toContain('<title>spa</title>');
  const api = await app.inject('/api/nope');
  expect(api.statusCode).toBe(404);
  expect(api.json()).toEqual({ error: 'non trovato' });
});

test('si risponde solo a chi chiama localhost o 127.0.0.1, su qualunque porta (DNS rebinding)', async () => {
  const dist = path.join(tmpDir, 'dist-host');
  fs.mkdirSync(dist);
  fs.writeFileSync(path.join(dist, 'index.html'), '<title>spa</title>');
  const app = buildApp({ config: { ...loadConfig({ SO_DATA_DIR: tmpDir }), webDist: dist }, store: openStore(':memory:') });
  const status = async (url: string, host: string) => (await app.inject({ url, headers: { host } })).statusCode;
  for (const host of ['localhost', 'localhost:5174', 'localhost:5621', '127.0.0.1:5173']) expect(await status('/api/health', host), host).toBe(200);
  for (const host of ['evil.com', 'evil.com:5173', 'localhost.evil.com:5173', '127.0.0.1.evil.com', '192.168.1.5:5173']) {
    for (const url of ['/api/health', '/api/nope', '/', '/teoria']) expect(await status(url, host), `${host} ${url}`).toBe(403);
  }
  const post = await app.inject({ method: 'POST', url: '/api/simulations', headers: { host: 'evil.com' }, payload: {} });
  expect(post.statusCode).toBe(403);
  expect(post.json()).toEqual({ error: 'Indirizzo non accettato: apri Studio Trainer da http://localhost:5180.' });
});

test('il server importa @so/shared sotto type stripping', () => {
  const out = execFileSync('node', ['-e', "import('@so/shared').then(m => console.log(m.CHAPTERS.length))"], {
    cwd: path.resolve(import.meta.dirname, '..'),
  }).toString();
  expect(out.trim()).toBe('13');
});
