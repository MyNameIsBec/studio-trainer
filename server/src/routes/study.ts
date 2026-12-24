import type { FastifyInstance, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { LessonStatus, PretestResult } from '@so/shared';
import { StudyError, type Lessons } from '../study/lessons.ts';
import { isCorrect } from '../theory/bank.ts';

const PretestBody = z.object({ questionId: z.string(), selected: z.array(z.number().int().min(0)).min(1).max(4) });
const StatusBody = z.object({ status: z.enum(['da-fare', 'iniziata', 'fatta']) });

interface StepParams {
  chapter: string;
  sezione: string;
}

/** `base`: `/api`, o quello della materia (`/api/statistica`). */
export function registerStudyRoutes(app: FastifyInstance, lessons: Lessons, base = '/api'): void {
  /** Vault assente o sezione rinominata: messaggio per lo studente, non un errore del server. */
  const guarded = <T>(reply: FastifyReply, fn: () => T): T | FastifyReply => {
    try {
      return fn();
    } catch (e) {
      if (e instanceof StudyError) return reply.code(e.status).send({ error: e.message });
      throw e;
    }
  };

  app.get(`${base}/study`, async (_req, reply) => guarded(reply, () => lessons.paths()));

  app.get<{ Params: StepParams }>(`${base}/study/:chapter/:sezione`, async (req, reply) =>
    guarded(reply, () => lessons.lesson(Number(req.params.chapter), req.params.sezione)));

  // Solo { correct }: la risposta giusta lo studente la cerca nel testo. Nessun effetto su tentativi e Leitner.
  app.post<{ Params: StepParams }>(`${base}/study/:chapter/:sezione/pretest`, async (req, reply) => {
    const body = PretestBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: 'body non valido: atteso { questionId, selected: number[] }' });
    const { questionId, selected } = body.data;
    return guarded(reply, (): PretestResult | FastifyReply => {
      const q = lessons.question(Number(req.params.chapter), req.params.sezione, questionId);
      if (!q) return reply.code(404).send({ error: 'domanda non trovata in questa tappa' });
      if (selected.some((i) => i >= q.options.length)) return reply.code(400).send({ error: 'opzione inesistente' });
      return { correct: isCorrect(q, selected) };
    });
  });

  app.post<{ Params: StepParams }>(`${base}/study/:chapter/:sezione/status`, async (req, reply) => {
    const body = StatusBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: 'stato non valido: da-fare, iniziata o fatta' });
    return guarded(reply, (): { status: LessonStatus } => ({
      status: lessons.setStatus(Number(req.params.chapter), req.params.sezione, body.data.status),
    }));
  });
}
