/** Le prove composte con i contenuti veri portano le domande di coda del loro monitor. */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { PAST_EXAMS, type CodeKind } from '@so/shared';
import { loadConfig } from '../../src/config.ts';
import type { CodeExerciseModule } from '../../src/exercises/types.ts';
import { loadMonitorExercises } from '../../src/monitor/module.ts';
import { simulationPool } from '../../src/routes/simulation.ts';
import { composePastExam, composeSimulation } from '../../src/simulation/compose.ts';
import { loadTheoryBank } from '../../src/theory/bank.ts';

const { contentDir } = loadConfig({});
const bank = loadTheoryBank(path.join(contentDir, 'theory'));
const NOW = '2026-12-23T10:00:00.000Z';

const exercisesIn = (dir: string) => fs.readdirSync(path.join(contentDir, dir), { withFileTypes: true })
  .filter((e) => e.isDirectory() && !e.name.startsWith('_'))
  .map((e) => JSON.parse(fs.readFileSync(path.join(contentDir, dir, e.name, 'exercise.json'), 'utf8')) as object);
// Per comporre una prova serve solo l'elenco degli esercizi, non il correttore.
const stub = (kind: CodeKind, list: object[]) => ({ kind, list: () => list }) as unknown as CodeExerciseModule;
const pool = simulationPool([
  stub('script', exercisesIn('scripts')),
  stub('program', exercisesIn('program')),
  stub('monitor', loadMonitorExercises(path.join(contentDir, 'monitor')).map(({ ex }) => ex)),
], bank);
const codaDi = (monitor: string) => bank.byMonitor(monitor).map((q) => q.id);

describe('domande di coda nelle prove', () => {
  test.each(PAST_EXAMS.filter((e) => e.monitor !== null))('prova vera $key', (exam) => {
    const spec = composePastExam(1, NOW, exam, pool);
    expect(spec.monitorFollowUp.length).toBeGreaterThanOrEqual(2);
    expect(spec.monitorFollowUp).toEqual(codaDi(exam.monitor!));
  });

  test.each(['finale', 'completo'] as const)('prova generata: %s, con ogni monitor estraibile', (mode) => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 300 && seen.size < pool.monitors.length; seed++) {
      const spec = composeSimulation(seed, NOW, mode, pool);
      seen.add(spec.monitor!);
      expect(spec.monitorFollowUp.length).toBeGreaterThanOrEqual(2);
      expect(spec.monitorFollowUp).toEqual(codaDi(spec.monitor!));
      // I blocchi di teoria non pescano le domande di coda.
      for (const q of spec.theoryBlocks.flatMap((b) => b.questions)) expect(bank.get(q)!.monitor).toBeUndefined();
    }
    expect(seen.size).toBe(13);
  });
});
