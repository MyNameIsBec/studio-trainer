import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { SUBJECTS } from '@so/shared';
import { buildApp } from '../../src/app.ts';
import { loadConfig, type Config } from '../../src/config.ts';
import { openStore } from '../../src/store/db.ts';
import { loadTheoryBank } from '../../src/theory/bank.ts';

let home: string;
beforeEach(() => { home = fs.mkdtempSync(path.join(os.tmpdir(), 'so-casa-')); vi.spyOn(os, 'homedir').mockReturnValue(home); });
afterEach(() => { vi.restoreAllMocks(); fs.rmSync(home, { recursive: true, force: true }); });

const REPO_CONTENT = path.join(import.meta.dirname, '../../../content');
const ask = async (config: Config, file: string) => {
  const app = buildApp({ config, store: openStore(':memory:'), bank: loadTheoryBank('') });
  const r = await app.inject({ url: `/api/note?file=${encodeURIComponent(file)}` });
  await app.close();
  return { status: r.statusCode, body: r.json() as Record<string, unknown> };
};

test('senza vault si usano le note incluse; con il vault, o con SO_VAULT_DIR, no', () => {
  expect(loadConfig({})).toMatchObject({ bundledNotes: true, vaultDir: path.join(REPO_CONTENT, 'note') });
  expect(loadConfig({ SO_VAULT_DIR: '/sbagliata' })).toMatchObject({ bundledNotes: false, vaultDir: '/sbagliata' });
  fs.mkdirSync(path.join(home, 'Documents/AppuntiObsidian'), { recursive: true });
  expect(loadConfig({})).toMatchObject({ bundledNotes: false, vaultDir: path.join(home, 'Documents/AppuntiObsidian') });
});

test('sono incluse tutte le note delle lezioni', () => {
  const notes = Object.values(SUBJECTS).flatMap((s) => [...s.chapters.map((c) => c.note), ...(s.lab ? [s.lab.note] : [])]);
  expect(notes.filter((n) => !fs.existsSync(path.join(REPO_CONTENT, 'note', n)))).toEqual([]);
});

test('una nota si chiede con il percorso o con il nome, con la sezione o senza', async () => {
  const config = loadConfig({});
  const byPath = await ask(config, 'Statistica/ANOVA con R');
  expect(byPath).toMatchObject({ status: 200, body: { vault: false, title: 'ANOVA con R', prefix: '/statistica' } });
  expect((await ask(config, 'ANOVA con R#5. Titolo')).body).toEqual(byPath.body);
  expect((await ask(config, 'Statistica/ANOVA con R.md')).body).toEqual(byPath.body);
});

test('fuori dalle note incluse non si legge niente', async () => {
  const config = loadConfig({});
  for (const f of ['', '../../package', '../statistica/ERRATA', '/etc/passwd', '..\\..\\README', 'Nota che non c’è']) {
    expect((await ask(config, f)).status).toBe(404);
  }
});

test('con il vault risponde che c’è: la nota si apre in Obsidian', async () => {
  expect((await ask(loadConfig({ SO_VAULT_DIR: home }), 'ANOVA con R')).body).toEqual({ vault: true });
});
