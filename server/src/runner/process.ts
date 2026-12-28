import { execFile, spawn } from 'node:child_process';
import type { Readable } from 'node:stream';
import { WINDOWS } from './platform.ts';

export type RunStatus = 'ok' | 'timeout' | 'spawn-error';
export interface RunSpec {
  cmd: string;
  args: string[];
  cwd: string;
  env: Record<string, string>;
  stdin?: string;
  timeoutMs: number;
  maxOutputBytes: number;
}
export interface RunResult {
  status: RunStatus;
  exitCode: number | null;
  signal: string | null;
  stdout: string;
  stderr: string;
  stdoutTruncated: boolean;
  stderrTruncated: boolean;
  durationMs: number;
}

// Attesa massima della chiusura delle pipe dopo l'uscita del processo principale.
const PIPE_CLOSE_CAP_MS = 500;

/** Taglia a `max` byte arretrando fino all'inizio di un carattere UTF-8 (mai caratteri spezzati). */
export function truncateUtf8(buf: Buffer, max: number): { text: string; truncated: boolean } {
  if (buf.length <= max) return { text: buf.toString('utf8'), truncated: false };
  let end = max;
  while (end > 0 && (buf[end]! & 0xc0) === 0x80) end--;
  return { text: buf.subarray(0, end).toString('utf8'), truncated: true };
}

interface Collector { chunks: Buffer[]; size: number; overflow: boolean; closed: Promise<void> }

// Byte extra conservati oltre il limite: servono a truncateUtf8 per riconoscere un carattere spezzato al confine.
const UTF8_SLACK = 3;

function collect(stream: Readable, max: number): Collector {
  const c: Collector = { chunks: [], size: 0, overflow: false, closed: Promise.resolve() };
  stream.on('data', (chunk: Buffer) => {
    const room = max + UTF8_SLACK - c.size;
    if (room > 0) {
      const part = chunk.length > room ? chunk.subarray(0, room) : chunk;
      c.chunks.push(part);
      c.size += part.length;
    }
    if (chunk.length > room) c.overflow = true; // il resto viene scartato, lo stream resta drenato
  });
  c.closed = new Promise((res) => { stream.once('close', () => res()); });
  return c;
}

function finish(c: Collector, max: number): { text: string; truncated: boolean } {
  const r = truncateUtf8(Buffer.concat(c.chunks), max);
  // Su Windows gli a capo sono \r\n: i correttori confrontano con \n.
  return { text: WINDOWS ? r.text.replaceAll('\r\n', '\n') : r.text, truncated: r.truncated || c.overflow };
}

/** Su Windows non ci sono gruppi di processi: `taskkill /T` segue i figli, finché il padre è vivo. */
function killTree(pid: number): void {
  execFile('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true }, () => { /* già terminato */ });
}

function killGroup(pid: number | undefined): void {
  if (pid === undefined) return;
  try { process.kill(-pid, 'SIGKILL'); } catch { /* gruppo già terminato */ }
}

export function runProcess(spec: RunSpec): Promise<RunResult> {
  const t0 = Date.now();
  return new Promise((resolve) => {
    const empty = (): RunResult => ({
      status: 'spawn-error', exitCode: null, signal: null, stdout: '', stderr: '',
      stdoutTruncated: false, stderrTruncated: false, durationMs: Date.now() - t0,
    });
    let child;
    try {
      child = spawn(spec.cmd, spec.args, { cwd: spec.cwd, env: spec.env, detached: !WINDOWS, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    } catch {
      resolve(empty());
      return;
    }
    const out = collect(child.stdout, spec.maxOutputBytes);
    const err = collect(child.stderr, spec.maxOutputBytes);
    let timedOut = false;
    let settled = false;

    child.stdin.on('error', () => { /* EPIPE: il processo non legge lo stdin */ });
    child.stdin.end(spec.stdin ?? '');

    const timer = setTimeout(() => { timedOut = true; if (WINDOWS && child.pid !== undefined) killTree(child.pid); else killGroup(child.pid); }, spec.timeoutMs);

    child.once('error', () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(empty());
    });

    child.once('exit', (exitCode, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (!WINDOWS) killGroup(child.pid); // elimina i discendenti rimasti che tengono aperte le pipe
      const cap = new Promise<void>((res) => setTimeout(res, PIPE_CLOSE_CAP_MS).unref());
      // Dopo il cap cede un giro dell'event loop, così i dati già arrivati vengono comunque letti.
      void Promise.race([Promise.all([out.closed, err.closed]), cap]).then(() => new Promise<void>((r) => setImmediate(r))).then(() => {
        const o = finish(out, spec.maxOutputBytes);
        const e = finish(err, spec.maxOutputBytes);
        resolve({
          status: timedOut ? 'timeout' : 'ok', exitCode, signal,
          stdout: o.text, stderr: e.text, stdoutTruncated: o.truncated, stderrTruncated: e.truncated,
          durationMs: Date.now() - t0,
        });
      });
    });
  });
}
