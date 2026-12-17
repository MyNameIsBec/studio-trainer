import type { CheckResult, ProgramCase, ProgramRun } from '@so/shared';

/** Utilità comuni ai check.ts dei programmi (la cartella `_lib` è ignorata dal caricamento degli esercizi). */

export const chk = (name: string, passed: boolean, message: string, extra: Partial<CheckResult> = {}): CheckResult =>
  ({ name, passed, severity: 'error', message, ...extra });

export const exitZero = (c: ProgramCase, run: ProgramRun): CheckResult => {
  const ok = run.exitCode === 0;
  return chk(`${c.name}: codice d'uscita`, ok, ok ? 'Terminato con codice 0' : 'Il programma deve terminare con codice 0',
    { expected: '0', actual: String(run.exitCode) });
};

/** Righe non vuote di stdout, senza spazi in coda. */
export const outLines = (run: ProgramRun): string[] =>
  run.stdout.split('\n').map((l) => l.trimEnd()).filter((l) => l.trim() !== '');

/** Passa se una riga di stdout (senza spazi ai bordi) è esattamente `expected`. */
export function expectLine(c: ProgramCase, run: ProgramRun, what: string, expected: string): CheckResult {
  const ok = outLines(run).some((l) => l.trim() === expected);
  return chk(`${c.name}: ${what}`, ok, ok ? `${what}: corretto` : `${what}: manca la riga attesa nel formato esatto`,
    { expected, actual: run.stdout.trim() });
}

/** Passa se tutto stdout (senza spazi ai bordi) è esattamente `expected`. */
export function expectOutput(c: ProgramCase, run: ProgramRun, what: string, expected: string): CheckResult {
  const ok = run.stdout.trim() === expected;
  return chk(`${c.name}: ${what}`, ok, ok ? `${what}: corretto` : `${what}: l'output non coincide con quello atteso`,
    { expected, actual: run.stdout.trim() });
}

/** Prima l'eventuale caso fisso (dalle note), poi casi casuali; ogni tanto il caso fisso torna anche tra i casuali. */
export function withFixed(rng: () => number, count: number, fixed: ProgramCase, gen: () => ProgramCase): ProgramCase[] {
  return Array.from({ length: count }, (_, i) => ((count > 1 && i === 0) || rng() < 0.12 ? fixed : gen()));
}

/** PID del programma (evento `start` con exe `prog`, il primo: il processo può poi fare exec). */
export const mainPid = (run: ProgramRun): number | undefined =>
  run.procs.find((p) => p.kind === 'start' && p.exe === 'prog')?.pid;

/** PID dei figli creati con fork() dal programma. */
export function childPids(run: ProgramRun): number[] {
  const m = mainPid(run);
  return m === undefined ? [] : run.procs.filter((p) => p.kind === 'fork' && p.ppid === m).map((p) => p.pid);
}

/** Il processo `pid` ha eseguito un altro programma con exec (evento `start` con exe diverso da `prog`). */
export const didExec = (run: ProgramRun, pid: number): boolean =>
  run.procs.some((p) => p.kind === 'start' && p.pid === pid && p.exe !== 'prog');

export function childCount(c: ProgramCase, run: ProgramRun, expected: number, what: string): CheckResult {
  const n = childPids(run).length;
  const ok = mainPid(run) !== undefined && n === expected;
  return chk(`${c.name}: ${what}`, ok, ok ? `${expected} figli creati con fork()` : `Il programma deve creare esattamente ${expected} figli con fork() (trovati ${n})`,
    { expected: String(expected), actual: String(n) });
}
