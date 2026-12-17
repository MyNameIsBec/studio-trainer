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

/** Variabili per raggiungere il manager systemd utente; wrapCommand le toglie prima del comando. */
function sessionBusEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const v of SESSION_BUS_VARS) {
    const value = process.env[v];
    if (value !== undefined) env[v] = value;
  }
  return env;
}

export function createExecutor(caps: SandboxCaps): Executor {
  return {
    caps,
    exec(cmd, args, o) {
      const w = wrapCommand(cmd, args, o.root, caps, LIMITS[o.profile], o.cwd);
      const env = { ...cleanEnv(o.root, o.env), ...(caps.systemdRun ? sessionBusEnv() : {}) };
      return runProcess({
        cmd: w.cmd, args: w.args, cwd: o.cwd, env, stdin: o.stdin, timeoutMs: o.timeoutMs, maxOutputBytes: MAX_OUTPUT_BYTES,
      });
    },
  };
}
