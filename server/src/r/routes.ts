import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { MAX_SOURCE_BYTES } from '../exercises/routes.ts';
import type { RModule } from './module.ts';

/** Il codice da eseguire (`source`, o `code` se è una selezione) e, facoltativo, ciò che lo precede nel file. */
const RunBody = z.object({ source: z.string().optional(), code: z.string().optional(), before: z.string().optional() })
  .refine((b) => (b.source === undefined) !== (b.code === undefined))
  .transform((b) => ({ source: (b.source ?? b.code)!, before: b.before }));

/** `POST {prefix}/exercises/r/:id/run`, accanto alle rotte degli esercizi. Non riceve l'archivio: eseguire non è un tentativo. */
export function registerRRunRoute(app: FastifyInstance, { module, prefix = '/api' }: { module: RModule; prefix?: string }): void {
  app.post(`${prefix}/exercises/r/:id/run`, async (req, reply) => {
    const { id } = req.params as { id: string };
    if (module.chapterOf(id) === null) return reply.code(404).send({ error: 'esercizio non trovato' });
    const body = RunBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: 'body non valido: atteso { source: string } oppure { before?: string, code: string }' });
    if (Buffer.byteLength(body.data.source, 'utf8') + Buffer.byteLength(body.data.before ?? '', 'utf8') > MAX_SOURCE_BYTES) return reply.code(413).send({ error: 'sorgente troppo grande (max 200 KB)' });
    return module.run(id, body.data.source, body.data.before);
  });
}
