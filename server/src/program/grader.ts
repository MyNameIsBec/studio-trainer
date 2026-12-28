import { randomUUID } from 'node:crypto';
import { copyFile, lstat, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { mulberry32, type CheckResult, type GradeReport, type ProcEvent, type ProgramCase, type ProgramChecker, type ProgramRun } from '@so/shared';
import { didNotStart, type Executor } from '../runner/executor.ts';
import { COMPILE_TIMEOUT_MS, C_RUN_TIMEOUT_MS, JAVA_TIMEOUT_MS, MAX_OUTPUT_BYTES } from '../runner/limits.ts';
import { javacOptions, javaOptions, LINUX_ONLY, WINDOWS } from '../runner/platform.ts';
import { JAVA_BIN, neverStarted } from '../runner/sandbox.ts';
import { withWorkDir } from '../runner/workdir.ts';
import type { NativeHelpers } from './native.ts';
import { checkRequiredCalls, checkThreadFunction } from './static.ts';

/** File `header` e `harness` nella cartella dell'esercizio. */
export interface ThreadFunctionSpec { name: string; header: string; harness: string }

export interface ProgramExercise {
  id: string;
  title: string;
  chapter: 3 | 4;
  family: 'fork-pipe' | 'pthread' | 'java-thread';
  exam?: string;
  language: 'c' | 'java';
  fileName: string;
  mainClass?: string;
  requiredCalls: string[];
  repeat: number;
  checkProcesses: boolean;
  /** Sottocartella dell'esercizio copiata in work/ prima di ogni esecuzione. */
  fixture?: string;
  /** Solo con family 'pthread' e language 'c'. */
  threadFunction?: ThreadFunctionSpec;
  source: { note: string; section: string };
  originalTrace: string;
  notes: string[];
  errata: string[];
  study?: string[];
  /** Cartella dell'esercizio (fixture, header, harness): impostata da chi carica l'esercizio, non in exercise.json. */
  dir: string;
}

export interface ProgramDeps {
  executor: Executor;
  /** null: manca gcc, gli esercizi C non si correggono. */
  helpers: NativeHelpers | null;
  seed: number;
  /** Cartella del JDK (java e javac); default JAVA_BIN, null = Java non disponibile. */
  javaBin?: string | null;
}


const TIMEOUT_HINT = 'Il programma non termina: estremità di pipe non chiusa, wait su un figlio bloccato o deadlock?';
const PROCS_CHECK = 'processi figli attesi';
const PIPES_CHECK = 'pipe chiuse';

const check = (name: string, passed: boolean, message: string, extra: Partial<CheckResult> = {}): CheckResult =>
  ({ name, passed, severity: 'error', message, ...extra });

const failed = (cs: CheckResult[]): boolean => cs.some((c) => !c.passed && c.severity === 'error');

/** Legge solo file regolari (lstat): FIFO e symlink lasciati dal programma non bloccano né deviano la lettura. */
async function readRegular(path: string): Promise<string | null> {
  const st = await lstat(path).catch(() => null);
  if (!st?.isFile()) return null;
  return readFile(path, 'utf8').catch(() => null);
}

/** F40: gcc ≥ 14 rende errori le dichiarazioni implicite; suggerisce l'#include mancante. */
function compileHints(output: string): string[] {
  const fns = new Set([...output.matchAll(/implicit declaration of function ['‘"](\w+)['’"]/g)].map((m) => m[1]!));
  const hints = [...fns].map((fn) => `manca l'#include per ${fn}()`);
  if (/-Wincompatible-pointer-types/.test(output)) {
    hints.push('tipi di puntatore incompatibili: con gcc 16 (C23) void *f() significa void *f(void); una thread function deve essere void *f(void *arg)');
  }
  return hints;
}

interface ReaperResult { exitCode: number | null; signal: number | null; unwaited: number; running: number }

/** reaper.json valido solo se è un file regolare con il nonce di questa esecuzione: altrimenti il reaper è stato ucciso o il file falsificato. */
async function readReaper(path: string, nonce: string): Promise<ReaperResult | null> {
  const text = await readRegular(path);
  if (text === null) return null;
  let data: unknown;
  try { data = JSON.parse(text); } catch { return null; }
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  const numOrNull = (v: unknown): v is number | null => v === null || Number.isInteger(v);
  const count = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
  if (d.nonce !== nonce || !numOrNull(d.exitCode) || !numOrNull(d.signal) || !count(d.unwaited) || !count(d.running)) return null;
  return { exitCode: d.exitCode, signal: d.signal, unwaited: d.unwaited, running: d.running };
}

/** Righe di fdcheck: `S pid ppid exe`, `F pid ppid`, `pid fd` (pipe aperta all'uscita). null se il file non è regolare. */
async function readFdcheck(path: string): Promise<{ procs: ProcEvent[]; openPipes: { pid: number; fd: number }[] } | null> {
  const text = await readRegular(path);
  if (text === null) return null;
  const procs: ProcEvent[] = [];
  const openPipes: { pid: number; fd: number }[] = [];
  for (const line of text.split('\n')) {
    let m: RegExpExecArray | null;
    if ((m = /^S (\d+) (\d+) (.+)$/.exec(line))) procs.push({ kind: 'start', pid: Number(m[1]), ppid: Number(m[2]), exe: m[3]! });
    else if ((m = /^F (\d+) (\d+)$/.exec(line))) procs.push({ kind: 'fork', pid: Number(m[1]), ppid: Number(m[2]) });
    else if ((m = /^(\d+) (\d+)$/.exec(line))) openPipes.push({ pid: Number(m[1]), fd: Number(m[2]) });
  }
  return { procs, openPipes };
}

interface RunOutcome { checks: CheckResult[]; stdout: string; stdoutTruncated: boolean; warnings: string[]; error?: true }

async function runOnce(ex: ProgramExercise, checker: ProgramChecker, c: ProgramCase, build: string, artifacts: string[], deps: ProgramDeps, javaBin: string): Promise<RunOutcome> {
  const fixtures = ex.fixture === undefined ? [] : [join(ex.dir, ex.fixture)];
  return withWorkDir(fixtures, async (root, work): Promise<RunOutcome> => {
    for (const a of artifacts) await copyFile(join(build, a), join(work, a));
    const isC = ex.language === 'c';
    const watch = isC && ex.checkProcesses;
    const timeoutMs = isC ? C_RUN_TIMEOUT_MS : JAVA_TIMEOUT_MS;
    const nonce = randomUUID();
    // file di controllo nella root dell'esecuzione, fuori da work/: i checker che elencano work/ non li vedono
    const fdcheckOut = join(root, 'fdcheck.txt');
    const reaperOut = join(root, 'reaper.json');
    let cmd: string, args: string[], env: Record<string, string> | undefined;
    if (watch) {
      // Copiati nella root dell'esecuzione: dentro bwrap /tmp è un tmpfs nuovo, la root invece è montata.
      await mkdir(join(root, 'bin'));
      const reaper = join(root, 'bin', 'reaper'), fdcheck = join(root, 'bin', 'fdcheck.so');
      await copyFile(deps.helpers!.reaper, reaper);
      await copyFile(deps.helpers!.fdcheck, fdcheck);
      cmd = reaper; args = ['./prog', ...c.args];
      env = { REAPER_OUT: reaperOut, REAPER_NONCE: nonce, FDCHECK_SO: fdcheck, FDCHECK_OUT: fdcheckOut }; // F15: niente LD_PRELOAD sul reaper
    } else if (isC) {
      cmd = join(work, 'prog'); args = c.args;
    } else {
      cmd = join(javaBin, 'java'); args = [...javaOptions(), '-cp', '.', ex.mainClass!, ...c.args];
    }
    const profile = isC ? 'c' : 'java';
    const r = await deps.executor.exec(cmd, args, {
      root, cwd: work, profile, timeoutMs, stdin: c.stdin, ...(env && { env }),
    });
    const warnings = r.stdoutTruncated || r.stderrTruncated ? [`${c.name}: output troncato a ${MAX_OUTPUT_BYTES / 1024} KB`] : [];
    const out = { stdout: r.stdout, stdoutTruncated: r.stdoutTruncated, warnings };
    if (await didNotStart(r, deps.executor, profile)) {
      return { ...out, checks: [check(`${c.name}: esecuzione`, false, 'Impossibile avviare il programma')], error: true };
    }
    if (r.status === 'timeout') {
      return { ...out, checks: [check(`${c.name}: tempo scaduto (${timeoutMs / 1000} s)`, false, TIMEOUT_HINT)] };
    }

    const reaper = watch ? await readReaper(reaperOut, nonce) : null;
    const fd = watch ? await readFdcheck(fdcheckOut) : null;
    const run: ProgramRun = {
      status: r.status, exitCode: reaper ? reaper.exitCode : r.exitCode, stdout: r.stdout, stderr: r.stderr,
      procs: fd?.procs ?? [], work,
    };
    let checks: CheckResult[];
    try {
      checks = checker.check(c, run);
    } catch (e) {
      return { ...out, checks: [check(`${c.name}: correttore`, false, `Errore interno del correttore: ${(e as Error).message}`)], error: true };
    }
    if (watch) {
      if (reaper === null) {
        checks.push(check(PROCS_CHECK, false,
          'Impossibile verificare i processi: il processo di controllo (reaper) è stato terminato o il suo risultato è stato alterato dal programma'));
      } else {
        const ok = reaper.unwaited === 0 && reaper.running === 0;
        const parts = [
          ...(reaper.running > 0 ? [`${reaper.running} processi figli ancora in esecuzione quando il padre è terminato (non attesi con wait)`] : []),
          ...(reaper.unwaited > 0 ? [`${reaper.unwaited} processi figli non attesi con wait/waitpid (zombie o orfani)`] : []),
        ];
        checks.push(check(PROCS_CHECK, ok, ok ? 'Tutti i processi figli sono stati attesi' : parts.join('; ')));
      }
      if (fd === null) {
        checks.push(check(PIPES_CHECK, false, 'Impossibile verificare le pipe: file di controllo mancante o alterato', { severity: 'warning' }));
      } else {
        const n = fd.openPipes.length;
        const pids = [...new Set(fd.openPipes.map((p) => p.pid))].join(', ');
        checks.push(check(PIPES_CHECK, n === 0,
          n === 0 ? 'Tutte le estremità delle pipe chiuse' : `${n} descrittori di pipe ancora aperti all'uscita (processi ${pids}): chiudi le estremità che non usi`,
          { severity: 'warning' }));
      }
    }
    return { ...out, checks };
  });
}

async function compile(ex: ProgramExercise, source: string, root: string, build: string, executor: Executor, javaBin: string):
  Promise<{ ok: true; warnings: string[]; artifacts: string[] } | { ok: false; output: string; infrastructure?: boolean }> {
  await writeFile(join(build, ex.fileName), source);
  let r;
  if (ex.language === 'c') {
    const files = [ex.fileName];
    if (ex.threadFunction) {
      await copyFile(join(ex.dir, ex.threadFunction.header), join(build, ex.threadFunction.header));
      await copyFile(join(ex.dir, ex.threadFunction.harness), join(build, ex.threadFunction.harness));
      files.unshift(ex.threadFunction.harness);
    }
    r = await executor.exec('gcc', ['-Wall', '-pthread', '-o', 'prog', ...files], { root, cwd: build, profile: 'c', timeoutMs: COMPILE_TIMEOUT_MS });
  } else {
    r = await executor.exec(join(javaBin, 'javac'), [...javacOptions(), '-encoding', 'UTF-8', ex.fileName], { root, cwd: build, profile: 'java', timeoutMs: COMPILE_TIMEOUT_MS });
  }
  const output = [r.stdout, r.stderr].filter((s) => s.trim() !== '').join('\n');
  if (r.status === 'timeout') return { ok: false, output: `${output}\nCompilazione interrotta: oltre ${COMPILE_TIMEOUT_MS / 1000} s`.trim() };
  if (r.status !== 'ok' || r.exitCode !== 0) {
    return { ok: false, output: output || 'Compilazione fallita', ...(neverStarted(r) && { infrastructure: true }) };
  }
  const warnings = ex.language === 'c' ? r.stderr.split('\n').filter((l) => /\bwarning:/.test(l)) : [];
  const artifacts = ex.language === 'c' ? ['prog'] : (await readdir(build)).filter((f) => f.endsWith('.class'));
  return { ok: true, warnings, artifacts };
}

/**
 * Correttore programmi: controlli strutturali → compilazione → `repeat` esecuzioni su casi nuovi
 * (un'unica chiamata a cases(), caso i alla ripetizione i), ognuna in una directory nuova; si ferma alla prima esecuzione con un controllo error fallito.
 */
export async function gradeProgram(ex: ProgramExercise, checker: ProgramChecker, source: string, deps: ProgramDeps): Promise<GradeReport> {
  const started = Date.now();
  const base = { exerciseId: ex.id, kind: 'program' as const, notices: [] as string[] };
  const done = (r: Omit<GradeReport, 'exerciseId' | 'kind' | 'notices' | 'durationMs'>): GradeReport =>
    ({ ...base, ...r, durationMs: Date.now() - started });

  const staticChecks = checkRequiredCalls(source, ex.requiredCalls);
  if (ex.threadFunction) {
    const tf = checkThreadFunction(source, ex.threadFunction.name);
    staticChecks.push(...tf);
    // F14: main o prototipo sbagliato fermano prima di gcc (l'errore "conflicting types" nasconderebbe il controllo)
    if (failed(tf)) return done({ outcome: 'fail', checks: staticChecks, warnings: [] });
  }

  const javaBin = deps.javaBin === undefined ? JAVA_BIN : deps.javaBin;
  if (ex.language === 'java' && javaBin === null) {
    return done({
      outcome: 'error', infrastructure: true, warnings: [],
      checks: [...staticChecks, check('java disponibile', false,
        'Java non disponibile: serve un JDK con java e javac nella stessa cartella, raggiungibile dal PATH del server')],
    });
  }

  if (ex.language === 'c' && WINDOWS) {
    return done({ outcome: 'error', infrastructure: true, warnings: [], checks: [...staticChecks, check('Linux', false, LINUX_ONLY)] });
  }

  if (ex.language === 'c' && deps.helpers === null) {
    return done({
      outcome: 'error', infrastructure: true, warnings: [],
      checks: [...staticChecks, check('gcc disponibile', false, 'Manca gcc, il compilatore C: installa gcc e riavvia l’app')],
    });
  }

  return withWorkDir([], async (buildRoot, build) => {
    const comp = await compile(ex, source, buildRoot, build, deps.executor, javaBin ?? '');
    if (!comp.ok) {
      const hints = compileHints(comp.output);
      return done({
        outcome: 'error', ...(comp.infrastructure && { infrastructure: true }), compileOutput: comp.output, warnings: [],
        checks: [...staticChecks, check('compilazione', false, ['Errore di compilazione', ...hints].join('; '))],
      });
    }

    const warnings = [...comp.warnings];
    let last: RunOutcome | null = null;
    let failedAt: number | null = null;
    // una sola chiamata, seed fisso: la ripetizione i usa il caso i (il caso 0 è il caso fisso dalle note, se l'esercizio ne ha uno)
    const cases = checker.cases(mulberry32(deps.seed), ex.repeat);
    const earlierWarnings: CheckResult[] = [];
    for (let i = 0; i < ex.repeat; i++) {
      const c = cases[i];
      if (!c) throw new Error(`${ex.id}: il checker non ha prodotto casi`);
      if (last) earlierWarnings.push(...last.checks.filter((k) => !k.passed && k.severity === 'warning'));
      last = await runOnce(ex, checker, c, build, comp.artifacts, deps, javaBin ?? '');
      warnings.push(...last.warnings);
      if (last.error || failed(last.checks)) { failedAt = i + 1; break; }
    }
    const runChecks = last!.checks;
    // avvisi delle ripetizioni precedenti non ripetuti nell'ultima
    const carried = earlierWarnings.filter((w, idx, all) =>
      all.findIndex((x) => x.name === w.name) === idx && !runChecks.some((k) => k.name === w.name && !k.passed));
    const reps = check('ripetizioni', failedAt === null,
      failedAt === null ? `Superate ${ex.repeat} ripetizioni su ${ex.repeat}` : `Fallito alla ripetizione ${failedAt} di ${ex.repeat}`);
    const checks = [...staticChecks, ...runChecks, ...carried, reps];
    return done({
      outcome: last!.error ? 'error' : failed(checks) ? 'fail' : 'pass', ...(last!.error && { infrastructure: true }), checks, warnings,
      stdout: last!.stdout, ...(last!.stdoutTruncated && { stdoutTruncated: true }),
    });
  });
}
