import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterAll, describe, expect, test } from 'vitest';
import { runProcess, truncateUtf8 } from '../../src/runner/process.ts';
import {
  C_RUN_TIMEOUT_MS, COMPILE_TIMEOUT_MS, JAVA_TIMEOUT_MS, KILL_GRACE_MS, MAX_OUTPUT_BYTES, SCRIPT_TIMEOUT_MS,
} from '../../src/runner/limits.ts';

const tmp = mkdtempSync(join(tmpdir(), 'so-proc-'));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
const base = { cwd: tmp, env: { PATH: '/usr/bin:/bin', LANG: 'C.UTF-8' }, timeoutMs: 5000, maxOutputBytes: 65536 };

describe('runProcess', () => {
  test('limiti', () => {
    expect([SCRIPT_TIMEOUT_MS, JAVA_TIMEOUT_MS, C_RUN_TIMEOUT_MS, COMPILE_TIMEOUT_MS, MAX_OUTPUT_BYTES, KILL_GRACE_MS])
      .toEqual([5000, 20000, 5000, 20000, 65536, 200]);
  });
  test('exit code e output', async () => {
    const r = await runProcess({ ...base, cmd: 'bash', args: ['-c', 'echo ciao; echo err >&2; exit 3'] });
    expect(r).toMatchObject({ status: 'ok', exitCode: 3, stdout: 'ciao\n', stderr: 'err\n', stdoutTruncated: false });
  });
  test('stdin', async () => {
    expect((await runProcess({ ...base, cmd: 'cat', args: [], stdin: 'a\nb\n' })).stdout).toBe('a\nb\n');
  });
  test('loop infinito: timeout entro 6500 ms', async () => {
    const t0 = Date.now();
    const r = await runProcess({ ...base, cmd: 'bash', args: ['-c', 'while :; do :; done'] });
    expect(r.status).toBe('timeout');
    expect(Date.now() - t0).toBeLessThan(6500);
  });
  test('figlio in background non blocca e non sopravvive', async () => {
    const t0 = Date.now();
    const marker = `sleep 3001.${process.pid}`; // unico per esecuzione: pgrep non vede processi altrui
    const r = await runProcess({ ...base, cmd: 'bash', args: ['-c', `${marker} & echo fatto`] });
    expect(r).toMatchObject({ status: 'ok', exitCode: 0, stdout: 'fatto\n' });
    expect(Date.now() - t0).toBeLessThan(2000);
    await sleep(300);
    expect(spawnSync('pgrep', ['-f', marker]).status).toBe(1);
  });
  test('troncamento a 64 KB senza spezzare UTF-8', async () => {
    const r = await runProcess({ ...base, cmd: 'bash', args: ['-c', "for i in $(seq 70000); do printf 'è'; done"] });
    expect(r.stdoutTruncated).toBe(true);
    expect(Buffer.byteLength(r.stdout)).toBeLessThanOrEqual(65536);
    expect(r.stdout.endsWith('è')).toBe(true);
    expect(r.stdout.includes('�')).toBe(false);
  });
  test('troncamento UTF-8 con offset dispari', async () => {
    const r = await runProcess({ ...base, cmd: 'bash', args: ['-c', "printf a; for i in $(seq 70000); do printf 'è'; done"] });
    expect(r.stdoutTruncated).toBe(true);
    expect(Buffer.byteLength(r.stdout)).toBeLessThanOrEqual(65536);
    expect(r.stdout.includes('�')).toBe(false);
  });
  test('output enorme (yes) non blocca', async () => {
    const r = await runProcess({ ...base, timeoutMs: 1000, cmd: 'yes', args: [] });
    expect(r.status).toBe('timeout');
    expect(r.stdout.length).toBe(65536);
  });
  test('comando inesistente', async () => {
    expect((await runProcess({ ...base, cmd: '/nope', args: [] })).status).toBe('spawn-error');
  });
});

describe('truncateUtf8', () => {
  test('sotto il limite', () => {
    expect(truncateUtf8(Buffer.from('ciao'), 10)).toEqual({ text: 'ciao', truncated: false });
  });
  test('arretra su inizio carattere', () => {
    // 'è' = 2 byte: limite 3 su "aèè" (5 byte) taglia a "aè"
    expect(truncateUtf8(Buffer.from('aèè'), 3)).toEqual({ text: 'aè', truncated: true });
    expect(truncateUtf8(Buffer.from('aèè'), 2)).toEqual({ text: 'a', truncated: true });
  });
});
