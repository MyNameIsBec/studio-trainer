import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { ProgressStore } from '../store/db.ts';

// Le dipendenze viaggiano in un oggetto così le route successive (riepilogo) possono aggiungere campi.
export interface ProgressRoutesDeps {
  store: ProgressStore;
}

const AttemptBody = z.object({
  kind: z.enum(['script', 'program', 'monitor', 'theory', 'numeric']),
  exerciseId: z.string().min(1),
  chapter: z.number().int().min(1).max(13),
  outcome: z.enum(['pass', 'fail', 'error']),
  durationMs: z.number().int().min(0),
  simulationId: z.string().nullable(),
});

export function registerProgressRoutes(app: FastifyInstance, deps: ProgressRoutesDeps): void {
  const { store } = deps;
  app.post('/api/attempts', async (req, reply) => {
    const parsed = AttemptBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'tentativo non valido', details: parsed.error.issues });
    store.addAttempt({ ...parsed.data, at: new Date().toISOString() });
    return reply.code(201).send({ ok: true });
  });
}
