/** Un esito `error` dovuto al computer (sandbox, Java) non diventa un tentativo dello studente. */
import { readFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import os from 'node:os';
import { join } from 'node:path';
import Fastify from 'fastify';
import { expect, test } from 'vitest';
import type { GradeReport, ProgramChecker } from '@so/shared';
import { attemptOutcome, registerExerciseRoutes } from '../../src/exercises/routes.ts';
import type { CodeExerciseModule } from '../../src/exercises/types.ts';
import { gradeMonitor, type MonitorExercise } from '../../src/monitor/grader.ts';
import { gradeProgram, type ProgramExercise } from '../../src/program/grader.ts';
import type { Executor } from '../../src/runner/executor.ts';
import { gradeScript, type ScriptExercise } from '../../src/script/grader.ts';
import { openStore } from '../../src/store/db.ts';
import { createExecutor } from '../../src/runner/executor.ts';
import { detectSandbox, neverStarted, type SandboxCaps } from '../../src/runner/sandbox.ts';
import { withWorkDir } from '../../src/runner/workdir.ts';

const executor = (status: 'spawn-error' | 'ok'): Executor => ({
  caps: { bwrap: false, systemdRun: false, prlimit: false },
  exec: async () => ({ status, exitCode: 0, signal: null, stdout: '', stderr: '', stdoutTruncated: false, stderrTruncated: false, durationMs: 0 }),
});

test('i correttori segnano gli errori che non dipendono dallo studente', async () => {
  const script = { id: 's', cases: [{ name: 'c', args: [], setup: { processes: ['x'] }, expect: { exit: 0 } }] } as unknown as ScriptExercise;
  expect(await gradeScript(script, os.tmpdir(), 'true', executor('ok'))).toMatchObject({ outcome: 'error', infrastructure: true });
  const plain = { id: 's', cases: [{ name: 'c', args: [], expect: { exit: 0 } }] } as unknown as ScriptExercise;
  expect(await gradeScript(plain, os.tmpdir(), 'true', executor('spawn-error'))).toMatchObject({ outcome: 'error', infrastructure: true });

  const program = { id: 'p', language: 'java', requiredCalls: [] } as unknown as ProgramExercise;
  expect(await gradeProgram(program, undefined as never, '', { executor: executor('ok'), javaBin: null } as never))
    .toMatchObject({ outcome: 'error', infrastructure: true });
  const c = { id: 'p', language: 'c', fileName: 'a.c', requiredCalls: [], dir: os.tmpdir() } as unknown as ProgramExercise;
  expect(await gradeProgram(c, undefined as never, '', { executor: executor('spawn-error') } as never))
    .toMatchObject({ outcome: 'error', infrastructure: true });

  const monitor = { id: 'm' } as unknown as MonitorExercise;
  expect(await gradeMonitor(monitor, os.tmpdir(), '', { executor: executor('ok'), javaBin: null } as never))
    .toMatchObject({ outcome: 'error', infrastructure: true });
});

test('con la sandbox vera un comando che manca si riconosce, un errore di gcc no', async () => {
  const caps = await detectSandbox();
  const layers: SandboxCaps[] = [caps, { bwrap: false, systemdRun: false, prlimit: false }];
  if (caps.prlimit) layers.push({ bwrap: false, systemdRun: false, prlimit: true });
  if (caps.systemdRun) layers.push({ bwrap: false, systemdRun: true, prlimit: false });
  for (const c of layers) {
    await withWorkDir([], async (root, work) => {
      const run = (cmd: string, args: string[]) => createExecutor(c).exec(cmd, args, { root, cwd: work, profile: 'c', timeoutMs: 20_000 });
      expect(neverStarted(await run('gcc-che-non-esiste', ['a.c'])), JSON.stringify(c)).toBe(true);
      expect(neverStarted(await run('gcc', ['manca.c'])), JSON.stringify(c)).toBe(false);
    });
  }
});

test('compilatore che manca: non è un errore di compilazione dello studente', async () => {
  const missing: Executor = {
    caps: { bwrap: true, systemdRun: false, prlimit: false },
    exec: async () => ({ status: 'ok', exitCode: 1, signal: null, stdout: '', stderr: 'bwrap: execvp gcc: No such file or directory\n', stdoutTruncated: false, stderrTruncated: false, durationMs: 0 }),
  };
  const c = { id: 'p', language: 'c', fileName: 'a.c', requiredCalls: [], dir: os.tmpdir() } as unknown as ProgramExercise;
  expect(await gradeProgram(c, undefined as never, '', { executor: missing } as never)).toMatchObject({ outcome: 'error', infrastructure: true });
});

const SANDBOX_ERROR = 'bwrap: Creating new namespace failed: Resource temporarily unavailable\n';
/** I compilatori vanno; il programma esce con l'errore della sandbox, e `true` (la sonda) parte solo se `sandboxWorks`. */
const failingRun = (sandboxWorks: boolean): Executor => ({
  caps: { bwrap: true, systemdRun: false, prlimit: false },
  exec: async (cmd, args, { cwd }) => {
    const compiler = /(gcc|javac)$/.test(cmd);
    if (cmd === 'gcc') await writeFile(join(cwd, args[args.indexOf('-o') + 1]!), '');
    const ok = compiler || (cmd === 'true' && sandboxWorks);
    return { status: 'ok', exitCode: ok ? 0 : 1, signal: null, stdout: '', stderr: ok ? '' : SANDBOX_ERROR, stdoutTruncated: false, stderrTruncated: false, durationMs: 0 };
  },
});

test('sandbox che non parte all’esecuzione: guasto del computer; lo stesso messaggio scritto dallo studente è un fallimento', async () => {
  const c = { id: 'p', language: 'c', fileName: 'a.c', requiredCalls: [], repeat: 1, checkProcesses: false, dir: os.tmpdir() } as unknown as ProgramExercise;
  const checker: ProgramChecker = {
    cases: () => [{ name: 'caso', args: [] }],
    check: (_c, run) => [{ name: 'caso: eseguito', passed: run.exitCode === 0, severity: 'error', message: '' }],
  };
  const program = (executor: Executor) => gradeProgram(c, checker, '', { executor, helpers: { reaper: '', fdcheck: '' }, seed: 1 });
  const dir = join(import.meta.dirname, '../fixtures/monitor/t-mutex');
  const ex = JSON.parse(readFileSync(join(dir, 'exercise.json'), 'utf8')) as MonitorExercise;
  const monitor = (executor: Executor) => gradeMonitor(ex, dir, '', { executor, seed: 1, javaBin: '/jdk/bin' });

  for (const [kind, grade] of Object.entries({ program, monitor })) {
    const broken = await grade(failingRun(false));
    expect(broken, kind).toMatchObject({ outcome: 'error', infrastructure: true });
    expect(attemptOutcome(broken), kind).toBeNull();
    const imitated = await grade(failingRun(true));
    expect(imitated.infrastructure, kind).toBeUndefined();
    expect(attemptOutcome(imitated), kind).toBe('fail');
  }
});

test('la route non salva un errore dell’infrastruttura; uno di compilazione si salva come fallimento', async () => {
  let report: Partial<GradeReport> = {};
  const mod = { kind: 'program', chapterOf: () => 3, grade: async () => report } as unknown as CodeExerciseModule;
  const store = openStore(':memory:');
  const app = Fastify();
  registerExerciseRoutes(app, [mod], store);
  const grade = () => app.inject({ method: 'POST', url: '/api/exercises/program/p/grade', payload: { source: 'x' } });

  report = { outcome: 'error', durationMs: 1, infrastructure: true };
  expect((await grade()).statusCode).toBe(200);
  expect(store.listAttempts()).toHaveLength(0);
  report = { outcome: 'error', durationMs: 1 };
  await grade();
  expect(store.listAttempts()).toMatchObject([{ exerciseId: 'p', outcome: 'fail' }]);
  await app.close();
  store.close();
});
