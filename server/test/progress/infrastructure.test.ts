/** Un esito `error` dovuto al computer (sandbox, Java) non diventa un tentativo dello studente. */
import os from 'node:os';
import Fastify from 'fastify';
import { expect, test } from 'vitest';
import type { GradeReport } from '@so/shared';
import { registerExerciseRoutes } from '../../src/exercises/routes.ts';
import type { CodeExerciseModule } from '../../src/exercises/types.ts';
import { gradeMonitor, type MonitorExercise } from '../../src/monitor/grader.ts';
import { gradeProgram, type ProgramExercise } from '../../src/program/grader.ts';
import type { Executor } from '../../src/runner/executor.ts';
import { gradeScript, type ScriptExercise } from '../../src/script/grader.ts';
import { openStore } from '../../src/store/db.ts';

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

test('la route non salva un errore dell’infrastruttura; un errore di compilazione sì', async () => {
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
  expect(store.listAttempts()).toMatchObject([{ exerciseId: 'p', outcome: 'error' }]);
  await app.close();
  store.close();
});
