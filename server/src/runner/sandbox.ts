import { execFile, execFileSync } from 'node:child_process';
import { dirname } from 'node:path';

export interface SandboxCaps { bwrap: boolean; systemdRun: boolean; prlimit: boolean }
export interface SandboxLimits { tasksMax: number; memoryMax: string; fileSizeBytes: number; cpuSeconds: number }

export const LIMITS: { script: SandboxLimits; c: SandboxLimits; java: SandboxLimits } = {
  script: { tasksMax: 64, memoryMax: '512M', fileSizeBytes: 1048576, cpuSeconds: 10 },
  c: { tasksMax: 64, memoryMax: '512M', fileSizeBytes: 1048576, cpuSeconds: 10 },
  java: { tasksMax: 512, memoryMax: '1G', fileSizeBytes: 1048576, cpuSeconds: 60 },
};

// Variabili che servono solo a systemd-run per raggiungere il manager utente: tolte prima del comando.
export const SESSION_BUS_VARS = ['XDG_RUNTIME_DIR', 'DBUS_SESSION_BUS_ADDRESS'] as const;

const PROBE_TIMEOUT_MS = 5000;

function probe(cmd: string, args: string[]): Promise<boolean> {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: PROBE_TIMEOUT_MS }, (err) => resolve(err === null));
  });
}

/** Rileva gli strati disponibili; ogni sonda usa le stesse opzioni che wrapCommand emetterà. */
export async function detectSandbox(): Promise<SandboxCaps> {
  const [bwrapVersion, bwrapWorks, systemdRun, prlimit] = await Promise.all([
    probe('bwrap', ['--version']),
    // --version passa anche dove i namespace utente sono disabilitati: si prova un avvio vero.
    probe('bwrap', ['--ro-bind', '/', '/', '--dev', '/dev', '--proc', '/proc', '--unshare-net', '--unshare-pid', '--die-with-parent', '--new-session', '--', 'true']),
    probe('systemd-run', ['--user', '--scope', '--quiet', '--expand-environment=no', '-p', 'TasksMax=64', '-p', 'MemoryMax=512M', '--', 'true']),
    probe('prlimit', ['--version']),
  ]);
  return { bwrap: bwrapVersion && bwrapWorks, systemdRun, prlimit };
}

export function describeSandbox(caps: SandboxCaps): string {
  const yn = (b: boolean): string => (b ? 'sì' : 'no');
  return `Sandbox: bwrap=${yn(caps.bwrap)} systemd-run=${yn(caps.systemdRun)} prlimit=${yn(caps.prlimit)}`;
}

/**
 * Avvolge il comando negli strati disponibili, nell'ordine
 * systemd-run (TasksMax/MemoryMax) → prlimit (fsize/cpu) → bwrap (fs in sola lettura, niente rete, pid namespace) → comando.
 * `unit` dà allo scope un nome, così chi esegue può fermarlo (e ucciderne i processi) a fine esecuzione.
 */
export function wrapCommand(
  cmd: string, args: string[], root: string, caps: SandboxCaps, limits: SandboxLimits, cwd: string = root, unit?: string,
): { cmd: string; args: string[] } {
  let argv = [cmd, ...args];
  if (caps.bwrap) {
    argv = [
      // --tmpfs /run nasconde /run/user/<uid>: i socket Unix (bus di sessione, agent, compositor)
      // ignorano il mount in sola lettura e attraversano --unshare-net.
      'bwrap', '--ro-bind', '/', '/', '--tmpfs', '/run', '--dev', '/dev', '--proc', '/proc', '--tmpfs', '/tmp',
      '--bind', root, root, '--chdir', cwd,
      '--unshare-net', '--unshare-pid', '--die-with-parent', '--new-session', '--', ...argv,
    ];
  }
  if (caps.prlimit) {
    argv = ['prlimit', `--fsize=${limits.fileSizeBytes}`, `--cpu=${limits.cpuSeconds}`, '--', ...argv];
  }
  if (caps.systemdRun) {
    const unset = SESSION_BUS_VARS.flatMap((v) => ['-u', v]);
    argv = [
      'systemd-run', '--user', '--scope', '--quiet', '--expand-environment=no', ...(unit ? [`--unit=${unit}`, '--collect'] : []),
      '-p', `TasksMax=${limits.tasksMax}`, '-p', `MemoryMax=${limits.memoryMax}`, '--',
      'env', ...unset, '--', ...argv,
    ];
  }
  return { cmd: argv[0]!, args: argv.slice(1) };
}

const BASE_PATH = '/usr/local/bin:/usr/bin:/bin';

function findJavaBin(): string | null {
  try {
    const p = execFileSync('which', ['java'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return p ? dirname(p) : null;
  } catch {
    return null;
  }
}

/**
 * Cartella del `java` che vede il server (calcolata una volta all'avvio). Chi lancia `java`/`javac` li prende
 * da qui per percorso assoluto: nel PATH della sandbox /usr/bin viene prima e può contenere un altro JDK.
 */
export const JAVA_BIN: string | null = findJavaBin();

const SANDBOX_PATH = JAVA_BIN && !BASE_PATH.split(':').includes(JAVA_BIN) ? `${BASE_PATH}:${JAVA_BIN}` : BASE_PATH;

/** Ambiente minimo: nessuna variabile del server viene ereditata. */
export function cleanEnv(root: string, extra: Record<string, string> = {}): Record<string, string> {
  return { PATH: SANDBOX_PATH, HOME: root, LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8', ...extra };
}
