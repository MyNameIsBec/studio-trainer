import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { ensureNativeHelpers, type NativeHelpers } from '../../src/program/native.ts';

const dataDir = mkdtempSync(join(tmpdir(), 'so-native-'));
let helpers: NativeHelpers;
let work: string;
beforeAll(async () => {
  helpers = await ensureNativeHelpers(dataDir);
  work = mkdtempSync(join(tmpdir(), 'so-native-work-'));
});
afterAll(() => { rmSync(dataDir, { recursive: true, force: true }); rmSync(work, { recursive: true, force: true }); });

function compile(name: string, src: string): string {
  writeFileSync(join(work, `${name}.c`), src);
  execFileSync('gcc', ['-Wall', '-o', join(work, name), join(work, `${name}.c`)]);
  return `./${name}`;
}

const H = '#include <stdio.h>\n#include <stdlib.h>\n#include <unistd.h>\n#include <signal.h>\n#include <sys/wait.h>\n';

test('ensureNativeHelpers compila in data/bin e non ricompila se il sorgente non cambia', async () => {
  expect(helpers.reaper).toBe(join(dataDir, 'bin', 'reaper'));
  expect(helpers.fdcheck).toBe(join(dataDir, 'bin', 'fdcheck.so'));
  const m1 = statSync(helpers.reaper).mtimeMs;
  const again = await ensureNativeHelpers(dataDir);
  expect(again).toEqual(helpers);
  expect(statSync(helpers.reaper).mtimeMs).toBe(m1);
  // impronta diversa (sorgente cambiato) → ricompila
  writeFileSync(join(dataDir, 'bin', 'reaper.sha256'), 'vecchia\n');
  await ensureNativeHelpers(dataDir);
  expect(readFileSync(join(dataDir, 'bin', 'reaper.sha256'), 'utf8').trim()).toMatch(/^[0-9a-f]{64}$/);
});

test('reaper conta i figli non attesi', async () => {
  // due figli che fanno sleep 0.1 e exit; il padre ne attende uno solo
  const prog = compile('due', `${H}int main(void){ for(int i=0;i<2;i++){ if(fork()==0){ usleep(100000); exit(0);} } wait(NULL); return 0; }`);
  execFileSync(helpers.reaper, [prog], { cwd: work });
  expect(JSON.parse(readFileSync(join(work, 'reaper.json'), 'utf8'))).toEqual({ exitCode: 0, signal: null, unwaited: 1 });
});

test('reaper: codice d\'uscita del programma, segnale, nipoti orfani contati', async () => {
  const prog = compile('nipote', `${H}int main(void){ if(fork()==0){ if(fork()==0){ usleep(100000); exit(0);} exit(0);} wait(NULL); return 3; }`);
  let status: number | null = null;
  try { execFileSync(helpers.reaper, [prog], { cwd: work }); } catch (e) { status = (e as { status: number }).status; }
  expect(status).toBe(3);
  expect(JSON.parse(readFileSync(join(work, 'reaper.json'), 'utf8'))).toEqual({ exitCode: 3, signal: null, unwaited: 1 });
  const killed = compile('killed', `${H}int main(void){ raise(SIGKILL); return 0; }`);
  try { execFileSync(helpers.reaper, [killed], { cwd: work }); } catch { /* 128+9 */ }
  expect(JSON.parse(readFileSync(join(work, 'reaper.json'), 'utf8'))).toEqual({ exitCode: null, signal: 9, unwaited: 0 });
});

test('reaper: non segue un symlink lasciato al posto di reaper.json, scrive il nonce e lo toglie all\'ambiente', async () => {
  const target = join(work, 'bersaglio.txt');
  writeFileSync(target, 'intatto');
  const prog = compile('env', `${H}int main(void){ unlink("reaper.json"); symlink("bersaglio.txt", "reaper.json"); const char *n = getenv("REAPER_NONCE"); printf("%s|%s\\n", n ? n : "-", getenv("LD_PRELOAD") ? "pre" : "-"); return 0; }`);
  const out = execFileSync(helpers.reaper, [prog], { cwd: work, env: { PATH: '/usr/bin:/bin', REAPER_NONCE: 'segreto123' }, encoding: 'utf8' });
  expect(out).toBe('-|-\n');
  expect(readFileSync(target, 'utf8')).toBe('intatto');
  expect(statSync(join(work, 'reaper.json')).isFile()).toBe(true);
  expect(JSON.parse(readFileSync(join(work, 'reaper.json'), 'utf8'))).toEqual({ exitCode: 0, signal: null, unwaited: 0, nonce: 'segreto123' });
});

test('fdcheck segnala la pipe lasciata aperta', async () => {
  // pipe(); fork; nessuna close → FDCHECK_OUT contiene 2 righe per il padre
  const prog = compile('pipe', `${H}int main(void){ int fd[2]; pipe(fd); printf("%d\\n", getpid()); fflush(stdout); if(fork()==0){ exit(0);} wait(NULL); return 0; }`);
  const out = join(work, 'fdcheck.txt');
  const stdout = execFileSync(prog, [], { cwd: work, env: { PATH: '/usr/bin:/bin', LD_PRELOAD: helpers.fdcheck, FDCHECK_OUT: out }, encoding: 'utf8' });
  const parent = stdout.trim();
  const lines = readFileSync(out, 'utf8').trim().split('\n');
  const pipeLines = lines.filter((l) => /^\d+ \d+$/.test(l));
  expect(pipeLines.filter((l) => l.startsWith(`${parent} `)).sort()).toEqual([`${parent} 3`, `${parent} 4`]);
  expect(pipeLines).toHaveLength(4); // anche il figlio esce con i due fd aperti
  expect(lines).toContain(`S ${parent} ${process.pid} pipe`);
  expect(lines.some((l) => new RegExp(`^F \\d+ ${parent}$`).test(l))).toBe(true);
});

test('fdcheck: nessuna riga di pipe se tutte le estremità sono chiuse', async () => {
  const prog = compile('chiuse', `${H}int main(void){ int fd[2]; pipe(fd); close(fd[0]); close(fd[1]); return 0; }`);
  const out = join(work, 'fdcheck2.txt');
  execFileSync(prog, [], { cwd: work, env: { PATH: '/usr/bin:/bin', LD_PRELOAD: helpers.fdcheck, FDCHECK_OUT: out } });
  expect(readFileSync(out, 'utf8').trim().split('\n')).toEqual([expect.stringMatching(/^S \d+ \d+ chiuse$/)]);
});
