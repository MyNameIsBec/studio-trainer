import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { obsidianLink, type CodeExerciseView, type ExerciseSummary, type RRunView } from '@so/shared';
import { BaseExerciseSchema, loadExerciseDirs } from '../exercises/content.ts';
import { withSandboxWarning } from '../exercises/sandbox-warning.ts';
import type { CodeExerciseModule, Tool } from '../exercises/types.ts';
import type { Executor } from '../runner/executor.ts';
import { gradeR } from './grader.ts';
import { detectR, runR, type RDeps, type RInstall, type RPart } from './run.ts';

const CheckSchema = z.strictObject({
  name: z.string().min(1),
  object: z.string().regex(/^[A-Za-z][\w.]*$/, 'nome di un oggetto R'),
  accept: z.array(z.string().min(1)).min(1).optional(),
  tol: z.number().positive().max(0.5).optional(),
  form: z.enum(['numero', 'vettore', 'tabella', 'testo', 'modello']),
  ordered: z.boolean().optional(),
  names: z.boolean().optional(),
  pairs: z.boolean().optional(),
}).refine((c) => !c.pairs || ['vettore', 'tabella', 'testo'].includes(c.form), '`pairs` vale per vettore, tabella e testo');

export const RExerciseSchema = BaseExerciseSchema.extend({
  exam: z.string().min(1),
  slot: z.enum(['E1', 'E2', 'E3', 'E4']),
  checks: z.array(CheckSchema).min(1).refine((cs) => new Set(cs.map((c) => c.name)).size === cs.length, 'due controlli con lo stesso nome'),
  plots: z.number().int().min(1).max(20).optional(),
  forbidden: z.array(z.string().regex(/^[A-Za-z.][\w.]*$/, 'nome di una funzione R')).min(1).optional(),
});
export type RExerciseData = z.infer<typeof RExerciseSchema>;

const FILES = ['trace.md', 'starter.R', 'solution.R', 'commento.md'] as const;
const read = (dir: string, file: (typeof FILES)[number]): string => fs.readFileSync(path.join(dir, file), 'utf8');

/** Legge `<contentDir>/r/*`; un file mancante o un id ripetuto è un errore subito, non alla prima apertura. */
export function loadRExercises(contentDir: string): { dir: string; data: RExerciseData }[] {
  const items = loadExerciseDirs(path.join(contentDir, 'r'), RExerciseSchema);
  const seen = new Set<string>();
  for (const { dir, data } of items) {
    if (seen.has(data.id)) throw new Error(`${dir}: id duplicato ${data.id}`);
    seen.add(data.id);
    for (const f of FILES) if (!fs.existsSync(path.join(dir, f))) throw new Error(`${dir}: manca ${f}`);
  }
  return items;
}

export interface RModule extends CodeExerciseModule {
  /** «Esegui»: solo uscita, errore e grafici. `before`: ciò che precede una selezione. */
  run(id: string, source: string, before?: string, part?: Omit<RPart, 'before'>): Promise<RRunView>;
  /** Pacchetti che gli esercizi usano e che su questo computer mancano. */
  missingPackages?: string[];
}

/** `install`: R del computer (null: non c'è); se non è dato si cerca con `detect`, e di nuovo a ogni richiesta finché manca. */
export async function createRModule(
  contentDir: string, executor: Executor, install?: RInstall | null, detect: () => Promise<RInstall | null> = detectR,
): Promise<RModule> {
  const items = new Map(loadRExercises(contentDir).map((it) => [it.data.id, it]));
  let found = install === undefined ? await detect() : install;
  let searching: Promise<RInstall | null> | null = null;
  const ready = async (): Promise<RDeps> => {
    // all'avvio, con il computer carico, R può non rispondere in tempo
    // e un pacchetto che mancava può essere stato installato nel frattempo
    if ((!found || found.missing?.length) && install === undefined) {
      searching ??= detect().finally(() => { searching = null; });
      found = await searching;
    }
    return { executor, install: found };
  };
  const summary = ({ data: ex }: { data: RExerciseData }): ExerciseSummary =>
    // i titoli si stampano come testo: gli apici inversi del markdown resterebbero in vista
    ({ id: ex.id, kind: 'r', title: ex.title.replaceAll('`', ''), chapter: ex.chapter, family: ex.family, exam: ex.exam, study: ex.study });
  const get = (id: string) => {
    const it = items.get(id);
    if (!it) throw new Error(`esercizio inesistente: ${id}`);
    return it;
  };
  return {
    kind: 'r',
    get missingTools(): Tool[] { return found === null ? ['r'] : []; },
    get missingPackages(): string[] { return found?.missing ?? []; },
    list: () => [...items.values()].map(summary),
    view(id): CodeExerciseView | null {
      const it = items.get(id);
      if (!it) return null;
      const { data: ex, dir } = it;
      return {
        ...summary(it), trace: read(dir, 'trace.md'), originalTrace: ex.originalTrace, starter: read(dir, 'starter.R'),
        language: 'r', fileName: 'script.R', hintCount: ex.hints.length,
        source: { note: ex.source.note, section: ex.source.section, link: obsidianLink(ex.source.note) },
        ...(found?.missing?.length && { missingPackages: found.missing }),
      };
    },
    async grade(id, source) {
      const { data, dir } = get(id);
      return withSandboxWarning(await gradeR(data, dir, source, await ready()), executor.caps);
    },
    async run(id, source, before, part) {
      get(id);
      return runR(source, await ready(), before, part);
    },
    solution(id) {
      const it = items.get(id);
      return it ? { code: read(it.dir, 'solution.R'), notes: it.data.notes, errata: it.data.errata, commento: read(it.dir, 'commento.md') } : null;
    },
    hint: (id, n) => items.get(id)?.data.hints[n - 1] ?? null,
    chapterOf: (id) => items.get(id)?.data.chapter ?? null,
  };
}
