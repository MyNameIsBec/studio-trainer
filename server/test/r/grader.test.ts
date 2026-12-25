import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

/** Una copia dell'esercizio di prova con `exercise.json` modificato. */
function variant(name: string, change: (ex: Record<string, unknown>) => void): string {
  const content = join(tmp, name);
  const dir = join(content, 'r/t-media');
  cpSync(join(FIXTURES, 'r/t-media'), dir, { recursive: true });
  const ex = JSON.parse(readFileSync(join(dir, 'exercise.json'), 'utf8')) as Record<string, unknown>;
  change(ex);
  writeFileSync(join(dir, 'exercise.json'), JSON.stringify(ex));
  return content;
}

test('R non trovato all’avvio: si cerca di nuovo alla prima richiesta', async () => {
  let calls = 0;
  const m = await createRModule(FIXTURES, executor, undefined, async () => (++calls === 1 ? null : { libs: [] }));
  expect(m.missingTools).toEqual(['r']);
  const [a] = await Promise.all([m.run('t-media', '1'), m.run('t-media', '2')]);
  expect(a!.error?.message ?? '').not.toContain('Manca R');
  expect(calls).toBe(2);
  expect(m.missingTools).toEqual([]);
  const never = await createRModule(FIXTURES, executor, undefined, async () => null);
  expect((await never.run('t-media', '1')).error?.message).toContain('Manca R');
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

  test('`missing` segna solo ciò di cui non c’è traccia', async () => {
    const missing = async (source: string) => (await grade(source)).checks.flatMap((c) => c.missing ?? []);
    expect(await missing('media <- 7 / 3')).toEqual(['quote']);
    // valore sbagliato, nome sbagliato, cancellato: restano errori, con il loro messaggio
    expect(await missing('media <- 1\nquote <- 2')).toEqual([]);
    expect(await missing('Media <- 7 / 3\nquote <- 2\nrm(quote)')).toEqual([]);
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
    expect(r.interrupted).toBe(true);
    expect(failed(r)).toEqual(['esecuzione', 'Quote', 'grafici']);
  }, 30_000);

  test('un errore vero non è un’interruzione, nemmeno se il codice ne imita il messaggio o chiama quit()', async () => {
    for (const end of ['stop("ahi")', 'stop("tempo scaduto: dopo 16 secondi")', 'quit()', 'quote <- 1']) {
      expect(await grade(`media <- 7 / 3\n${end}`), end).not.toHaveProperty('interrupted');
    }
  }, 30_000);

  test('R ucciso: resta ciò che c’era prima dell’istruzione fatale', async () => {
    const r = await grade('media <- 7 / 3; plot(1)\ntools::pskill(Sys.getpid(), 9)');
    expect(r).toMatchObject({ outcome: 'fail', interrupted: true });
    expect(failed(r)).toEqual(['esecuzione', 'Quote']);
    expect(r.checks[0]!.message).toMatch(/^Riga 2: R si è interrotto/);
    expect(r.checks[2]!.message).toContain('alla riga 2');
  });

  test('istruzione che non si lascia interrompere: tempo scaduto, ma gli oggetti restano', async () => {
    const r = await grade('media <- 7 / 3\nSys.sleep(60)\nquote <- c(1, 2, 4) / 7');
    expect(failed(r)).toEqual(['esecuzione', 'Quote', 'grafici']);
    expect(r.interrupted).toBe(true);
    expect(r.checks[0]!.message).toMatch(/^Riga 2: tempo scaduto/);
  }, 40_000);

  test('oggetto cancellato prima di un’istruzione che non finisce: non resta il valore vecchio', async () => {
    // tanti salvataggi pesanti: si supera il tempo concesso, e da lì in poi si salva di rado
    const source = ['quote <- rnorm(4.9e5)', 'media <- 7 / 3', ...Array<string>(150).fill('invisible(1)'), 'rm(media)', 'Sys.sleep(60)'].join('\n');
    const r = await grade(source);
    expect(r.checks[0]!.message).toContain('tempo scaduto');
    expect(r.checks[1]).toMatchObject({ passed: false, message: expect.stringContaining('poi cancellato') });
  }, 40_000);

  test('argomenti vuoti e istruzioni lunghissime: codice valido, con e senza funzioni vietate', async () => {
    const strict = await createRModule(variant('vuoti', (ex) => { ex.forbidden = ['t.test']; }), executor, install);
    const sum = Array<string>(1500).fill('1').join(' + ');
    for (const m of [mod, strict]) {
      for (const [code, stops] of [
        ['gr <- tapply(c(1, 2, 3), c("a", "b", "a"), )', false], [`s <- ${sum}`, false],
        ['sapply(1:3, )', true], ['apply(matrix(1:4, 2), 2, )', true],
      ] as const) {
        const r = await m.grade('t-media', `${solution}${code}\n`);
        expect(r.infrastructure, code.slice(0, 40)).toBeUndefined();
        expect(failed(r), code.slice(0, 40)).toEqual(stops ? ['esecuzione'] : []);
      }
    }
    // il ripiego non perde le chiamate vietate
    expect(failed(await strict.grade('t-media', `${solution}s <- ${sum}\nt.test(1:3)\ntapply(1:3, 1:3, )\n`))).toEqual(['funzioni vietate']);
  }, 120_000);

  test('oggetti troppo grandi, tutti insieme: lo si dice, e non si parla di tempo', async () => {
    const content = variant('grandi', (ex) => {
      ex.checks = ['a', 'b', 'c', 'd', 'e', 'f'].map((object) => ({ name: object, object, form: 'vettore' }));
    });
    writeFileSync(join(content, 'r/t-media/solution.R'), 'a <- b <- c <- d <- e <- f <- 1\n');
    const r = await (await createRModule(content, executor, install)).grade('t-media', 'for (n in letters[1:6]) assign(n, rnorm(4.5e5))');
    expect(r.checks[0]).toMatchObject({ passed: true });
    expect(r.checks[1]!.message).toContain('valori presenti');
    expect(r.checks[6]!.message).toBe('`f` è troppo grande per essere corretto');
  });

  test('funzioni vietate: contano le chiamate, non i commenti', async () => {
    const content = variant('vietate', (ex) => { ex.forbidden = ['t.test', 'var']; });
    writeFileSync(join(content, 'r/t-media/sbagliate/vietata.R'), `# fallisce: funzioni vietate\n${solution}stats::t.test(1:3)\n`);
    const m = await createRModule(content, executor, install);
    const ok = await m.grade('t-media', `# t.test(x) e var(x)\n${solution}variabile <- "t.test"\n`);
    expect(ok.outcome).toBe('pass');
    expect(ok.checks.map((c) => c.name)).toContain('funzioni vietate');
    const allowed = await m.grade('t-media', `${solution}r <- list(); r$t.test <- 1; r$t.test\nplot(1, main = "t.test")\nm <- quakes[, 1]\n`);
    expect(allowed.outcome).toBe('pass');
    for (const call of [
      'stats::t.test(1:3)', 'sapply(list(1:3), t.test)', 'if (FALSE) t.test(1:3)', 'do.call("t.test", list(1:3))', 'base::do.call(what = "t.test", list(1:3))',
      'match.fun("t.test")(1:3)', 'get("t.test")(1:3)', 'sapply(list(1:3), "t.test")', 'stats::"t.test"(1:3)', 'f <- function(x, g = t.test) g(x); quakes[, 1] |> f()',
    ]) {
      const r = await m.grade('t-media', `${solution}${call}\n`);
      expect(failed(r)).toEqual(['funzioni vietate']);
      expect(r.checks.at(-1)!.message).toContain('`t.test`');
    }
    // vale anche per il codice prima di un errore di sintassi, e se R viene ucciso
    expect(failed(await m.grade('t-media', `${solution}var(1:3)\nx <- 3 4\n`))).toEqual(['esecuzione', 'funzioni vietate']);
    expect(failed(await m.grade('t-media', `${solution}tools::pskill(Sys.getpid(), 9)\nvar(1:3)\n`))).toEqual(['esecuzione', 'funzioni vietate']);
    const verify = spawnSync(process.execPath, [join(REPO, 'scripts/verify-r.ts'), '--content', content], { encoding: 'utf8' });
    expect(verify.stdout).toContain('ok  t-media/sbagliate/vietata.R');
  }, 120_000);

  test('quit() in fondo: superato, con avviso', async () => {
    const r = await grade(`${solution}quit()\n`);
    expect(r.outcome).toBe('pass');
    expect(r.warnings.join()).toContain('quit()');
  });

  test('manca un pacchetto: guasto del computer solo se il codice lo usa, mai un fallimento', async () => {
    // R vero, ma senza la libreria in cui sta dplyr.
    const without = { libs: install!.libs.filter((l) => !existsSync(join(l, 'dplyr'))), missing: ['dplyr'] };
    const m = await createRModule(FIXTURES, executor, without);
    const used = await m.grade('t-media', `library(dplyr)\n${solution}`);
    expect(used).toMatchObject({ outcome: 'error', infrastructure: true, checks: [{ message: expect.stringMatching(/dplyr.*install\.packages\("dplyr"\)/) }] });
    expect((await m.grade('t-media', solution)).outcome).toBe('pass');
    expect(await m.grade('t-media', 'x <- 1')).toMatchObject({ outcome: 'fail' });
    expect((await m.run('t-media', 'library(dplyr)')).stdout).toMatch(/Manca il pacchetto R dplyr/);
    expect(m.view('t-media')!.missingPackages).toEqual(['dplyr']);
    expect(mod.view('t-media')).not.toHaveProperty('missingPackages');
    // Installato nel frattempo: non serve riavviare.
    let calls = 0;
    const later = await createRModule(FIXTURES, executor, undefined, async () => (++calls === 1 ? without : install));
    expect((await later.grade('t-media', `suppressMessages(library(dplyr))\n${solution}`)).outcome).toBe('pass');
    expect(later.view('t-media')).not.toHaveProperty('missingPackages');
  }, 60_000);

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

test('nessun oggetto salvato dopo un errore: sono tutti ancora da fare', async () => {
  // R finto: si ferma con un errore e non lascia oggetti.
  const fake = {
    ...executor,
    exec: async (_cmd: string, args: string[]) => {
      const [mode, root] = [args[2]!, args[3]!];
      writeFileSync(join(root, mode === 'esegui' ? 'run.json' : 'check.json'), JSON.stringify(mode === 'esegui'
        ? { error: { message: 'boh', line: 1 }, plots: 0 } : { answers: [{ results: null, forbidden: [] }] }));
      return { status: 'ok', exitCode: 0, signal: null, stdout: '', stderr: '', stdoutTruncated: false, stderrTruncated: false, durationMs: 1 };
    },
  } as unknown as typeof executor;
  const r = await (await createRModule(FIXTURES, fake, { libs: [] })).grade('t-media', 'x');
  expect(r.checks.flatMap((c) => c.missing ?? [])).toEqual(['media', 'quote']);
});
