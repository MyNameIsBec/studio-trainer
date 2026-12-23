import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { STUDY_REF } from '@so/shared';

const Hint = z.string().min(15).max(400);
/** Suggerimenti graduali: idea, passi, costrutto chiave. */
export const HintsSchema = z.tuple([Hint, Hint, Hint]);

/** Campi comuni di ogni `exercise.json`. */
export const BaseExerciseSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  chapter: z.number().int().min(1).max(13),
  family: z.string().min(1),
  exam: z.string().optional(),
  source: z.object({ note: z.string().min(1), section: z.string().min(1) }),
  originalTrace: z.string(),
  notes: z.array(z.string()),
  errata: z.array(z.string()),
  /** Obbligatori per script e programmi; per i monitor arrivano in un secondo momento. */
  hints: HintsSchema.optional(),
  /** Sezioni delle note che servono per risolverlo, dalla più centrale: "11.1.1", "12.approfondimenti" o "lab.8". */
  study: z.array(z.string().regex(STUDY_REF, 'sezione come "11.1.1", "12.approfondimenti" o "lab.8"')).min(1).max(4).optional(),
});

/**
 * Legge `<dir>/<esercizio>/exercise.json` per ogni sottocartella (ignora quelle che iniziano con `_`).
 * Una cartella `dir` assente dà lista vuota; uno schema violato dà un errore col percorso del file.
 */
export function loadExerciseDirs<T>(dir: string, schema: z.ZodType<T>): { dir: string; data: T }[] {
  if (!fs.existsSync(dir)) return [];
  const out: { dir: string; data: T }[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('_'));
  for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const exDir = path.join(dir, e.name);
    const file = path.join(exDir, 'exercise.json');
    let raw: unknown;
    try {
      raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      throw new Error(`${file}: ${(err as Error).message}`);
    }
    const parsed = schema.safeParse(raw);
    if (!parsed.success) throw new Error(`${file}: ${z.prettifyError(parsed.error)}`);
    out.push({ dir: exDir, data: parsed.data });
  }
  return out;
}
