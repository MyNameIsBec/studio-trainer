import { createHash } from 'node:crypto';
import { join } from 'node:path';
import Fastify from 'fastify';
import { expect, test } from 'vitest';
import { createRModule } from '../../src/r/module.ts';
import { registerRRunRoute } from '../../src/r/routes.ts';
import { detectR, runR, type RDeps } from '../../src/r/run.ts';
import { createExecutor } from '../../src/runner/executor.ts';
import { detectSandbox } from '../../src/runner/sandbox.ts';

const install = await detectR();
const deps: RDeps = { executor: createExecutor(await detectSandbox()), install };
const rTest = test.runIf(install !== null);
/** «|» segna dove comincia la selezione. */
const select = (file: string) => {
  const at = file.indexOf('|');
  return runR(file.slice(at + 1), deps, file.slice(0, at));
};
const hash = (plots: string[]) => plots.map((p) => createHash('md5').update(p).digest('hex'));

rTest('gli oggetti di prima ci sono; di uscita e avvisi si vedono solo quelli della selezione', async () => {
  const r = await select('x <- 1:4\nx\ncat("prima\\n"); message("nota")\nas.numeric("a")\nsink(); sink()\nprint("zitto")\n|mean(x)\nas.numeric("b")');
  expect(r).toMatchObject({ stdout: '[1] 2.5\n[1] NA\nWarning message:\nNAs introduced by coercion\n', plots: [] });
  expect(r.error).toBeUndefined();
  expect(r.beforeError).toBeUndefined();
  expect(r.skippedFrom).toBeUndefined();
});

rTest('selezione a metà di un’istruzione: la parte tagliata non si esegue, il resto sì', async () => {
  const cases: [string, string, number | undefined][] = [
    ['x <- c(1, 3)\na <- |mean(x)', '[1] 2\n', 2],
    // anche quando il pezzo prima della selezione, da solo, sarebbe codice valido
    ['x <- 5\nx <- 2 |+ 1\nx', '[1] 1\n[1] 5\n', 2],
    ['x <- 5\nx <- 1; y <- c(|x', '[1] 1\n', 2],
    ['x <- 5\nf <- function(a) {\n  a <- 9\n  |x', '[1] 5\n', 2],
    ['x <- 5\nz <- "testo |x', '[1] 5\n', 2],
    ['x <- 5\nx %|x', '[1] 5\n', 2],
    // qui invece l'istruzione prima è finita
    ['x <- 5 |# commento\nx', '[1] 5\n', undefined],
    ['x <- 5|\nx', '[1] 5\n', undefined],
    ['x <- 5; |x', '[1] 5\n', undefined],
    ['x <- 5 # vedi |x', '[1] 5\n', undefined],
    ['x <- 5\n  |x', '[1] 5\n', undefined],
  ];
  for (const [file, stdout, skipped] of cases) {
    const r = await select(file);
    expect(r.beforeError, file).toBeUndefined();
    expect(r.stdout, file).toBe(stdout);
    expect(r.skippedFrom, file).toBe(skipped);
  }
}, 60_000);

rTest('errore di sintassi vero prima della selezione: segnalato con la riga, il resto si esegue', async () => {
  const r = await select('x <- 1\ny <- 3 4\nz <- 7\n|x + z');
  expect(r.stdout).toBe('[1] 8\n');
  expect(r.error).toBeUndefined();
  expect(r.beforeError).toMatchObject({ line: 2, message: expect.stringContaining('errore di sintassi') });
  expect(r.beforeError!.stopped).toBeUndefined();
  const both = await select('x <- 1\ny <- )\na <- mean(|x)');
  expect(both.beforeError).toMatchObject({ line: 2 });
  expect(both.skippedFrom).toBe(3);
});

rTest('errore in esecuzione prima della selezione: si prosegue, e resta distinto da quello della selezione', async () => {
  const r = await select('x <- 1\nstop("ahi")\nmanca + 1\ny <- 2\n|x + y\nlog("a")\n');
  expect(r.stdout).toMatch(/^\[1\] 3\nError in log\("a"\)/);
  expect(r.beforeError).toEqual({ line: 2, message: 'Error: ahi', more: 1 });
  expect(r.error).toMatchObject({ line: 6, message: expect.stringContaining('non-numeric') });
});

rTest('errori della selezione: righe dell’editor, anche di sintassi e con CRLF', async () => {
  expect((await select('a <- 1\r\n\r\nb <- |mean(a)\r\nstop("x")')).error).toMatchObject({ line: 4 });
  expect((await select('a <- 1\n\n|b <- 2\nx <- 3 4\n')).error).toMatchObject({ line: 4, message: expect.stringContaining('sintassi') });
  expect((await select('a <- 1\n|b <- c(1,\n')).error).toMatchObject({ line: 2, message: expect.stringContaining('non finita') });
});

rTest('grafici: quello aperto prima si aggiorna, gli altri non tornano', async () => {
  const drawn = await select('hist(1:9)\nplot(1:3)\n|abline(h = 2)');
  expect(drawn.plots).toHaveLength(1);
  const whole = await runR('plot(1:3)\nabline(h = 2)', deps);
  expect(hash(drawn.plots)).toEqual(hash(whole.plots));
  for (const nothing of ['1 + 1', 'par(mfrow = c(1, 1))', 'dev.off()', '']) {
    expect((await select(`hist(1:9)\nplot(1:3)\n|${nothing}`)).plots, nothing).toEqual([]);
  }
  expect(hash((await select('hist(1:9)\n|plot(1:3)\nabline(h = 2)')).plots)).toEqual(hash(whole.plots));
  // aggiornato e subito chiuso, o seguito da un altro
  expect((await select('plot(1:3)\n|abline(h = 2); dev.off()')).plots).toHaveLength(1);
  expect((await select('plot(1:3)\n|{ abline(h = 2); plot(9) }')).plots).toHaveLength(2);
  expect((await select('par(mfrow = c(1, 2)); plot(1)\n|plot(2)')).plots).toHaveLength(1);
}, 60_000);

rTest('quit(), R ucciso e tempo scaduto prima della selezione: ci si ferma e lo si dice', async () => {
  const quit = await select('plot(1)\nquit()\n|cat("sel")');
  expect(quit).toMatchObject({ stdout: '', plots: [], beforeError: { line: 2, stopped: true, message: expect.stringContaining('quit()') } });
  const killed = await select('plot(1)\ntools::pskill(Sys.getpid(), 9)\n|cat("sel")');
  expect(killed).toMatchObject({ stdout: '', plots: [], beforeError: { line: 2, stopped: true, message: expect.stringContaining('interrotto') } });
  const slow = await select('stop("a")\nrepeat {}\n|cat("sel")');
  expect(slow).toMatchObject({ stdout: '', beforeError: { line: 2, stopped: true, message: expect.stringContaining('tempo scaduto') } });
  for (const r of [quit, killed, slow]) expect(r.error).toBeUndefined();
  expect((await select('x <- 1\n|quit()')).stdout).toContain('alla riga 2');
}, 60_000);

test('rotta: `before` con `code` o `source`, limite sulla somma', async () => {
  const module = await createRModule(join(import.meta.dirname, '../fixtures'), deps.executor, install);
  const app = Fastify();
  registerRRunRoute(app, { module });
  const post = (payload: object) => app.inject({ method: 'POST', url: '/api/exercises/r/t-media/run', payload });
  try {
    if (install) {
      expect((await post({ before: 'x <- 2\n', code: 'x' })).json()).toMatchObject({ stdout: '[1] 2\n', plots: [] });
      expect((await post({ before: 'x <- 2\n', source: 'x' })).json().stdout).toBe('[1] 2\n');
      expect((await post({ code: '1' })).json().stdout).toBe('[1] 1\n');
    }
    const half = `#${'x'.repeat(110 * 1024)}`;
    expect((await post({ before: half, code: half })).statusCode).toBe(413);
    for (const bad of [{ before: 'x' }, { source: '1', code: '1' }, { code: '1', before: 3 }]) expect((await post(bad)).statusCode).toBe(400);
  } finally {
    await app.close();
  }
});
