import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test, vi } from 'vitest';
import { executeR, detectR, NEEDED_PACKAGES, packagesUsed, runR, type RDeps } from '../../src/r/run.ts';
import { createExecutor } from '../../src/runner/executor.ts';
import { detectSandbox } from '../../src/runner/sandbox.ts';

const caps = await detectSandbox();
const install = await detectR();
const deps: RDeps = { executor: createExecutor(caps), install };
const run = (source: string) => runR(source, deps);
const rTest = test.runIf(install !== null);

rTest('console: i valori di primo livello si stampano, gli altri no, avvisi al loro posto', async () => {
  const r = await run('x <- 1:3\nx\nmean(x)\ninvisible(5)\nas.numeric("a")\ncat("fine\\n")');
  expect(r.error).toBeUndefined();
  expect(r.stdout).toBe('[1] 1 2 3\n[1] 2\n[1] NA\nWarning message:\nNAs introduced by coercion\nfine\n');
  expect(r.plots).toEqual([]);
});

rTest('errore a metà: riga, messaggio e uscita precedente', async () => {
  const r = await run('cat("prima\\n")\nf <- function(x) {\n  log(x)\n}\nf("a")\ncat("dopo\\n")');
  expect(r.error).toEqual({ line: 5, message: 'Error in log(x) : non-numeric argument to mathematical function' });
  expect(r.stdout).toContain('prima\n');
  expect(r.stdout).not.toContain('dopo');
  expect((await run('y <- 1\nnonesiste + y')).error).toEqual({ line: 2, message: "Error: object 'nonesiste' not found" });
});

rTest('errore di sintassi: ciò che precede viene eseguito, come in console', async () => {
  const r = await run('cat("prima\\n")\nx <- 3 4\ncat("dopo\\n")');
  expect(r.error).toMatchObject({ line: 2, message: expect.stringContaining('errore di sintassi: unexpected numeric constant') });
  expect(r.stdout).toContain('prima\n');
  expect(r.stdout).not.toContain('dopo');
});

rTest('parentesi mai chiusa: la riga è quella in cui parte l’istruzione', async () => {
  const r = await run('a <- 1\n\n# commento\nb <- mean(c(1, 2)\nd <- 3\n');
  expect(r.error).toMatchObject({ line: 5, message: expect.stringContaining('parte dalla riga 4') });
  expect((await run('a <- 1\n\nb <- mean(c(1, 2)\n')).error).toMatchObject({ line: 3, message: expect.stringContaining('istruzione non finita') });
  expect((await run('a <- 1\nb <- "ciao\nd <- 3\n')).error).toMatchObject({ line: 2, message: expect.stringContaining('istruzione non finita') });
});

rTest('librerie dell’utente, UTF-8, niente rete', async () => {
  const r = await run([
    'suppressMessages({library(MASS); library(dplyr); library(labstatR); library(moments)})', 'cat("perché è così: β\\n")', 'nchar("è")',
    'try(readLines(url("http://1.1.1.1")), silent = TRUE) |> inherits("try-error")',
  ].join('\n'));
  expect(r.error).toBeUndefined();
  expect(r.stdout).toContain('perché è così: β\n[1] 1\n');
  if (caps.bwrap) expect(r.stdout).toContain('[1] TRUE\n');
});

rTest('grafici: PNG anche senza dev.off(), dopo dev.off() e con par(mfrow)', async () => {
  const src = 'par(mfrow = c(1, 2))\nhist(1:9)\nboxplot(1:9)\ndev.off()\nx11()\nplot(1:3)\nlibrary(ggplot2)\nggplot(quakes, aes(mag)) + geom_histogram(bins = 9)';
  const r = await executeR(src, [], deps);
  expect(r.error).toBeUndefined();
  expect(r.plots).toHaveLength(3);
  expect(new Set(r.plots).size).toBe(3);
  for (const p of r.plots) expect(p).toMatch(/^data:image\/png;base64,iVBOR/);
  expect(r.plotCount).toBe(4);
});

rTest('troppi grafici: il codice si ferma, si vedono i primi', async () => {
  const r = await run('for (i in 1:1000) plot(i)');
  expect(r.error?.message).toContain('troppi grafici');
  expect(r.plots).toHaveLength(12);
  expect(r.stdout).toContain('[Si vedono solo le prime 12 immagini su 51]');
});

rTest('pairs(): molti riquadri in una sola immagine non sono troppi grafici', async () => {
  const r = await executeR('library(MASS)\npairs(Boston)\ncat("fine")', [], deps);
  expect(r.error).toBeUndefined();
  expect(r.stdout).toBe('fine');
  expect(r.plots).toHaveLength(1);
});

rTest('funzioni dello studente con nomi di R: il harness usa le sue, print.* dello studente vale', async () => {
  const r = await executeR([
    'get <- max <- list <- cat <- exists <- function(...) stop("mia")', 'print.voto <- function(x, ...) base::cat("voto", unclass(x), "\\n")',
    'x <- structure(30, class = "voto")', 'x', 'plot(1)', '?quakes', 'help(package = "MASS")', 'base::cat("fine\\n")',
  ].join('\n'), ['x'], deps);
  expect(r.error).toBeUndefined();
  expect(r.stdout).toMatch(/^voto 30 \n/);
  expect(r.stdout).toMatch(/fine\n$/);
  expect(r.plotCount).toBe(1);
  expect(r.objects).not.toBeNull();
});

rTest('rm(list = ls()), Sys.setlocale, View e install.packages non fermano il codice', async () => {
  const r = await run('a <- 1\nrm(list = ls(all.names = TRUE))\ninvisible(Sys.setlocale("LC_ALL", "C"))\nView(quakes)\ninstall.packages("dplyr")\nexists("a")\nc <- 3; T <- 0; q <- 1\ncat("fine\\n")');
  expect(r.error).toBeUndefined();
  expect(r.stdout).toContain('[1] FALSE\nfine\n');
});

rTest('quit(): si dice dove, il resto non gira', async () => {
  for (const q of ['quit()', 'base::q(status = 3, runLast = FALSE)']) {
    const r = await run(`cat("prima\\n")\n${q}\ncat("dopo\\n")`);
    expect(r.error).toBeUndefined();
    expect(r.stdout).toContain('prima\n');
    // Una nota sola: prima lo dicevano sia R sia l'app.
    expect(r.stdout.match(/riga 2/g)).toHaveLength(1);
    expect(r.stdout).toContain('[quit() alla riga 2 chiude R: ciò che segue non è stato eseguito]');
    expect(r.stdout).not.toContain('dopo\n');
  }
});

rTest('uscita enorme: troncata, con avviso', async () => {
  const r = await run('for (i in 1:100000) cat("riga", i, "\\n")');
  expect(r.error).toBeUndefined();
  expect(r.stdout.length).toBeLessThan(70_000);
  expect(r.stdout).toContain('Uscita troncata a 64 KB');
});

rTest('ciclo infinito: errore con la riga', async () => {
  const t0 = Date.now();
  const r = await run('a <- 1\nrepeat { a <- a + 1 }');
  expect(r.error).toMatchObject({ line: 2, message: expect.stringContaining('tempo scaduto') });
  expect(Date.now() - t0).toBeLessThan(22_000);
}, 30_000);

rTest('memoria: errore normale, R non viene ucciso', async () => {
  const r = await run('x <- 1\nrepeat x <- c(x, x)');
  expect(r.error).toMatchObject({ line: 2, message: expect.stringContaining('memory') });
}, 30_000);

rTest('R ucciso dal codice: esito chiaro', async () => {
  const r = await run('cat("prima\\n")\ntools::pskill(Sys.getpid(), 9)');
  expect(r.error?.message).toContain('R si è interrotto');
  expect(r.infrastructure).toBeUndefined();
});

test('senza R: guasto del computer', async () => {
  expect(await runR('1', { ...deps, install: null })).toMatchObject({ infrastructure: true, error: { message: expect.stringContaining('Manca R') } });
});

rTest('install.packages: distingue i pacchetti presenti da quelli che mancano, ed elenca i disponibili', async () => {
  const r = await run('install.packages("MASS")\ninstall.packages(c("car", "tidyverse", "MASS"), dependencies = TRUE)\ninstall.packages()');
  expect(r.error).toBeUndefined();
  const [present, missing] = r.stdout.split('\n');
  expect(present).toContain('`MASS` c\'è già');
  expect(present).not.toContain('disponibil');
  expect(missing).toMatch(/`car`, `tidyverse` non (è|sono) disponibili?/);
  for (const p of ['MASS', 'dplyr', 'labstatR', 'moments']) expect(missing).toContain(p);
});

rTest('pacchetti che mancano: si trovano all’avvio, guardando solo le librerie di R', async () => {
  const { missing } = install!;
  expect(missing ?? []).toEqual([]);
  // Con la libreria dell'utente vuota mancano quelli che non stanno in quella di sistema.
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'so-r-lib-'));
  vi.stubEnv('R_LIBS_USER', empty);
  try {
    const system = install!.libs.at(-1)!;
    expect((await detectR())!.missing).toEqual(NEEDED_PACKAGES.filter((p) => !fs.existsSync(path.join(system, p))));
  } finally { vi.unstubAllEnvs(); fs.rmSync(empty, { recursive: true }); }
});

test('quali pacchetti usa un codice: chiamate, `::` e `package =`, non i commenti', () => {
  const all = NEEDED_PACKAGES;
  expect(packagesUsed('library(MASS)\nrequire("dplyr")', all)).toEqual(['MASS', 'dplyr']);
  expect(packagesUsed('moments::skewness(x)\ndata(Pima.tr, package = "MASS")', all)).toEqual(['MASS', 'moments']);
  expect(packagesUsed('# library(dplyr)\nmoments <- 3; MASS_2 <- 1\nlibrary(dplyrExtra)', all)).toEqual([]);
});
