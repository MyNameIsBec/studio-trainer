/** La forma dell'elenco salvato: una riga guasta non deve arrivare al piano. */
import { z } from 'zod';
import { EXAM_MODES, type ExamMode } from '@so/shared';
import type { SavedDay } from './daily.ts';

const base = { done: z.boolean().optional(), minutes: z.number(), reason: z.string() };
const mode = z.enum(Object.keys(EXAM_MODES) as [ExamMode, ...ExamMode[]]);
const kind = z.enum(['script', 'program', 'monitor', 'r']);
export const Item = z.discriminatedUnion('type', [
  // `ids` può mancare: quella voce si scarta da sola, senza rifare l'elenco.
  z.looseObject({ ...base, type: z.literal('theory'), chapter: z.number(), set: z.string().optional(), review: z.boolean(), count: z.number(), ids: z.array(z.string()).optional() }),
  z.looseObject({
    ...base, type: z.literal('lesson'), chapter: z.number(), sezione: z.string(), title: z.string(),
    prepares: z.object({ kind, exerciseId: z.string(), title: z.string() }).optional(),
  }),
  z.looseObject({ ...base, type: z.literal('code'), kind, exerciseId: z.string(), title: z.string(), exam: z.string().optional() }),
  z.looseObject({ ...base, type: z.literal('numeric'), module: z.string(), title: z.string() }),
  z.looseObject({ ...base, type: z.literal('simulation'), mode }),
]);
const Day = z.looseObject({
  day: z.string(),
  settings: z.object({ examDate: z.string().nullable(), mode, minutesPerDay: z.number() }),
  items: z.array(Item),
  lessonProblems: z.array(z.string()).optional(),
});

/** `null` se non c'è o non è leggibile: l'elenco si rifà. */
export function parseSavedDay(row: string | null): SavedDay | null {
  try {
    const parsed = Day.safeParse(JSON.parse(row ?? 'null'));
    return parsed.success ? (parsed.data as SavedDay) : null;
  } catch {
    return null;
  }
}
