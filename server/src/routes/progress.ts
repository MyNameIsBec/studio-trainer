import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { apiPrefix, parseStudyRef, SUBJECTS, type ProgressSummary, type SubjectProfile } from '@so/shared';
import type { CalcModule } from '../calc/module.ts';
import type { CodeExerciseModule } from '../exercises/types.ts';
import type { OralBank } from '../oral/bank.ts';
import { dueOral } from '../oral/routes.ts';
import { computeSummary, dueByChapter, type ChaptersOf } from '../progress/summary.ts';
import type { ProgressStore } from '../store/db.ts';
import { StudyError, type Lessons } from '../study/lessons.ts';
import { isEmptyBank, type TheoryBank } from '../theory/bank.ts';
import { dueQuestions, type LeitnerState } from '../theory/leitner.ts';

// Le dipendenze viaggiano in un oggetto così le route successive (riepilogo) possono aggiungere campi.
export interface ProgressRoutesDeps {
  store: ProgressStore;
  bank?: TheoryBank;
  modules?: CodeExerciseModule[];
  calc?: Pick<CalcModule, 'list'>;
  lessons?: Pick<Lessons, 'paths'>;
  subject?: SubjectProfile;
  oral?: OralBank;
}

const attemptBody = ({ id, chapters }: SubjectProfile) => z.object({
  // Sistemi Operativi non ha esercizi in R, e il suo piano non li saprebbe collocare.
  kind: z.enum(['script', 'program', 'monitor', 'r', 'theory', 'numeric']).refine((k) => k !== 'r' || id !== 'so'),
  exerciseId: z.string().min(1),
  chapter: z.number().int().min(1).max(chapters.length),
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

/** Un esercizio in R parte da un capitolo ma ne usa altri: conta per tutti quelli del suo campo `study`. */
function touchedChapters(modules: CodeExerciseModule[] = []): ChaptersOf {
  const byId = new Map(modules.filter((m) => m.kind === 'r').flatMap((m) => m.list()).map((e) => [e.id, (e.study ?? []).flatMap((ref) => parseStudyRef(ref)?.chapter ?? [])]));
  return ({ kind, exerciseId, chapter }) => [chapter, ...(kind === 'r' ? byId.get(exerciseId) ?? [] : [])];
}

export function registerProgressRoutes(app: FastifyInstance, deps: ProgressRoutesDeps): void {
  const { store, subject = SUBJECTS.so } = deps;
  const base = apiPrefix(subject);
  const AttemptBody = attemptBody(subject);
  app.post(`${base}/attempts`, async (req, reply) => {
    const parsed = AttemptBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'tentativo non valido', details: parsed.error.issues });
    store.addAttempt({ ...parsed.data, at: new Date().toISOString() });
    return reply.code(201).send({ ok: true });
  });

  app.get(`${base}/progress/summary`, async () => {
    const titles = new Map((deps.modules ?? []).flatMap((m) => m.list().map((e) => [`${m.kind}/${e.id}`, e.title])));
    for (const e of deps.calc?.list() ?? []) titles.set(`numeric/calc:${e.id}`, e.title);
    // Il titolo dei numerici di Sistemi Operativi lo compone il client: qui basta sapere che il modulo esiste.
    const title = (kind: string, id: string): string | null =>
      (kind === 'numeric' && subject.id === 'so' && NUMERIC_MODULES.has(id.split(':')[0]!) ? id : titles.get(`${kind}/${id}`) ?? null);
    const boxes = store.allBoxes();
    const now = new Date().toISOString();
    const summary = computeSummary(
      store.listAttempts(), deps.bank ? dueByChapter(deps.bank, boxes, now, subject) : new Map(), title,
      unstudiedChapters(deps.lessons), extraDue(deps, boxes, now), subject, touchedChapters(deps.modules),
    );
    return {
      ...summary,
      ...(subject.id !== 'so' && isEmptyBank(deps.bank) && { noQuiz: true as const }),
      ...(deps.oral && { oral: dueOral(deps.oral, boxes, now).map(({ id, question, chapter }) => ({ id, question, chapter })) }),
    };
  });
}
