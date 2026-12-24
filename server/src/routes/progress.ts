import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { ProgressSummary } from '@so/shared';
import type { CodeExerciseModule } from '../exercises/types.ts';
import { computeSummary, dueByChapter } from '../progress/summary.ts';
import type { ProgressStore } from '../store/db.ts';
import { StudyError, type Lessons } from '../study/lessons.ts';
import type { TheoryBank } from '../theory/bank.ts';
import { dueQuestions, type LeitnerState } from '../theory/leitner.ts';

// Le dipendenze viaggiano in un oggetto così le route successive (riepilogo) possono aggiungere campi.
export interface ProgressRoutesDeps {
  store: ProgressStore;
  bank?: TheoryBank;
  modules?: CodeExerciseModule[];
  lessons?: Pick<Lessons, 'paths'>;
}

const AttemptBody = z.object({
  kind: z.enum(['script', 'program', 'monitor', 'r', 'theory', 'numeric']),
  exerciseId: z.string().min(1),
  chapter: z.number().int().min(1).max(13),
  outcome: z.enum(['pass', 'fail', 'error']),
  durationMs: z.number().int().min(0),
  simulationId: z.string().nullable(),
});

const NUMERIC_MODULES = new Set(['scheduling', 'paging', 'banker', 'placement', 'translation']);

function extraDue({ bank }: ProgressRoutesDeps, boxes: Map<string, LeitnerState>, now: string): ProgressSummary['extraDue'] {
  return (bank?.extraSets() ?? []).flatMap(({ key, title }) => {
    const due = dueQuestions(bank!.byExtra(key).map((q) => q.id), boxes, now).length;
    return due > 0 ? [{ key, title, due }] : [];
  });
}

/** I capitoli con le tappe tutte da fare, ciascuno con la sezione della prima. */
function unstudiedChapters(lessons: ProgressRoutesDeps['lessons']): Map<number, string> {
  try {
    return new Map((lessons?.paths() ?? []).flatMap(({ chapter, steps }): [number, string][] => {
      const first = steps.find((s) => !s.optional) ?? steps[0];
      return first && steps.every((s) => s.status === 'da-fare') ? [[chapter, first.sezione]] : [];
    }));
  } catch (e) {
    // Senza le note il riepilogo vale lo stesso.
    if (e instanceof StudyError) return new Map();
    throw e;
  }
}

export function registerProgressRoutes(app: FastifyInstance, deps: ProgressRoutesDeps): void {
  const { store } = deps;
  app.post('/api/attempts', async (req, reply) => {
    const parsed = AttemptBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'tentativo non valido', details: parsed.error.issues });
    store.addAttempt({ ...parsed.data, at: new Date().toISOString() });
    return reply.code(201).send({ ok: true });
  });

  app.get('/api/progress/summary', async () => {
    const titles = new Map((deps.modules ?? []).flatMap((m) => m.list().map((e) => [`${m.kind}/${e.id}`, e.title])));
    // Il titolo dei numerici lo compone il client: qui basta sapere che il modulo esiste.
    const title = (kind: string, id: string): string | null =>
      (kind === 'numeric' ? (NUMERIC_MODULES.has(id.split(':')[0]!) ? id : null) : titles.get(`${kind}/${id}`) ?? null);
    const boxes = store.allBoxes();
    const now = new Date().toISOString();
    return computeSummary(
      store.listAttempts(), deps.bank ? dueByChapter(deps.bank, boxes, now) : new Map(), title,
      unstudiedChapters(deps.lessons), extraDue(deps, boxes, now),
    );
  });
}
