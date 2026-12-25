import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { CalcCheckRequest, CalcListItem } from '@so/shared';
import type { ProgressStore } from '../store/db.ts';
import type { CalcModule } from './module.ts';

export interface CalcRoutesDeps {
  module: CalcModule;
  store: Pick<ProgressStore, 'addAttempt' | 'listAttempts'>;
  /** Davanti a `/calc`: "/api/fisica", "/api/statistica". */
  prefix: string;
}

const MAX_SEED = 2 ** 32 - 1;
const SeedQuery = z.object({ seed: z.coerce.number().int().min(0).max(MAX_SEED).default(0) });
const CheckBody = z.object({
  seed: z.number().int().min(0).max(MAX_SEED),
  law: z.number().int().min(0).optional(),
  answers: z.record(z.string().max(100), z.string().max(200)).optional(),
  durationMs: z.number().int().min(0).default(0),
  record: z.boolean().default(true),
}) satisfies z.ZodType<CalcCheckRequest>;

export function registerCalcRoutes(app: FastifyInstance, { module, store, prefix }: CalcRoutesDeps): void {
  app.get(`${prefix}/calc`, async (): Promise<CalcListItem[]> => {
    const passed = new Set(store.listAttempts({ kind: 'numeric' }).filter((a) => a.outcome === 'pass').map((a) => a.exerciseId));
    return module.list().map((e) => (passed.has(`calc:${e.id}`) ? { ...e, passed: true } : e));
  });

  app.get<{ Params: { id: string } }>(`${prefix}/calc/:id`, async (req, reply) => {
    const query = SeedQuery.safeParse(req.query);
    if (!query.success) return reply.code(400).send({ error: 'il seme è un numero intero da 0 in su' });
    return module.view(req.params.id, query.data.seed) ?? reply.code(404).send({ error: 'esercizio non trovato' });
  });

  app.post<{ Params: { id: string } }>(`${prefix}/calc/:id/check`, async (req, reply) => {
    const body = CheckBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: 'risposta non valida: attesi { seed, law?, answers? }' });
    const { seed, law, answers, durationMs, record } = body.data;
    const exercise = module.list().find((e) => e.id === req.params.id);
    if (!exercise) return reply.code(404).send({ error: 'esercizio non trovato' });
    const result = module.check(exercise.id, seed, answers ?? null, law);
    if (!result) return reply.code(400).send({ error: 'questo esercizio non chiede la legge: mancano i risultati' });
    if (result.status === 'corretta' && record) {
      store.addAttempt({
        kind: 'numeric', exerciseId: `calc:${exercise.id}`, chapter: exercise.chapter,
        outcome: result.passed ? 'pass' : 'fail', durationMs, at: new Date().toISOString(), simulationId: null,
      });
    }
    return result;
  });
}
