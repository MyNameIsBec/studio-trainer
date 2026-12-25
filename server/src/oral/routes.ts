import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { apiPrefix, mulberry32, oralVerdict, type OralCard, type OralOutcome, type OralOutcomeRequest, type OralSummary, type SubjectProfile } from '@so/shared';
import type { CalcModule } from '../calc/module.ts';
import { chapterPriorities, dueByChapter } from '../progress/summary.ts';
import type { ProgressStore } from '../store/db.ts';
import type { Lessons } from '../study/lessons.ts';
import { pathsOf } from '../subjects/context.ts';
import type { TheoryBank } from '../theory/bank.ts';
import { daysToDue, nextState, type LeitnerState } from '../theory/leitner.ts';
import { oralRecordId, type OralBank } from './bank.ts';
import { examRunId } from './exams.ts';
import { dueOral as dueItems, oralView, pickExam, pickNext, QUESTIONS, studied } from './select.ts';

export interface OralRoutesDeps {
  oral: OralBank;
  store: ProgressStore;
  /** I quiz della materia: contano nel decidere i capitoli deboli. */
  bank?: TheoryBank;
  calc?: Pick<CalcModule, 'list'>;
  lessons?: Lessons;
  subject: SubjectProfile;
}

const NOT_FOUND = { error: 'domanda non trovata' };
const NextQuery = z.object({ chapter: z.coerce.number().int().min(1).optional(), not: z.string().max(100).optional() });
const OutcomeBody = z.object({
  run: z.string().min(1).max(100),
  exam: z.string().regex(/^[^:]{1,100}$/).optional(),
  said: z.array(z.number().int().min(0)).refine((s) => new Set(s).size === s.length),
  durationMs: z.number().int().min(0),
}) satisfies z.ZodType<OralOutcomeRequest>;

const statusOf = (box: LeitnerState | undefined): OralSummary['status'] => (!box ? 'mai' : box.box === 1 ? 'da-ripetere' : 'bene');
const randomRng = () => mulberry32(Math.floor(Math.random() * 2 ** 32));

/** Le domande d'orale da ripetere oggi, nell'ordine del ripasso. */
export const dueOral = (oral: OralBank, boxes: Map<string, LeitnerState>, now: string) => dueItems(oral.list(), boxes, now);

export function registerOralRoutes(app: FastifyInstance, { oral, store, bank, calc, lessons, subject }: OralRoutesDeps): void {
  const base = `${apiPrefix(subject)}/oral`;
  const now = () => new Date().toISOString();

  app.get(base, async (): Promise<OralSummary[]> => {
    const boxes = store.allBoxes();
    const due = new Set(dueOral(oral, boxes, now()));
    return oral.list().map((q) => ({ ...oralView(q), status: statusOf(boxes.get(oralRecordId(q.id))), due: due.has(q) }));
  });

  app.get(`${base}/next`, async (req, reply) => {
    const query = NextQuery.safeParse(req.query);
    if (!query.success) return reply.code(400).send({ error: 'il capitolo è un numero' });
    const next = pickNext(oral.list(), store.allBoxes(), now(), randomRng(), query.data);
    return next ? oralView(next) : reply.code(404).send({ error: 'in questo capitolo non ci sono domande d’orale' });
  });

  app.get(`${base}/exam`, async () => {
    const [boxes, attempts, at] = [store.allBoxes(), store.listAttempts(), now()];
    const due = bank ? dueByChapter(bank, boxes, at, subject) : new Map<number, number>();
    for (const q of dueOral(oral, boxes, at)) due.set(q.chapter, (due.get(q.chapter) ?? 0) + 1);
    // Domande ed esercizio dai capitoli già studiati, se bastano.
    const { paths } = pathsOf(lessons);
    return pickExam({
      items: studied(oral.list(), paths, QUESTIONS), boxes, exercises: studied(calc?.list() ?? [], paths, 1), now: at, rng: randomRng(),
      lastTry: new Map(attempts.filter((a) => a.kind === 'numeric').map((a) => [a.exerciseId.replace(/^calc:/, ''), a.at])),
      weights: new Map(chapterPriorities(attempts, due, subject).map((c) => [c.chapter, c.priority])),
    });
  });

  app.get<{ Params: { id: string } }>(`${base}/:id`, async (req, reply) => {
    const q = oral.get(req.params.id);
    return q ? oralView(q) : reply.code(404).send(NOT_FOUND);
  });

  app.get<{ Params: { id: string } }>(`${base}/:id/card`, async (req, reply) => {
    const q = oral.get(req.params.id);
    if (!q) return reply.code(404).send(NOT_FOUND);
    const { points, answer, followUps, mistake, outside, worked, noteError, study } = q;
    return { points, answer, followUps, mistake, outside, worked, noteError, links: lessons?.links(study) ?? [] } satisfies OralCard;
  });

  app.post<{ Params: { id: string } }>(`${base}/:id/outcome`, async (req, reply) => {
    const q = oral.get(req.params.id);
    if (!q) return reply.code(404).send(NOT_FOUND);
    const body = OutcomeBody.safeParse(req.body);
    if (!body.success || body.data.said.some((i) => i >= q.points.length)) return reply.code(400).send({ error: 'esito non valido: attesi { run, said, durationMs }' });
    const { said, durationMs, exam } = body.data;
    const run = exam === undefined ? body.data.run : examRunId(exam, body.data.run);
    const { passed } = oralVerdict(q.points, said);
    const record = oralRecordId(q.id);
    const at = now();
    return store.transaction((): OralOutcome => {
      const sent = store.listAttempts({ kind: 'theory', chapter: q.chapter }).find((a) => a.exerciseId === record && a.simulationId === run);
      if (!sent) {
        // Le domande d'orale non hanno prove salvate sul server: in `simulationId` va il giro della pagina.
        store.addAttempt({ kind: 'theory', exerciseId: record, chapter: q.chapter, outcome: passed ? 'pass' : 'fail', durationMs, at, simulationId: run });
        store.setBox(record, nextState(store.getBox(record), passed, at));
      }
      return { passed: sent ? sent.outcome === 'pass' : passed, nextInDays: Math.max(1, daysToDue(store.getBox(record)!, at)) };
    });
  });
}
