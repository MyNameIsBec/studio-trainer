import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { obsidianLink, type CodeExerciseView, type ExerciseSummary } from '@so/shared';
import { BaseExerciseSchema, loadExerciseDirs } from '../exercises/content.ts';
import { withSandboxWarning } from '../exercises/sandbox-warning.ts';
import type { CodeExerciseModule } from '../exercises/types.ts';
import { WINDOWS } from '../runner/platform.ts';
import type { Executor } from '../runner/executor.ts';
import { gradeScript, type ScriptExercise } from './grader.ts';

const CaseSchema = z.object({
  name: z.string().min(1),
  args: z.array(z.string()),
  fixture: z.string().optional(),
  stdin: z.string().optional(),
  setup: z.object({
    chmod: z.record(z.string(), z.string()).optional(),
    processes: z.array(z.string()).optional(),
  }).optional(),
  expect: z.object({
    exit: z.union([z.literal(0), z.literal('nonzero')]),
    stdout: z.string().optional(),
    message: z.literal(true).optional(),
    files: z.record(z.string(), z.string()).optional(),
    ignoreOrder: z.boolean().optional(),
    processes: z.object({ running: z.array(z.string()).optional(), gone: z.array(z.string()).optional() }).optional(),
  }),
});
export const ScriptExerciseSchema = BaseExerciseSchema.extend({ cases: z.array(CaseSchema).min(1) });

const read = (dir: string, file: string): string => fs.readFileSync(path.join(dir, file), 'utf8');

/** Legge `<contentDir>/scripts/*`: exercise.json, trace.md, starter.sh, solution.sh, fixtures/. */
export function createScriptModule(contentDir: string, executor: Executor): CodeExerciseModule {
  const items = new Map<string, { dir: string; ex: ScriptExercise; hints: string[] }>();
  for (const { dir, data } of loadExerciseDirs(path.join(contentDir, 'scripts'), ScriptExerciseSchema)) {
    if (items.has(data.id)) throw new Error(`${dir}: id duplicato ${data.id}`);
    items.set(data.id, { dir, ex: data as ScriptExercise, hints: data.hints });
  }
  return {
    kind: 'script',
    missingTools: WINDOWS ? ['bash'] : [],
    list(): ExerciseSummary[] {
      return [...items.values()].map(({ ex }) => ({
        id: ex.id, kind: 'script', title: ex.title, chapter: ex.chapter, family: ex.family,
        ...(ex.exam !== undefined && { exam: ex.exam }), ...(ex.study && { study: ex.study }),
      }));
    },
    view(id): CodeExerciseView | null {
      const it = items.get(id);
      if (!it) return null;
      const { ex, dir, hints } = it;
      return {
        id: ex.id, kind: 'script', title: ex.title, chapter: ex.chapter, family: ex.family,
        ...(ex.exam !== undefined && { exam: ex.exam }), ...(ex.study && { study: ex.study }),
        trace: read(dir, 'trace.md'), originalTrace: ex.originalTrace, starter: read(dir, 'starter.sh'),
        language: 'bash', fileName: 'script.sh', hintCount: hints.length,
        source: { note: ex.source.note, section: ex.source.section, link: obsidianLink(ex.source.note) },
      };
    },
    async grade(id, source) {
      const it = items.get(id);
      if (!it) throw new Error(`esercizio inesistente: ${id}`);
      return withSandboxWarning(await gradeScript(it.ex, it.dir, source, executor), executor.caps);
    },
    solution(id) {
      const it = items.get(id);
      return it ? { code: read(it.dir, 'solution.sh'), notes: it.ex.notes, errata: it.ex.errata } : null;
    },
    hint: (id, n) => items.get(id)?.hints[n - 1] ?? null,
    chapterOf: (id) => items.get(id)?.ex.chapter ?? null,
  };
}
