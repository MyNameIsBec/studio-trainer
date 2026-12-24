import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';
import { obsidianLink, type CodeExerciseView, type ExerciseSummary, type ProgramChecker } from '@so/shared';
import { BaseExerciseSchema } from '../exercises/content.ts';
import { withSandboxWarning } from '../exercises/sandbox-warning.ts';
import type { CodeExerciseModule } from '../exercises/types.ts';
import type { Executor } from '../runner/executor.ts';
import { gradeProgram, type ProgramExercise } from './grader.ts';
import type { NativeHelpers } from './native.ts';

const FileName = z.string().regex(/^[A-Za-z0-9_-]+\.(c|h|java)$/, 'nome di file semplice (.c, .h, .java)');

export const ProgramExerciseSchema = BaseExerciseSchema.extend({
  chapter: z.union([z.literal(3), z.literal(4)]),
  family: z.enum(['fork-pipe', 'pthread', 'java-thread']),
  language: z.enum(['c', 'java']),
  fileName: FileName,
  mainClass: z.string().regex(/^[A-Za-z_]\w*$/).optional(),
  requiredCalls: z.array(z.string().regex(/^\w+$/)),
  repeat: z.number().int().min(1).max(50),
  checkProcesses: z.boolean(),
  fixture: z.string().regex(/^[\w.-]+$/).optional(),
  threadFunction: z.object({ name: z.string().regex(/^[A-Za-z_]\w*$/), header: FileName, harness: FileName }).optional(),
})
  .refine((e) => !e.threadFunction || (e.family === 'pthread' && e.language === 'c'),
    { message: "threadFunction solo con family 'pthread' e language 'c'", path: ['threadFunction'] })
  .refine((e) => e.language !== 'java' || e.mainClass !== undefined, { message: 'mainClass obbligatoria per Java', path: ['mainClass'] })
  .refine((e) => e.fileName.endsWith(e.language === 'c' ? '.c' : '.java'), { message: 'estensione di fileName diversa dal linguaggio', path: ['fileName'] });

const ext = (ex: ProgramExercise): string => (ex.language === 'c' ? 'c' : 'java');
const read = (dir: string, file: string): string => fs.readFileSync(path.join(dir, file), 'utf8');

/** Legge `<dir>/exercise.json` (validato) e il default export di `<dir>/check.ts`. */
export async function loadProgramExercise(dir: string): Promise<{ ex: ProgramExercise; checker: ProgramChecker; hints: string[] }> {
  const file = path.join(dir, 'exercise.json');
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    throw new Error(`${file}: ${(err as Error).message}`);
  }
  const parsed = ProgramExerciseSchema.safeParse(raw);
  if (!parsed.success) throw new Error(`${file}: ${z.prettifyError(parsed.error)}`);
  const ex: ProgramExercise = { ...parsed.data, dir };
  for (const f of [ex.threadFunction?.header, ex.threadFunction?.harness, ex.fixture]) {
    if (f !== undefined && !fs.existsSync(path.join(dir, f))) throw new Error(`${dir}: manca ${f}`);
  }
  const mod = (await import(pathToFileURL(path.join(dir, 'check.ts')).href)) as { default?: ProgramChecker };
  const checker = mod.default;
  if (typeof checker?.cases !== 'function' || typeof checker.check !== 'function') {
    throw new Error(`${dir}/check.ts: il default export deve essere un ProgramChecker`);
  }
  return { ex, checker, hints: parsed.data.hints };
}

/** Legge `<contentDir>/program/*` (cartelle che iniziano con `_` ignorate). */
export async function createProgramModule(contentDir: string, deps: { executor: Executor; helpers: NativeHelpers | null }): Promise<CodeExerciseModule> {
  const root = path.join(contentDir, 'program');
  const items = new Map<string, Awaited<ReturnType<typeof loadProgramExercise>>>();
  if (fs.existsSync(root)) {
    const dirs = fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('_'))
      .map((e) => e.name).sort((a, b) => a.localeCompare(b));
    for (const name of dirs) {
      const it = await loadProgramExercise(path.join(root, name));
      if (items.has(it.ex.id)) throw new Error(`${it.ex.dir}: id duplicato ${it.ex.id}`);
      items.set(it.ex.id, it);
    }
  }
  const summary = (ex: ProgramExercise): ExerciseSummary => ({
    id: ex.id, kind: 'program', title: ex.title, chapter: ex.chapter, family: ex.family,
    ...(ex.exam !== undefined && { exam: ex.exam }), ...(ex.study && { study: ex.study }),
    ...(ex.threadFunction && { variant: 'thread-function' as const }),
  });
  return {
    kind: 'program',
    missingTools: deps.helpers === null ? ['gcc'] : [],
    list: () => [...items.values()].map(({ ex }) => summary(ex)),
    view(id): CodeExerciseView | null {
      const it = items.get(id);
      if (!it) return null;
      const { ex } = it;
      return {
        ...summary(ex),
        trace: read(ex.dir, 'trace.md'), originalTrace: ex.originalTrace, starter: read(ex.dir, `starter.${ext(ex)}`),
        language: ex.language, fileName: ex.fileName, hintCount: it.hints.length,
        source: { note: ex.source.note, section: ex.source.section, link: obsidianLink(ex.source.note) },
      };
    },
    async grade(id, source) {
      const it = items.get(id);
      if (!it) throw new Error(`esercizio inesistente: ${id}`);
      const seed = Math.floor(Math.random() * 2 ** 31);
      return withSandboxWarning(await gradeProgram(it.ex, it.checker, source, { ...deps, seed }), deps.executor.caps);
    },
    solution(id) {
      const it = items.get(id);
      return it ? { code: read(it.ex.dir, `solution.${ext(it.ex)}`), notes: it.ex.notes, errata: it.ex.errata } : null;
    },
    hint: (id, n) => items.get(id)?.hints[n - 1] ?? null,
    chapterOf: (id) => items.get(id)?.ex.chapter ?? null,
  };
}
