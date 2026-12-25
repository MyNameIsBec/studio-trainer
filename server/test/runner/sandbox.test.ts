import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { LIMITS, cleanEnv, describeSandbox, wrapCommand } from '../../src/runner/sandbox.ts';
import { withWorkDir } from '../../src/runner/workdir.ts';

const all = { bwrap: true, systemdRun: true, prlimit: true };
const none = { bwrap: false, systemdRun: false, prlimit: false };

test('LIMITS per profilo', () => {
  expect(LIMITS.script).toEqual({ tasksMax: 64, memoryMax: '512M', fileSizeBytes: 1048576, cpuSeconds: 10 });
  expect(LIMITS.c).toEqual({ tasksMax: 64, memoryMax: '512M', fileSizeBytes: 1048576, cpuSeconds: 10 });
  expect(LIMITS.java).toEqual({ tasksMax: 512, memoryMax: '1G', fileSizeBytes: 1048576, cpuSeconds: 60 });
  expect(LIMITS.r).toEqual({ tasksMax: 64, memoryMax: '1G', fileSizeBytes: 16777216, cpuSeconds: 40 });
});

test('wrapCommand con tutti gli strati', () => {
  const w = wrapCommand('bash', ['s.sh'], '/tmp/so-x', all, LIMITS.script);
  expect(w.cmd).toBe('systemd-run');
  expect(w.args).toContain('TasksMax=64'); expect(w.args).toContain('--unshare-net'); expect(w.args).toContain('--fsize=1048576');
  expect(w.args.slice(-2)).toEqual(['bash', 's.sh']);
});

test('wrapCommand: /run dell\'host nascosto da un tmpfs dopo --ro-bind / /', () => {
  const a = wrapCommand('bash', [], '/tmp/so-x', all, LIMITS.script).args;
  const iRo = a.indexOf('--ro-bind'), iRun = a.indexOf('/run');
  expect(a[iRun - 1]).toBe('--tmpfs');
  expect(iRun).toBeGreaterThan(iRo);
});

test('wrapCommand: scope con nome di unità', () => {
  const w = wrapCommand('bash', [], '/tmp/so-x', all, LIMITS.script, '/tmp/so-x', 'so-run-abc');
  expect(w.args).toContain('--unit=so-run-abc');
  expect(w.args.indexOf('--unit=so-run-abc')).toBeLessThan(w.args.indexOf('--'));
});

test('wrapCommand: systemd-run senza espansione delle variabili (F4)', () => {
  const w = wrapCommand('bash', ['-c', 'echo $$'], '/tmp/so-x', all, LIMITS.script);
  expect(w.args).toContain('--expand-environment=no');
  expect(w.args.slice(-3)).toEqual(['bash', '-c', 'echo $$']);
});

test('wrapCommand: ordine degli strati systemd-run → prlimit → bwrap → comando', () => {
  const w = wrapCommand('java', ['Main'], '/tmp/so-x', all, LIMITS.java, '/tmp/so-x/work');
  const a = [w.cmd, ...w.args];
  const iPrlimit = a.indexOf('prlimit'), iBwrap = a.indexOf('bwrap'), iCmd = a.lastIndexOf('java');
  expect(a[0]).toBe('systemd-run');
  expect(iPrlimit).toBeGreaterThan(0); expect(iBwrap).toBeGreaterThan(iPrlimit); expect(iCmd).toBeGreaterThan(iBwrap);
  expect(a).toContain('TasksMax=512'); expect(a).toContain('MemoryMax=1G'); expect(a).toContain('--cpu=60');
  expect(a.slice(a.indexOf('--bind'), a.indexOf('--bind') + 3)).toEqual(['--bind', '/tmp/so-x', '/tmp/so-x']);
  expect(a.slice(a.indexOf('--chdir'), a.indexOf('--chdir') + 2)).toEqual(['--chdir', '/tmp/so-x/work']);
});

test('wrapCommand: --chdir di default è root (F7)', () => {
  const w = wrapCommand('bash', [], '/tmp/so-y', { bwrap: true, systemdRun: false, prlimit: false }, LIMITS.script);
  expect(w.cmd).toBe('bwrap');
  expect(w.args.slice(w.args.indexOf('--chdir'), w.args.indexOf('--chdir') + 2)).toEqual(['--chdir', '/tmp/so-y']);
});

test('wrapCommand: solo prlimit', () => {
  const w = wrapCommand('bash', ['s.sh'], '/r', { bwrap: false, systemdRun: false, prlimit: true }, LIMITS.script);
  expect(w).toEqual({ cmd: 'prlimit', args: ['--fsize=1048576', '--cpu=10', '--', 'bash', 's.sh'] });
});

test('wrapCommand senza strati è il comando nudo', () => {
  expect(wrapCommand('bash', ['s.sh'], '/r', none, LIMITS.script)).toEqual({ cmd: 'bash', args: ['s.sh'] });
});

test('cleanEnv non eredita variabili del server', () => {
  process.env.SEGRETO = 'x';
  const e = cleanEnv('/r');
  expect(e.SEGRETO).toBeUndefined(); expect(e).toMatchObject({ HOME: '/r', LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' });
  expect(e.PATH!.startsWith('/usr/local/bin:/usr/bin:/bin')).toBe(true);
  delete process.env.SEGRETO;
});

test('cleanEnv: variabili extra', () => {
  expect(cleanEnv('/r', { SO_SEED: '7' })).toMatchObject({ HOME: '/r', SO_SEED: '7' });
});

test('describeSandbox per il log di avvio', () => {
  expect(describeSandbox(all)).toBe('Sandbox: bwrap=sì systemd-run=sì prlimit=sì');
  expect(describeSandbox({ bwrap: false, systemdRun: true, prlimit: false })).toBe('Sandbox: bwrap=no systemd-run=sì prlimit=no');
});

const fixtureDir = mkdtempSync(join(tmpdir(), 'so-fixture-'));
writeFileSync(join(fixtureDir, 'a.txt'), 'A\n');
mkdirSync(join(fixtureDir, 'sub'));
writeFileSync(join(fixtureDir, 'sub', 'b.txt'), 'B\n');
afterAll(() => rmSync(fixtureDir, { recursive: true, force: true }));

test('withWorkDir copia le fixture e pulisce', async () => {
  let seen = '';
  await withWorkDir([fixtureDir], async (root, work) => {
    seen = root;
    expect(work).toBe(join(root, 'work'));
    expect(root.startsWith(join(tmpdir(), 'so-'))).toBe(true);
    expect(readFileSync(join(work, 'a.txt'), 'utf8')).toBe('A\n');
    expect(readFileSync(join(work, 'sub', 'b.txt'), 'utf8')).toBe('B\n');
  });
  expect(existsSync(seen)).toBe(false);
});

test('withWorkDir senza fixture: work vuota', async () => {
  await withWorkDir([], async (_root, work) => { expect(existsSync(work)).toBe(true); });
});

test('withWorkDir pulisce anche su eccezione', async () => {
  let seen = '';
  await expect(withWorkDir([], async (root) => { seen = root; throw new Error('boom'); })).rejects.toThrow('boom');
  expect(seen).not.toBe('');
  expect(existsSync(seen)).toBe(false);
});

test.each(['000', '444', '555'])('withWorkDir pulisce anche cartelle con permessi %s, senza toccare ciò che sta fuori', async (octal) => {
  const mode = parseInt(octal, 8);
  const outside = mkdtempSync(join(tmpdir(), 'so-fuori-'));
  writeFileSync(join(outside, 'f.txt'), 'intatto');
  chmodSync(outside, 0o500);
  try {
    let seen = '';
    const r = await withWorkDir([], async (root, work) => {
      seen = root;
      mkdirSync(join(work, 'a/b'), { recursive: true });
      writeFileSync(join(work, 'a/b/x.txt'), 'x');
      symlinkSync(outside, join(work, 'a/link'));
      symlinkSync(join(outside, 'f.txt'), join(work, 'a/link-file'));
      for (const d of ['a/b', 'a', '.']) chmodSync(join(work, d), mode);
      chmodSync(root, mode);
      return 'esito';
    });
    expect(r).toBe('esito');
    expect(existsSync(seen)).toBe(false);
    expect(statSync(outside).mode & 0o777).toBe(0o500);
    expect(readFileSync(join(outside, 'f.txt'), 'utf8')).toBe('intatto');
  } finally {
    chmodSync(outside, 0o700);
    rmSync(outside, { recursive: true, force: true });
  }
});
