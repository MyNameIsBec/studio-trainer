import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { obsidianLink, type CodeExerciseView, type ExerciseSummary } from '@so/shared';
import { BaseExerciseSchema, loadExerciseDirs } from '../exercises/content.ts';
import { withSandboxWarning } from '../exercises/sandbox-warning.ts';
import type { CodeExerciseModule } from '../exercises/types.ts';
import type { Executor } from '../runner/executor.ts';
import { JAVA_BIN } from '../runner/sandbox.ts';
import { MONITOR_LIB_DIR, gradeMonitor, type MonitorExercise } from './grader.ts';

const JavaIdent = z.string().regex(/^[A-Za-z_]\w*$/, 'identificatore Java');

export const MonitorExerciseSchema = BaseExerciseSchema.extend({
  chapter: z.literal(11),
  family: z.literal('monitor'),
  className: JavaIdent,
  testClass: JavaIdent,
  // uniti con ',' in -Dso.eventi: niente virgole né spazi
  requiredEvents: z.array(z.string().regex(/^[A-Z][A-Z0-9_]*$/, 'tipo di evento in MAIUSCOLO')).min(1),
});

const read = (dir: string, file: string): string => fs.readFileSync(path.join(dir, file), 'utf8');

/**
 * Legge `<dir>/*` (cartelle che iniziano con `_` ignorate): exercise.json validato, e controlla che ci siano
 * trace.md, lo scheletro `<className>.java`, `<testClass>.java` e `solution/<className>.java`.
 */
export function loadMonitorExercises(dir: string): { dir: string; ex: MonitorExercise; hints: string[] }[] {
  const out: { dir: string; ex: MonitorExercise; hints: string[] }[] = [];
  const seen = new Set<string>();
  for (const { dir: exDir, data } of loadExerciseDirs(dir, MonitorExerciseSchema)) {
    const ex = data as MonitorExercise;
    if (seen.has(ex.id)) throw new Error(`${exDir}: id duplicato ${ex.id}`);
    seen.add(ex.id);
    for (const f of ['trace.md', `${ex.className}.java`, `${ex.testClass}.java`, `solution/${ex.className}.java`]) {
      if (!fs.existsSync(path.join(exDir, f))) throw new Error(`${exDir}: manca ${f}`);
    }
    out.push({ dir: exDir, ex, hints: data.hints });
  }
  return out;
}

/**
 * Legge `<contentDir>/monitor/*`. La libreria del harness è quella dell'app (MONITOR_LIB_DIR = content/monitor/_lib),
 * anche quando `contentDir` è un'altra cartella (es. le fixture dei test), salvo `opts.libDir`.
 */
export function createMonitorModule(contentDir: string, executor: Executor, opts: { libDir?: string; javaBin?: string | null } = {}): CodeExerciseModule {
  const root = path.join(contentDir, 'monitor');
  const libDir = opts.libDir ?? MONITOR_LIB_DIR;
  const javaBin = opts.javaBin === undefined ? JAVA_BIN : opts.javaBin;
  const items = new Map(loadMonitorExercises(root).map((it) => [it.ex.id, it]));
  const summary = (ex: MonitorExercise): ExerciseSummary => ({
    id: ex.id, kind: 'monitor', title: ex.title, chapter: ex.chapter, family: ex.family,
    ...(ex.exam !== undefined && { exam: ex.exam }), ...(ex.study && { study: ex.study }),
  });
  return {
    kind: 'monitor',
    missingTools: javaBin === null ? ['jdk'] : [],
    list: () => [...items.values()].map(({ ex }) => summary(ex)),
    view(id): CodeExerciseView | null {
      const it = items.get(id);
      if (!it) return null;
      const { ex, dir } = it;
      return {
        ...summary(ex),
        trace: read(dir, 'trace.md'), originalTrace: ex.originalTrace, starter: read(dir, `${ex.className}.java`),
        language: 'java', fileName: `${ex.className}.java`, hintCount: it.hints.length,
        source: { note: ex.source.note, section: ex.source.section, link: obsidianLink(ex.source.note) },
      };
    },
    async grade(id, source) {
      const it = items.get(id);
      if (!it) throw new Error(`esercizio inesistente: ${id}`);
      const seed = Math.floor(Math.random() * 2 ** 31);
      return withSandboxWarning(await gradeMonitor(it.ex, it.dir, source, { executor, seed, libDir, javaBin }), executor.caps);
    },
    solution(id) {
      const it = items.get(id);
      return it ? { code: read(it.dir, `solution/${it.ex.className}.java`), notes: it.ex.notes, errata: it.ex.errata } : null;
    },
    hint: (id, n) => items.get(id)?.hints[n - 1] ?? null,
    chapterOf: (id) => items.get(id)?.ex.chapter ?? null,
  };
}
