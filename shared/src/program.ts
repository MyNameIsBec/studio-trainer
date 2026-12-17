import type { CheckResult } from './api.ts';

/** Tipi dei checker dei programmi C/Java (`content/program/<id>/check.ts`, default export). */
export interface ProgramCase { name: string; args: string[]; stdin?: string }

/** Da fdcheck.so: 'start' a ogni exec (exe = basename), 'fork' nel figlio dopo fork(). */
export interface ProcEvent { kind: 'start' | 'fork'; pid: number; ppid: number; exe?: string }

export interface ProgramRun {
  status: 'ok' | 'timeout' | 'spawn-error';
  exitCode: number | null;
  stdout: string;
  stderr: string;
  /** Vuoto se l'esercizio non ha `checkProcesses`. */
  procs: ProcEvent[];
  /** Percorso assoluto di work/, leggibile solo durante check(). */
  work: string;
}

export interface ProgramChecker {
  /** Chiamata una volta per correzione con count = repeat: il caso i serve la ripetizione i; il caso 0 è il caso fisso dalle note, se c'è. */
  cases(rng: () => number, count: number): ProgramCase[];
  check(c: ProgramCase, run: ProgramRun): CheckResult[];
}
