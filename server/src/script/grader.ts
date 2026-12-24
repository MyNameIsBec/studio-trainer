import { chmod, copyFile, lstat, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import type { CheckResult, GradeReport } from '@so/shared';
import type { Executor } from '../runner/executor.ts';
import { MAX_OUTPUT_BYTES, SCRIPT_TIMEOUT_MS } from '../runner/limits.ts';
import { neverStarted } from '../runner/sandbox.ts';
import { withWorkDir } from '../runner/workdir.ts';
import { normalizeOutput, normalizeSource } from './normalize.ts';

export interface ScriptSetup {
  /** Percorso relativo a work/ → modo ottale ("614"); solo file regolari, applicato dopo la copia della fixture. */
  chmod?: Record<string, string>;
  /** Nomi (≤ 15 caratteri, [A-Za-z0-9_-]) di processi finti avviati nella sandbox prima dello script. */
  processes?: string[];
}

export interface ScriptCase {
  name: string;
  args: string[];
  /** Cartella in `<esercizio>/fixtures/` copiata in work/; assente → work/ vuota. */
  fixture?: string;
  stdin?: string;
  setup?: ScriptSetup;
  expect: {
    exit: 0 | 'nonzero';
    /** Può contenere {{pid:<nome>}}. */
    stdout?: string;
    message?: true;
    /** Può contenere {{pid:<nome>}}. */
    files?: Record<string, string>;
    ignoreOrder?: boolean;
    processes?: { running?: string[]; gone?: string[] };
  };
}

export interface ScriptExercise {
  id: string;
  title: string;
  chapter: number;
  family: string;
  exam?: string;
  source: { note: string; section: string };
  originalTrace: string;
  notes: string[];
  errata: string[];
  study?: string[];
  cases: ScriptCase[];
}

const TIMEOUT_S = SCRIPT_TIMEOUT_MS / 1000;
const FAKE_NAME = /^[A-Za-z0-9_-]{1,15}$/;
const SLEEP_PATH = ['/usr/local/bin', '/usr/bin', '/bin'];

class SetupError extends Error {}

const check = (name: string, passed: boolean, message: string, extra: Pick<CheckResult, 'expected' | 'actual'> = {}): CheckResult =>
  ({ name, passed, severity: 'error', message, ...extra });

async function findSleep(): Promise<string> {
  for (const d of SLEEP_PATH) {
    try { await lstat(join(d, 'sleep')); return join(d, 'sleep'); } catch { /* prossimo */ }
  }
  throw new SetupError('comando sleep non trovato');
}

async function applyChmod(work: string, modes: Record<string, string>): Promise<void> {
  for (const [rel, mode] of Object.entries(modes)) {
    if (!/^[0-7]{3,4}$/.test(mode)) throw new SetupError(`modo non valido per ${rel}: ${mode}`);
    const target = resolve(work, rel);
    if (!target.startsWith(work + sep)) throw new SetupError(`percorso fuori da work/: ${rel}`);
    const st = await lstat(target).catch(() => null);
    if (!st?.isFile()) throw new SetupError(`${rel} non è un file regolare`);
    await chmod(target, parseInt(mode, 8));
  }
}

/** Wrapper eseguito dentro la stessa invocazione bwrap: avvia i processi finti, poi lo script. */
function wrapperScript(root: string, names: string[]): string {
  const lines = ['#!/bin/bash', `root=${JSON.stringify(root)}`];
  for (const n of names) {
    lines.push(
      `"$root/fakebin/${n}" 30 >/dev/null 2>&1 &`,
      `pid=$!; echo "${n} $pid" >> "$root/fake-pids.txt"`,
      // attende l'exec di sleep: finché non è avvenuto /proc/<pid>/comm mostra ancora "bash"
      `for _ in $(seq 300); do [ "$(cat /proc/$pid/comm 2>/dev/null)" = "${n}" ] && break; sleep 0.01; done`,
    );
  }
  lines.push('bash "$root/script.sh" "$@"', 'rc=$?', 'ps -e -o stat=,comm= > "$root/procs-after.txt"', 'exit $rc');
  return lines.join('\n') + '\n';
}

/** Legge solo file regolari (lstat): FIFO e symlink lasciati dallo script non bloccano né deviano la lettura. */
async function readRegular(path: string): Promise<string | null> {
  const st = await lstat(path).catch(() => null);
  if (!st?.isFile()) return null;
  return readFile(path, 'utf8').catch(() => null);
}

async function readFakePids(root: string): Promise<Map<string, string>> {
  const pids = new Map<string, string>();
  const text = (await readRegular(join(root, 'fake-pids.txt'))) ?? '';
  for (const line of text.split('\n')) {
    const [name, pid] = line.trim().split(/\s+/);
    if (name && pid) pids.set(name, pid);
  }
  return pids;
}

/** Nomi dei processi presenti a fine script (righe `stat comm`, zombie esclusi); null se il file manca. */
async function readProcsAfter(root: string): Promise<Set<string> | null> {
  const text = await readRegular(join(root, 'procs-after.txt'));
  if (text === null) return null;
  const names = new Set<string>();
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.endsWith('<defunct>')) continue;
    const [stat, ...rest] = line.split(/\s+/);
    if (stat!.startsWith('Z')) continue;
    names.add(rest.join(' '));
  }
  return names;
}

const substitute = (text: string, pids: Map<string, string>): string =>
  text.replace(/\{\{pid:([^}]+)\}\}/g, (m, name: string) => pids.get(name) ?? m);

interface CaseResult { checks: CheckResult[]; warnings: string[]; stdout?: string; stdoutTruncated?: boolean; error?: true }

async function runCase(c: ScriptCase, exDir: string, source: string, executor: Executor): Promise<CaseResult> {
  const fixtureDirs = c.fixture === undefined ? [] : [join(exDir, 'fixtures', c.fixture)];
  return withWorkDir(fixtureDirs, async (root, work): Promise<CaseResult> => {
    const names = c.setup?.processes ?? [];
    try {
      await writeFile(join(root, 'script.sh'), source);
      await applyChmod(work, c.setup?.chmod ?? {});
      for (const n of names) if (!FAKE_NAME.test(n)) throw new SetupError(`nome di processo finto non valido: ${n}`);
      if (names.length > 0) {
        await mkdir(join(root, 'fakebin'));
        const sleepBin = await findSleep();
        for (const n of names) await copyFile(sleepBin, join(root, 'fakebin', n));
        await writeFile(join(root, 'run.sh'), wrapperScript(root, names));
      }
    } catch (e) {
      if (e instanceof SetupError) return { checks: [check(`${c.name}: preparazione`, false, e.message)], warnings: [], error: true };
      throw e;
    }

    const entry = names.length > 0 ? join(root, 'run.sh') : join(root, 'script.sh');
    const r = await executor.exec('bash', [entry, ...c.args], {
      root, cwd: work, profile: 'script', timeoutMs: SCRIPT_TIMEOUT_MS, stdin: c.stdin,
    });
    // Lo stderr è dello studente e può imitare un errore della sandbox: a deciderlo è un comando nostro, nella stessa sandbox.
    const sandboxDown = async (): Promise<boolean> =>
      neverStarted(await executor.exec('true', [], { root, cwd: work, profile: 'script', timeoutMs: SCRIPT_TIMEOUT_MS }));
    if (r.status === 'spawn-error' || (neverStarted(r) && await sandboxDown())) {
      return { checks: [check(`${c.name}: esecuzione`, false, 'Impossibile avviare lo script')], warnings: [], error: true };
    }
    if (r.status === 'timeout') {
      return {
        checks: [check(`${c.name}: tempo scaduto (${TIMEOUT_S} s)`, false, `Lo script non è terminato entro ${TIMEOUT_S} s (loop infinito o attesa di input?)`)],
        warnings: [], stdout: r.stdout, stdoutTruncated: r.stdoutTruncated,
      };
    }

    const checks: CheckResult[] = [];
    const warnings: string[] = [];
    if (r.stdoutTruncated || r.stderrTruncated) {
      warnings.push(`${c.name}: output troncato a ${MAX_OUTPUT_BYTES / 1024} KB`);
    }
    const pids = await readFakePids(root);
    const e = c.expect;

    const exitOk = e.exit === 0 ? r.exitCode === 0 : r.exitCode !== 0;
    checks.push(check(`${c.name}: codice d'uscita`, exitOk,
      exitOk ? 'Codice d\'uscita corretto' : e.exit === 0 ? 'Lo script doveva terminare con codice 0' : 'Lo script doveva terminare con codice diverso da 0',
      { expected: e.exit === 0 ? '0' : 'diverso da 0', actual: String(r.exitCode ?? r.signal) }));

    if (e.stdout !== undefined) {
      const ignoreOrder = e.ignoreOrder === true;
      const expected = normalizeOutput(substitute(e.stdout, pids), ignoreOrder);
      const actual = normalizeOutput(r.stdout, ignoreOrder);
      checks.push(check(`${c.name}: stdout`, expected === actual, expected === actual ? 'Output corretto' : 'L\'output non corrisponde', { expected, actual }));
    }
    if (e.message) {
      const has = r.stdout.trim() !== '' || r.stderr.trim() !== '';
      checks.push(check(`${c.name}: messaggio d'errore`, has, has ? 'Messaggio presente' : 'Manca un messaggio (stdout o stderr)'));
    }
    for (const [file, content] of Object.entries(e.files ?? {})) {
      const target = resolve(work, file);
      const inWork = target.startsWith(work + sep);
      const st = inWork ? await lstat(target).catch(() => null) : null;
      if (!st || !st.isFile()) {
        checks.push(check(`${c.name}: file ${file}`, false,
          st ? `${file} non è un file regolare` : `Il file ${file} non è stato creato`));
        continue;
      }
      const actualRaw = await readFile(target, 'utf8').catch(() => null);
      if (actualRaw === null) {
        checks.push(check(`${c.name}: file ${file}`, false, `Impossibile leggere ${file}`));
        continue;
      }
      const expected = normalizeOutput(substitute(content, pids), false);
      const actual = normalizeOutput(actualRaw, false);
      checks.push(check(`${c.name}: file ${file}`, expected === actual, expected === actual ? `${file} corretto` : `Il contenuto di ${file} non corrisponde`, { expected, actual }));
    }
    if (names.length > 0 || e.processes) {
      const after = await readProcsAfter(root);
      if (after === null) {
        checks.push(check(`${c.name}: processi`, false,
          'Elenco dei processi a fine script non disponibile: lo script ha terminato il wrapper della sandbox (es. kill -9 -1)'));
      } else if (e.processes) {
        const missing = (e.processes.running ?? []).filter((n) => !after.has(n));
        const alive = (e.processes.gone ?? []).filter((n) => after.has(n));
        const ok = missing.length === 0 && alive.length === 0;
        const parts = [
          ...(missing.length ? [`dovevano restare in esecuzione: ${missing.join(', ')}`] : []),
          ...(alive.length ? [`dovevano essere terminati: ${alive.join(', ')}`] : []),
        ];
        checks.push(check(`${c.name}: processi`, ok, ok ? 'Processi corretti' : parts.join('; ')));
      }
    }
    return { checks, warnings, stdout: r.stdout, stdoutTruncated: r.stdoutTruncated };
  });
}

export async function gradeScript(ex: ScriptExercise, exDir: string, source: string, executor: Executor): Promise<GradeReport> {
  const started = Date.now();
  const norm = normalizeSource(source);
  const base = { exerciseId: ex.id, kind: 'script' as const, notices: norm.notices };

  if (!executor.caps.bwrap && ex.cases.some((c) => (c.setup?.processes?.length ?? 0) > 0)) {
    return {
      ...base, outcome: 'error', infrastructure: true, warnings: [], durationMs: Date.now() - started,
      checks: [check('sandbox: namespace dei PID', false,
        'Questo esercizio usa processi finti: senza bwrap (namespace dei PID) lo script vedrebbe e potrebbe terminare i processi reali del computer, quindi non viene eseguito. Installa bubblewrap.')],
    };
  }

  const checks: CheckResult[] = [];
  const warnings: string[] = [];
  let stdout: string | undefined;
  let stdoutTruncated = false;
  let error = false;
  for (const c of ex.cases) {
    const res = await runCase(c, exDir, norm.source, executor);
    checks.push(...res.checks);
    warnings.push(...res.warnings);
    if (res.error) error = true;
    if (stdout === undefined && res.checks.some((k) => !k.passed)) { stdout = res.stdout; stdoutTruncated = res.stdoutTruncated === true; }
  }
  const failed = checks.some((k) => !k.passed && k.severity === 'error');
  return {
    ...base, outcome: error ? 'error' : failed ? 'fail' : 'pass', ...(error && { infrastructure: true }), checks, warnings,
    ...(stdout !== undefined && { stdout, ...(stdoutTruncated && { stdoutTruncated }) }), durationMs: Date.now() - started,
  };
}
