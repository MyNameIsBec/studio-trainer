import { spawnSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterAll, expect, test, vi } from 'vitest';
import { createExecutor } from '../../src/runner/executor.ts';
import { detectSandbox } from '../../src/runner/sandbox.ts';
import { withWorkDir } from '../../src/runner/workdir.ts';

// Gli scope avviati da questo file, riconosciuti dal loro uuid: quelli di un'altra suite in corso non c'entrano.
const uuids = vi.hoisted((): string[] => []);
vi.mock('node:crypto', async (original) => {
  const crypto = await original<typeof import('node:crypto')>();
  return { ...crypto, randomUUID: () => { const id = crypto.randomUUID(); uuids.push(id); return id; } };
});

const caps = await detectSandbox();
// Marcatori unici per esecuzione (F3): pgrep -f non deve vedere processi altrui.
const tag = String(process.pid);
const setsidMarker = `sleep 3011.${tag}`;
const bombMarker = `sobomb-marker-${tag}`;
const bombSleep = `sleep 3021.${tag}`;
const loopMarker = `soloop-marker-${tag}`;
const degradedMarker = `sleep 3041.${tag}`;
const homeProbe = join(homedir(), 'so-trainer-probe');

afterAll(() => {
  // Rete di sicurezza: se un test fallisce a metà, niente processi superstiti con i nostri marcatori.
  for (const m of [setsidMarker, bombMarker, bombSleep, loopMarker, degradedMarker]) spawnSync('pkill', ['-KILL', '-f', m]);
});

const alive = (m: string): boolean => spawnSync('pgrep', ['-f', m]).status === 0;

test('detectSandbox: tre flag booleani', () => {
  expect(Object.keys(caps).sort()).toEqual(['bwrap', 'prlimit', 'systemdRun']);
  for (const v of Object.values(caps)) expect(typeof v).toBe('boolean');
});

test('senza sandbox: env pulito, HOME=root, cwd=work', async () => {
  process.env.SEGRETO = 'x';
  try {
    const ex = createExecutor({ bwrap: false, systemdRun: false, prlimit: false });
    const r = await withWorkDir([], (root, work) =>
      ex.exec('bash', ['-c', 'pwd; echo "H=$HOME"; echo "S=${SEGRETO-assente}"; echo "L=$LC_ALL"'], { root, cwd: work, profile: 'script', timeoutMs: 5000 })
        .then((res) => ({ res, root, work })));
    expect(r.res.status).toBe('ok');
    expect(r.res.stdout).toBe(`${r.work}\nH=${r.root}\nS=assente\nL=C.UTF-8\n`);
  } finally { delete process.env.SEGRETO; }
});

test('stdin e variabili extra arrivano al comando', async () => {
  const r = await withWorkDir([], (root, work) => createExecutor(caps).exec('bash', ['-c', 'read x; echo "$x-$SO_EXTRA"'],
    { root, cwd: work, profile: 'script', timeoutMs: 5000, stdin: 'riga\n', env: { SO_EXTRA: 'e' } }));
  expect(r).toMatchObject({ status: 'ok', exitCode: 0, stdout: 'riga-e\n' });
});

test.runIf(caps.bwrap)('sandbox: cwd=work, HOME=root, niente variabili del bus di sessione', async () => {
  const r = await withWorkDir([], (root, work) => createExecutor(caps)
    .exec('bash', ['-c', 'pwd; echo "H=$HOME"; env | cut -d= -f1 | sort | tr "\\n" " "'], { root, cwd: work, profile: 'script', timeoutMs: 5000 })
    .then((res) => ({ res, root, work })));
  const [pwd, home, names] = r.res.stdout.split('\n');
  expect(pwd).toBe(r.work);
  expect(home).toBe(`H=${r.root}`);
  expect(names).not.toContain('XDG_RUNTIME_DIR');
  expect(names).not.toContain('DBUS_SESSION_BUS_ADDRESS');
  expect(names).not.toContain('SEGRETO');
});

test.runIf(caps.bwrap && caps.systemdRun)('$ non viene espanso da systemd-run (F4)', async () => {
  const r = await withWorkDir([], (root, work) => createExecutor(caps).exec('bash', ['-c', 'echo $$'], { root, cwd: work, profile: 'script', timeoutMs: 5000 }));
  expect(r.status).toBe('ok');
  expect(r.stdout).toMatch(/^\d+\n$/);
});

test.runIf(caps.bwrap)('nessuna rete nella sandbox', async () => {
  const r = await withWorkDir([], (root, work) => createExecutor(caps).exec('bash', ['-c', 'exec 3<>/dev/tcp/1.1.1.1/80 && echo connesso'], { root, cwd: work, profile: 'script', timeoutMs: 5000 }));
  expect(r.stdout).not.toContain('connesso'); expect(r.exitCode).not.toBe(0);
});

test.runIf(caps.bwrap)('scrittura fuori da root negata', async () => {
  // F6: $HOME/.. è dentro il tmpfs /tmp della sandbox: si verifica solo che sull'host non compaia nulla.
  const probeName = `x-${tag}`;
  const hostX = join(tmpdir(), probeName);
  expect(existsSync(hostX)).toBe(false);
  expect(existsSync(homeProbe)).toBe(false);
  try {
    await withWorkDir([], (root, work) => createExecutor(caps).exec('bash', ['-c', `touch "$HOME/../${probeName}"`], { root, cwd: work, profile: 'script', timeoutMs: 5000 }));
    expect(existsSync(hostX)).toBe(false);
    const r = await withWorkDir([], (root, work) => createExecutor(caps).exec('touch', [homeProbe], { root, cwd: work, profile: 'script', timeoutMs: 5000 }));
    expect(r.exitCode).not.toBe(0);
    expect(existsSync(homeProbe)).toBe(false);
  } finally {
    if (existsSync(homeProbe)) rmSync(homeProbe);
  }
});

test.runIf(caps.bwrap)('scrittura dentro work consentita', async () => {
  const r = await withWorkDir([], (root, work) => createExecutor(caps)
    .exec('bash', ['-c', 'echo dato > out.txt && cat out.txt'], { root, cwd: work, profile: 'script', timeoutMs: 5000 })
    .then((res) => ({ res, present: existsSync(join(work, 'out.txt')) })));
  expect(r.res.stdout).toBe('dato\n');
  expect(r.present).toBe(true);
});

test.runIf(caps.bwrap)('setsid sleep non sopravvive', async () => {
  const t0 = Date.now();
  const r = await withWorkDir([], (root, work) => createExecutor(caps).exec('bash', ['-c', `setsid ${setsidMarker} & sleep 0.3; echo ok`], { root, cwd: work, profile: 'script', timeoutMs: 5000 }));
  expect(r).toMatchObject({ status: 'ok', exitCode: 0, stdout: 'ok\n' });
  expect(Date.now() - t0).toBeLessThan(2000);
  await sleep(300);
  expect(spawnSync('pgrep', ['-f', setsidMarker]).status).toBe(1);
});

test.runIf(caps.bwrap)('loop infinito nella sandbox: timeout entro 6500 ms, nessun superstite', async () => {
  const t0 = Date.now();
  const r = await withWorkDir([], (root, work) => createExecutor(caps).exec('bash', ['-c', 'while :; do :; done', loopMarker], { root, cwd: work, profile: 'script', timeoutMs: 5000 }));
  expect(r.status).toBe('timeout');
  expect(Date.now() - t0).toBeLessThan(6500);
  await sleep(300);
  expect(alive(loopMarker)).toBe(false);
});

test.runIf(caps.systemdRun && caps.bwrap)('fork bomb contenuta', async () => {
  const t0 = Date.now();
  const r = await withWorkDir([], (root, work) => createExecutor(caps).exec('bash', ['-c', `while :; do ${bombSleep} & done`, bombMarker], { root, cwd: work, profile: 'c', timeoutMs: 5000 }));
  expect(Date.now() - t0).toBeLessThan(6500);
  expect(r.status === 'timeout' || r.exitCode !== 0).toBe(true);
  await sleep(500);
  expect(alive(bombMarker)).toBe(false);
  expect(alive(bombSleep)).toBe(false);
});

test.runIf(caps.bwrap)('/run dell\'host non visibile: niente bus di sessione né systemd-run verso l\'host', async () => {
  const uid = process.getuid!();
  const r = await withWorkDir([], (root, work) => createExecutor(caps).exec('bash', ['-c',
    `test -e /run/user/${uid}/bus && echo bus-visibile; XDG_RUNTIME_DIR=/run/user/${uid} systemd-run --user --quiet --wait -- true 2>/dev/null && echo fuga`],
  { root, cwd: work, profile: 'script', timeoutMs: 5000 }));
  expect(r.status).toBe('ok');
  expect(r.stdout).not.toContain('bus-visibile');
  expect(r.stdout).not.toContain('fuga');
});

test.runIf(caps.bwrap)('java funziona nella sandbox con /run vuoto', async () => {
  const r = await withWorkDir([], (root, work) => createExecutor(caps).exec('java', ['-version'], { root, cwd: work, profile: 'java', timeoutMs: 20000 }));
  expect(r).toMatchObject({ status: 'ok', exitCode: 0 });
});

/** Gli scope di questo file che systemd conosce ancora. */
const ownScopes = (): string[] => {
  const r = spawnSync('systemctl', ['--user', 'list-units', '--all', '--no-legend', 'so-run-*'], { encoding: 'utf8' });
  expect(r.status).toBe(0); // un elenco non riuscito sembrerebbe "nessuno scope"
  return uuids.filter((id) => r.stdout.includes(`so-run-${id}.scope`));
};

test.runIf(caps.systemdRun)('lo scope si vede mentre il comando gira (i controlli qui sotto non sono a vuoto)', async () => {
  const before = uuids.length;
  const seen = await withWorkDir([], async (root, work) => {
    const running = createExecutor(caps).exec('sleep', ['2'], { root, cwd: work, profile: 'script', timeoutMs: 5000 });
    let found: string[] = [];
    for (let i = 0; i < 15 && found.length === 0; i++) { await sleep(100); found = ownScopes(); }
    await running;
    return found;
  });
  expect(uuids).toHaveLength(before + 1);
  expect(seen).toEqual([uuids.at(-1)]);
  expect(ownScopes()).toEqual([]);
});

test.runIf(caps.systemdRun)('modalità degradata (systemd-run senza bwrap): setsid non sopravvive, scope fermato', async () => {
  const degraded = { bwrap: false, systemdRun: true, prlimit: caps.prlimit };
  const r = await withWorkDir([], (root, work) => createExecutor(degraded).exec('bash', ['-c', `setsid ${degradedMarker} & sleep 0.3; echo ok`], { root, cwd: work, profile: 'script', timeoutMs: 5000 }));
  expect(r).toMatchObject({ status: 'ok', exitCode: 0, stdout: 'ok\n' });
  await sleep(300);
  expect(alive(degradedMarker)).toBe(false);
  expect(ownScopes()).toEqual([]);
});

test.runIf(caps.systemdRun && caps.bwrap)('nessuno scope so-run-* rimasto dopo le esecuzioni', () => {
  expect(ownScopes()).toEqual([]);
});
