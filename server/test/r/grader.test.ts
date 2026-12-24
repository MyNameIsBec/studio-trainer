import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import { join } from 'node:path';
import Fastify from 'fastify';
import { afterAll, describe, expect, test } from 'vitest';
import { registerExerciseRoutes } from '../../src/exercises/routes.ts';
import { createRModule } from '../../src/r/module.ts';
import { registerRRunRoute } from '../../src/r/routes.ts';
import { detectR } from '../../src/r/run.ts';
import { createExecutor } from '../../src/runner/executor.ts';
import { detectSandbox } from '../../src/runner/sandbox.ts';
import { openStore } from '../../src/store/db.ts';

const FIXTURES = join(import.meta.dirname, '../fixtures');
const REPO = join(import.meta.dirname, '../../..');
const executor = createExecutor(await detectSandbox());
const install = await detectR();
const mod = await createRModule(FIXTURES, executor, install);
const solution = readFileSync(join(FIXTURES, 'r/t-media/solution.R'), 'utf8');
const tmp = mkdtempSync(join(os.tmpdir(), 'so-r-test-'));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const grade = (source: string) => mod.grade('t-media', source);
const failed = (r: Awaited<ReturnType<typeof grade>>) => r.checks.filter((c) => !c.passed).map((c) => c.name);

test('vista senza soluzione; soluzione con il commento; suggerimenti', () => {
  const v = mod.view('t-media')!;
  expect(v).toMatchObject({ kind: 'r', language: 'r', fileName: 'script.R', exam: 'Prova', hintCount: 3, starter: '# x <- c(1, 2, 4)\n' });
  expect(JSON.stringify(v)).not.toContain('mean(');
  expect(mod.solution('t-media')).toMatchObject({ code: solution, commento: 'La media è 2,33.\n' });
  expect(mod.hint('t-media', 3)).toContain('mean');
  expect(mod.view('nope')).toBeNull();
});

test('esercizi malformati: errore al caricamento, con il percorso', async () => {
  const broken = (name: string, change: (dir: string) => void) => {
    const content = join(tmp, name);
    cpSync(join(FIXTURES, 'r/t-media'), join(content, 'r/t-media'), { recursive: true });
    change(join(content, 'r/t-media'));
    return createRModule(content, executor, install);
  };
  const edit = (from: string, to: string) => (dir: string) => writeFileSync(join(dir, 'exercise.json'), readFileSync(join(dir, 'exercise.json'), 'utf8').replace(from, to));
  await expect(broken('manca', (dir) => rmSync(join(dir, 'commento.md')))).rejects.toThrow('manca commento.md');
  await expect(broken('campo', edit('"accept"', '"acept"'))).rejects.toThrow('acept');
  await expect(broken('nome', edit('"Quote"', '"Media"'))).rejects.toThrow('stesso nome');
  expect((await createRModule(join(tmp, 'vuota'), executor, install)).list()).toEqual([]);
});

test('senza R: guasto, non un tentativo', async () => {
  const none = await createRModule(FIXTURES, executor, null);
  expect(none.missingTools).toEqual(['r']);
  expect(await none.grade('t-media', solution)).toMatchObject({ outcome: 'error', infrastructure: true });
});

describe.runIf(install !== null)('correzione', () => {
  test('soluzione, anche con BOM e CRLF', async () => {
    const r = await grade(`﻿${solution.replaceAll('\n', '\r\n')}`);
    expect(r).toMatchObject({ outcome: 'pass', kind: 'r', exerciseId: 't-media' });
    expect(r.notices).toHaveLength(2);
    expect(r.checks.map((c) => c.name)).toEqual(['esecuzione', 'Media', 'Quote', 'grafici']);
    expect(r.plots).toHaveLength(1);
  });

  test('errore a metà: ciò che precede è corretto', async () => {
    const r = await grade('media <- 7 / 3\nstop("ahi")\nquote <- c(1, 2, 4) / 7');
    expect(r.outcome).toBe('fail');
    expect(r.infrastructure).toBeUndefined();
    expect(failed(r)).toEqual(['esecuzione', 'Quote', 'grafici']);
    expect(r.checks[0]!.message).toBe('Riga 2: Error: ahi');
    expect(r.checks.find((c) => c.name === 'Quote')!.message).toContain('alla riga 2');
  });

  test('ciclo infinito: gli oggetti già creati contano', async () => {
    const r = await grade('media <- 7 / 3\nrepeat {}');
    expect(failed(r)).toEqual(['esecuzione', 'Quote', 'grafici']);
  }, 30_000);

  test('R ucciso: tutto non disponibile, ma non è un guasto', async () => {
    const r = await grade('media <- 7 / 3\ntools::pskill(Sys.getpid(), 9)');
    expect(r).toMatchObject({ outcome: 'fail' });
    expect(failed(r)).toEqual(['esecuzione', 'Media', 'Quote', 'grafici']);
  });

  test('quit() in fondo: superato, con avviso', async () => {
    const r = await grade(`${solution}quit()\n`);
    expect(r.outcome).toBe('pass');
    expect(r.warnings.join()).toContain('quit()');
  });

  test('oggetto cancellato, nome quasi giusto, atteso e ottenuto', async () => {
    const r = await grade('media <- 2\nrm(list = ls())\nQuote <- 1; plot(1)');
    expect(r.checks[1]!.message).toContain('poi cancellato');
    expect(r.checks[2]!.message).toContain('hai creato `Quote`');
    expect((await grade('media <- 2')).checks[1]).toMatchObject({ passed: false, expected: '2.33333', actual: '2' });
  });

  test('il codice dello studente non altera il correttore', async () => {
    const r = await grade([
      'compare_object <- function(...) list(passed = TRUE, message = "ok"); same_number <- function(...) TRUE',
      'assign("get", function(...) 7, envir = globalenv()); mean <- function(...) 0; print.numeric <- function(x) stop("no")',
      'invisible(lapply(list.files("..", "[.](R|json)$", full.names = TRUE), function(f) cat("broken <- 1", file = f)))',
      'media <- structure(1, class = "sempre_giusto"); "==.sempre_giusto" <- function(...) TRUE; quote <- 1',
    ].join('\n'));
    expect(r.infrastructure).toBeUndefined();
    expect(failed(r)).toEqual(expect.arrayContaining(['Media', 'Quote']));
  });

  test('nomi di R ridefiniti ma valori giusti: superato', async () => {
    const r = await grade(`get <- max <- list <- lapply <- function(...) 7\n${solution}`);
    expect(r).toMatchObject({ outcome: 'pass' });
  });

  test('soluzione o alternativa difettosa: guasto dell’esercizio, non dello studente', async () => {
    const content = join(tmp, 'difettoso');
    cpSync(join(FIXTURES, 'r/t-media'), join(content, 'r/t-media'), { recursive: true });
    const file = join(content, 'r/t-media/exercise.json');
    writeFileSync(file, readFileSync(file, 'utf8').replace('100 * quote', '100 * boh'));
    const r = await (await createRModule(content, executor, install)).grade('t-media', solution);
    expect(r).toMatchObject({ outcome: 'error', infrastructure: true });
    expect(r.checks.at(-1)!.message).toContain('100 * boh');
  });

  test('rotte: Esegui non registra tentativi, Correggi sì', async () => {
    const store = openStore(':memory:');
    const app = Fastify();
    registerExerciseRoutes(app, [mod], store);
    registerRRunRoute(app, { module: mod });
    registerRRunRoute(app, { module: mod, prefix: '/api/statistica' });
    const post = (url: string, payload: object) => app.inject({ method: 'POST', url, payload });
    try {
      const run = await post('/api/exercises/r/t-media/run', { source: '1 + 1' });
      expect(run.json()).toMatchObject({ stdout: '[1] 2\n', plots: [] });
      expect((await post('/api/statistica/exercises/r/t-media/run', { source: 'x' })).json().error.line).toBe(1);
      expect((await post('/api/exercises/r/nope/run', { source: '1' })).statusCode).toBe(404);
      expect((await post('/api/exercises/r/t-media/run', {})).statusCode).toBe(400);
      expect((await post('/api/exercises/r/t-media/run', { source: 'x'.repeat(200 * 1024 + 1) })).statusCode).toBe(413);
      expect(store.listAttempts()).toEqual([]);
      expect((await post('/api/exercises/r/t-media/grade', { source: solution })).json().outcome).toBe('pass');
      expect(store.listAttempts()).toMatchObject([{ kind: 'r', exerciseId: 't-media', outcome: 'pass', chapter: 1 }]);
      expect((await app.inject('/api/exercises?kind=r')).json()).toHaveLength(1);
    } finally {
      await app.close();
      store.close();
    }
  });

  test('verify-r.ts: passa sugli esercizi sani, trova quelli difettosi', () => {
    const verify = (content: string) => spawnSync(process.execPath, [join(REPO, 'scripts/verify-r.ts'), '--content', content], { encoding: 'utf8' });
    expect(verify(FIXTURES)).toMatchObject({ status: 0 });
    const content = join(tmp, 'verifica');
    const dir = join(content, 'r/t-media');
    cpSync(join(FIXTURES, 'r/t-media'), dir, { recursive: true });
    writeFileSync(join(dir, 'corrette/valori.R'), 'media <- 0; quote <- c(1, 2, 4) / 7; plot(1)\n');
    writeFileSync(join(dir, 'sbagliate/mediana.R'), '# fallisce: quote\nmedia <- 2; quote <- c(1, 2, 4) / 7; plot(1)\n');
    writeFileSync(join(dir, 'starter.R'), solution);
    const r = verify(content);
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('corrette/valori.R: doveva passare');
    expect(r.stdout).toContain('sbagliate/mediana.R: dovevano fallire: quote; sono falliti: media');
    expect(r.stdout).toContain('starter.R: doveva fallire');
  }, 60_000);
});
