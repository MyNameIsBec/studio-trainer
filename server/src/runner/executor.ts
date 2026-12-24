import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { MAX_OUTPUT_BYTES } from './limits.ts';
import { runProcess, type RunResult } from './process.ts';
import { LIMITS, SESSION_BUS_VARS, cleanEnv, neverStarted, wrapCommand, type SandboxCaps } from './sandbox.ts';
import { withWorkDir } from './workdir.ts';

export interface ExecOptions {
  root: string;
  cwd: string;
  profile: 'script' | 'c' | 'java' | 'r';
  timeoutMs: number;
  stdin?: string;
  env?: Record<string, string>;
}
export interface Executor { caps: SandboxCaps; exec(cmd: string, args: string[], o: ExecOptions): Promise<RunResult> }

const STOP_TIMEOUT_MS = 5000;
const PROBE_TIMEOUT_MS = 5000;

/** Variabili per raggiungere il manager systemd utente; wrapCommand le toglie prima del comando. */
function sessionBusEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const v of SESSION_BUS_VARS) {
    const value = process.env[v];
    if (value !== undefined) env[v] = value;
  }
  return env;
}

/**
 * Ferma lo scope dell'esecuzione: uccide ciò che è sfuggito al kill del gruppo (es. `setsid` quando manca
 * il pid namespace di bwrap). Errori ignorati: lo scope può essere già sparito.
 */
function stopScope(unit: string, busEnv: Record<string, string>): Promise<void> {
  return new Promise((resolve) => {
    execFile('systemctl', ['--user', 'stop', `${unit}.scope`],
      { env: { PATH: '/usr/bin:/bin', ...busEnv }, timeout: STOP_TIMEOUT_MS }, () => resolve());
  });
}

export function createExecutor(caps: SandboxCaps): Executor {
  return {
    caps,
    async exec(cmd, args, o) {
      const unit = caps.systemdRun ? `so-run-${randomUUID()}` : undefined;
      const busEnv = caps.systemdRun ? sessionBusEnv() : {};
      const w = wrapCommand(cmd, args, o.root, caps, LIMITS[o.profile], o.cwd, unit);
      try {
        return await runProcess({
          cmd: w.cmd, args: w.args, cwd: o.cwd, env: { ...cleanEnv(o.root, o.env), ...busEnv },
          stdin: o.stdin, timeoutMs: o.timeoutMs, maxOutputBytes: MAX_OUTPUT_BYTES,
        });
      } finally {
        if (unit) await stopScope(unit, busEnv);
      }
    },
  };
}

/**
 * Vero se il codice dello studente non è partito per un guasto della sandbox. Lo stderr è suo e può imitarne l'errore: a
 * deciderlo è un comando nostro, nella stessa sandbox ma in una cartella nuova (la sua può averla cancellata o chiusa).
 */
export async function didNotStart(r: RunResult, executor: Executor, profile: ExecOptions['profile']): Promise<boolean> {
  if (r.status === 'spawn-error') return true;
  if (!neverStarted(r)) return false;
  return withWorkDir([], async (root, work) => neverStarted(await executor.exec('true', [], { root, cwd: work, profile, timeoutMs: PROBE_TIMEOUT_MS })));
}
