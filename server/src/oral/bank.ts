/** Le domande d'orale di una materia: content/<materia>/orale/capNN.json, un file per capitolo. */
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { parseStudyRef, type OralQuestion, type SubjectProfile } from '@so/shared';

/** Niente caratteri di controllo: "\nabla" scritto con una barra sola nel JSON diventerebbe un a capo. */
const Text = z.string().trim().min(1).regex(/^[^\u0000-\u001f]*$/, 'carattere di controllo: manca una barra in una formula?');

const Question = z.strictObject({
  id: Text,
  question: Text,
  study: z.array(Text).min(1).max(4),
  minutes: z.number().int().min(2).max(5),
  points: z.array(z.strictObject({ text: Text, key: z.literal(true).optional() })).min(4).max(7),
  answer: z.array(Text).min(1),
  followUps: z.array(z.strictObject({ question: Text, answer: Text })).min(1).max(3),
  mistake: Text,
  outside: z.enum(['manca', 'accenno']).optional(),
  worked: z.strictObject({ note: Text, section: Text }).optional(),
  noteError: Text.optional(),
}) satisfies z.ZodType<OralQuestion>;

export const oralFileSchema = (subject: SubjectProfile) => z
  .strictObject({ chapter: z.number().int().min(1).max(subject.chapters.length), questions: z.array(Question).min(1) })
  .superRefine((file, ctx) => {
    file.questions.forEach((q, i) => {
      const fail = (field: string, message: string) => ctx.addIssue({ code: 'custom', path: ['questions', i, field], message: `${q.id}: ${message}` });
      if (!new RegExp(`^o${String(file.chapter).padStart(2, '0')}-[a-z0-9-]+$`).test(q.id)) fail('id', 'atteso oNN-nome con NN = capitolo del file');
      if (q.study.some((ref) => parseStudyRef(ref) === null) || parseStudyRef(q.study[0]!)?.chapter !== file.chapter) fail('study', 'la prima sezione dev’essere del capitolo');
      const keys = q.points.filter((p) => p.key).length;
      if (keys === 0 || keys === q.points.length) fail('points', 'serve almeno un punto indispensabile, ma non tutti');
    });
  });

export type OralItem = OralQuestion & { chapter: number };

export interface OralBank {
  /** Nell'ordine dei capitoli e dei file. */
  list(): OralItem[];
  get(id: string): OralItem | null;
}

/** Il nome della domanda nei tentativi (di tipo `theory`) e nel ripasso a intervalli, accanto a quelli dei quiz. */
export const oralRecordId = (id: string): string => `orale:${id}`;

/** Una cartella che manca dà un elenco vuoto: la materia non ha l'orale. */
export function loadOralBank(dir: string, subject: SubjectProfile): OralBank {
  const schema = oralFileSchema(subject);
  const names = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : [];
  const items = names.flatMap((name): OralItem[] => {
    const file = path.join(dir, name);
    let raw: unknown;
    try {
      raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      throw new Error(`${file}: JSON non leggibile: ${(e as Error).message}`);
    }
    const parsed = schema.safeParse(raw);
    if (!parsed.success) throw new Error(`${file}: ${z.prettifyError(parsed.error)}`);
    return parsed.data.questions.map((q) => ({ ...q, chapter: parsed.data.chapter }));
  }).sort((a, b) => a.chapter - b.chapter);
  const byId = new Map(items.map((q) => [q.id, q]));
  if (byId.size !== items.length) throw new Error(`${dir}: domande con lo stesso id`);
  return { list: () => items, get: (id) => byId.get(id) ?? null };
}
