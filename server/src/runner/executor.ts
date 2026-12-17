import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { MAX_OUTPUT_BYTES } from './limits.ts';
import { runProcess, type RunResult } from './process.ts';
import { LIMITS, SESSION_BUS_VARS, cleanEnv, wrapCommand, type SandboxCaps } from './sandbox.ts';

export interface ExecOptions {
  root: string;
  cwd: string;
  profile: 'script' | 'c' | 'java';
  timeoutMs: number;
  stdin?: string;
  env?: Record<string, string>;
}
export interface Executor { caps: SandboxCaps; exec(cmd: string, args: string[], o: ExecOptions): Promise<RunResult> }

const STOP_TIMEOUT_MS = 5000;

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
