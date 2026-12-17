import { copyFile, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { CheckResult, GradeReport } from '@so/shared';
import type { Executor } from '../runner/executor.ts';
import { COMPILE_TIMEOUT_MS, JAVA_TIMEOUT_MS, MAX_OUTPUT_BYTES } from '../runner/limits.ts';
import type { RunResult } from '../runner/process.ts';
import { JAVA_BIN } from '../runner/sandbox.ts';
import { withWorkDir } from '../runner/workdir.ts';
import { newHarnessKey, readHarnessResult, type HarnessResult } from './harness-result.ts';

export type { HarnessResult } from './harness-result.ts';

export interface MonitorExercise {
  id: string;
  title: string;
  chapter: 11;
  family: 'monitor';
  exam?: string;
  className: string;
  testClass: string;
  /** Tipi di evento che ogni round di stress emette di sicuro: passati al harness come `-Dso.eventi` (F22). */
  requiredEvents: string[];
  source: { note: string; section: string };
  originalTrace: string;
  notes: string[];
  errata: string[];
}

/** Libreria comune del harness (Traccia, Harness). */
export const MONITOR_LIB_DIR = join(import.meta.dirname, '../../../content/monitor/_lib');

export interface MonitorDeps {
  executor: Executor;
  seed: number;
  /** Cartella del JDK (java e javac); default JAVA_BIN, null = Java non disponibile. */
  javaBin?: string | null;
  /** Cartella di Traccia.java e Harness.java; default MONITOR_LIB_DIR. */
  libDir?: string;
  /** Proprietà `-D` aggiuntive per la JVM del harness (es. marcatori dei test); non possono sostituire quelle del correttore. */
  jvmProperties?: Record<string, string>;
}

/** Dipendenze di compileMonitor/runHarness, con Java già risolto. */
export interface MonitorRunDeps { executor: Executor; javaBin: string; libDir?: string; jvmProperties?: Record<string, string> }

const ROUNDS = 5;
const STDERR_SHOWN = 2000;
const TIMEOUT_CHECK = `tempo scaduto (${JAVA_TIMEOUT_MS / 1000} s)`;
const RESULT_CHECK = 'risultato del harness';
const PACKAGE_NOTICE = 'Rimuovi la dichiarazione package: la classe del monitor deve stare nel package di default (come Traccia).';

const check = (name: string, passed: boolean, message: string): CheckResult => ({ name, passed, severity: 'error', message });

/** Dichiarazione `package` vera (a inizio riga, fuori dai commenti di riga). */
const hasPackage = (source: string): boolean => /^\s*package\s+[\w.]+\s*;/m.test(source);

const javaFiles = async (d: string): Promise<string[]> => (await readdir(d)).filter((f) => f.endsWith('.java')).sort();
const classFiles = async (d: string): Promise<string[]> => (await readdir(d)).filter((f) => f.endsWith('.class'));

/**
 * Compila in `<build>/lib` il codice fidato (libreria + `<testClass>.java`) contro lo scheletro, poi toglie sorgenti e
 * classi dello scheletro; quindi compila il sorgente dello studente in `<build>/work` con `-cp lib`. Il sorgente dello
 * studente non è mai compilato insieme al codice fidato: una sua classe `System` (o `String`…) nel package di default
 * oscurerebbe java.lang anche nel harness. `<build>` è la root di un `withWorkDir` (montata nella sandbox).
 * Un errore nella libreria è un errore interno (eccezione), non dello studente.
 */
export async function compileMonitor(build: string, ex: MonitorExercise, exDir: string, source: string, deps: MonitorRunDeps):
  Promise<{ ok: true } | { ok: false; output: string }> {
  const javac = join(deps.javaBin, 'javac');
  const libSrc = deps.libDir ?? MONITOR_LIB_DIR;
  const lib = join(build, 'lib');
  const work = join(build, 'work');
  await mkdir(lib);
  const libFiles = await javaFiles(libSrc);
  for (const f of libFiles) await copyFile(join(libSrc, f), join(lib, f));
  const own = [`${ex.testClass}.java`, `${ex.className}.java`];
  for (const f of own) await copyFile(join(exDir, f), join(lib, f));
  const libRun = await deps.executor.exec(javac, ['-encoding', 'UTF-8', '-proc:none', ...libFiles, ...own],
    { root: build, cwd: lib, profile: 'java', timeoutMs: COMPILE_TIMEOUT_MS });
  if (libRun.status !== 'ok' || libRun.exitCode !== 0) {
    throw new Error(`${ex.id}: compilazione della libreria del harness fallita (${libRun.status}): ${libRun.stderr || libRun.stdout}`);
  }
  const skeleton = new RegExp(`^${ex.className}(\\$.*)?\\.class$`);
  for (const f of await readdir(lib)) if (f.endsWith('.java') || skeleton.test(f)) await rm(join(lib, f));

  const file = `${ex.className}.java`;
  await writeFile(join(work, file), source);
  const r = await deps.executor.exec(javac, ['-encoding', 'UTF-8', '-proc:none', '-cp', lib, file],
    { root: build, cwd: work, profile: 'java', timeoutMs: COMPILE_TIMEOUT_MS });
  const output = [r.stdout, r.stderr].filter((s) => s.trim() !== '').join('\n');
  if (r.status === 'timeout') return { ok: false, output: `${output}\nCompilazione interrotta: oltre ${COMPILE_TIMEOUT_MS / 1000} s`.trim() };
  if (r.status !== 'ok' || r.exitCode !== 0) return { ok: false, output: output || 'Compilazione fallita' };
  return { ok: true };
}

/**
 * Esegue il harness su quanto compilato da compileMonitor in `<build>`, in una directory nuova (le classi vengono
 * copiate: esecuzioni concorrenti sulla stessa build non si vedono). La chiave HMAC viaggia solo sullo stdin; il
 * risultato è scritto fuori da `work/` e letto con readHarnessResult (null = mancante, scaduto o alterato).
 */
export async function runHarness(build: string, ex: MonitorExercise, seed: number, deps: MonitorRunDeps):
  Promise<{ h: HarnessResult | null; run: RunResult }> {
  return withWorkDir([], async (root, work) => {
    const lib = join(root, 'lib');
    await mkdir(lib);
    for (const f of await classFiles(join(build, 'lib'))) await copyFile(join(build, 'lib', f), join(lib, f));
    for (const f of await classFiles(join(build, 'work'))) await copyFile(join(build, 'work', f), join(work, f));
    const key = newHarnessKey();
    const resultPath = join(root, 'harness-result.json');
    const extra = Object.entries(deps.jvmProperties ?? {}).map(([k, v]) => `-D${k}=${v}`);
    const run = await deps.executor.exec(join(deps.javaBin, 'java'), [
      '-Xmx256m', '-XX:+UseSerialGC', '-XX:TieredStopAtLevel=1',
      // proprietà del correttore dopo quelle aggiuntive: a parità di nome vince l'ultima
      ...extra, `-Dso.risultato=${resultPath}`, `-Dso.eventi=${ex.requiredEvents.join(',')}`,
      '-cp', `${lib}:.`, ex.testClass, String(seed), String(ROUNDS),
    ], { root, cwd: work, profile: 'java', timeoutMs: JAVA_TIMEOUT_MS, stdin: `${key}\n` });
    return { h: await readHarnessResult(resultPath, key), run };
  });
}

/**
 * Dump dei thread ridotto alle chiamate del codice dell'esercizio: via i frame del JDK (`Object.wait`…) e della
 * libreria (`Harness$…`), restano lo stato del thread e i metodi del monitor (e del test) in cui è fermo.
 */
function monitorDump(dump: string): string {
  return dump.split('\n').filter((l) => !/^\s+at (java\.base\/|Harness[$.])/.test(l)).join('\n').trimEnd();
}

const tail = (s: string, n: number): string => (s.length > n ? `…${s.slice(-n)}` : s);

/** Esito del harness → GradeReport. Risultato mancante (null) non è mai pass: sempre un controllo fallito esplicito. */
export function harnessToReport(ex: MonitorExercise, h: HarnessResult | null, run: RunResult): GradeReport {
  const truncated = run.stdoutTruncated || run.stderrTruncated;
  const base = {
    exerciseId: ex.id, kind: 'monitor' as const, notices: [] as string[], durationMs: run.durationMs,
    stdout: run.stdout, ...(run.stdoutTruncated && { stdoutTruncated: true }),
  };
  const outputWarnings = truncated ? [`output troncato a ${MAX_OUTPUT_BYTES / 1024} KB`] : [];

  if (h === null) {
    if (run.status === 'timeout') {
      return {
        ...base, outcome: 'fail', warnings: outputWarnings,
        checks: [check(TIMEOUT_CHECK, false,
          `Il harness non ha terminato entro ${JAVA_TIMEOUT_MS / 1000} s: thread bloccati per sempre (deadlock) o che non terminano mai?`)],
      };
    }
    const msg = run.status === 'spawn-error'
      ? 'Impossibile avviare java'
      : [
        `Il harness non ha prodotto un risultato valido (JVM terminata in modo anomalo, risultato mancante o alterato; codice d'uscita ${run.exitCode ?? run.signal ?? '?'}).`,
        ...(run.stderr.trim() ? [`stderr:\n${tail(run.stderr.trim(), STDERR_SHOWN)}`] : []),
      ].join('\n');
    return { ...base, outcome: 'error', warnings: outputWarnings, checks: [check(RESULT_CHECK, false, msg)] };
  }

  let windowGiven = false;
  const checks = h.checks.map((c): CheckResult => {
    if (c.passed) return check(c.name, true, c.message);
    const parts = [c.name === 'deadlock' ? `Deadlock: ${c.message}` : c.message];
    if ((c.name === 'deadlock' || c.name === 'terminazione') && h.dump.trim()) {
      const head = c.name === 'deadlock' ? 'Thread fermi' : 'Thread non terminati';
      parts.push(`${head} (stato e chiamate in corso):\n${monitorDump(h.dump)}`);
    }
    if (!windowGiven && h.eventi.length > 0) {
      parts.push(`Ultimi eventi (#seq thread TIPO id dati):\n${h.eventi.join('\n')}`);
      windowGiven = true;
    }
    return check(c.name, false, parts.join('\n'));
  });
  const anyFailed = checks.some((c) => !c.passed);
  const outcome: GradeReport['outcome'] = h.esito === 'error' ? 'error' : h.esito === 'pass' && !anyFailed ? 'pass' : 'fail';
  if (outcome !== 'pass' && !anyFailed) checks.push(check(RESULT_CHECK, false, `Esito del harness "${h.esito}" senza controlli falliti`));
  return { ...base, outcome, checks, warnings: [...h.avvisi, ...outputWarnings] };
}

/**
 * Correttore monitor: compilazione in due passi (libreria fidata, poi sorgente dello studente) → harness con stress
 * e scenari nella sandbox → risultato firmato → GradeReport.
 */
export async function gradeMonitor(ex: MonitorExercise, exDir: string, source: string, deps: MonitorDeps): Promise<GradeReport> {
  const started = Date.now();
  const notices = hasPackage(source) ? [PACKAGE_NOTICE] : [];
  const done = (r: Omit<GradeReport, 'exerciseId' | 'kind' | 'notices' | 'durationMs'>): GradeReport =>
    ({ exerciseId: ex.id, kind: 'monitor', notices, ...r, durationMs: Date.now() - started });

  const javaBin = deps.javaBin === undefined ? JAVA_BIN : deps.javaBin;
  if (javaBin === null) {
    return done({
      outcome: 'error', warnings: [],
      checks: [check('java disponibile', false, 'Java non disponibile: serve un JDK con java e javac nella stessa cartella, raggiungibile dal PATH del server')],
    });
  }
  const runDeps: MonitorRunDeps = { executor: deps.executor, javaBin, libDir: deps.libDir, jvmProperties: deps.jvmProperties };
  return withWorkDir([], async (build) => {
    const comp = await compileMonitor(build, ex, exDir, source, runDeps);
    if (!comp.ok) {
      return done({ outcome: 'error', compileOutput: comp.output, warnings: [], checks: [check('compilazione', false, 'Errore di compilazione')] });
    }
    const { h, run } = await runHarness(build, ex, deps.seed, runDeps);
    const { exerciseId: _id, kind: _kind, notices: _n, durationMs: _d, ...rest } = harnessToReport(ex, h, run);
    return done(rest);
  });
}
