import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { MAX_SOURCE_BYTES } from '../exercises/routes.ts';
import type { RModule } from './module.ts';

/**
 * Il codice da eseguire (`source`, o `code` se è una selezione, con ciò che la precede e la segue nel file). Con `line`,
 * `source` è tutto il file e si esegue l'istruzione su quella riga.
 */
const RunBody = z.object({
  source: z.string().optional(), code: z.string().optional(), before: z.string().optional(), after: z.string().optional(),
  line: z.number().int().min(1).optional(),
})
  .refine((b) => (b.source === undefined) !== (b.code === undefined))
  .refine((b) => b.line === undefined || (b.source !== undefined && b.before === undefined))
  .refine((b) => b.after === undefined || b.code !== undefined)
  .transform((b) => ({ source: (b.source ?? b.code)!, before: b.before, after: b.after, line: b.line }));

/** `POST {prefix}/exercises/r/:id/run`, accanto alle rotte degli esercizi. Non riceve l'archivio: eseguire non è un tentativo. */
export function registerRRunRoute(app: FastifyInstance, { module, prefix = '/api' }: { module: RModule; prefix?: string }): void {
  app.post(`${prefix}/exercises/r/:id/run`, async (req, reply) => {
    const { id } = req.params as { id: string };
    if (module.chapterOf(id) === null) return reply.code(404).send({ error: 'esercizio non trovato' });
    const body = RunBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: 'body non valido: atteso { source: string, line?: number } oppure { before?: string, code: string, after?: string }' });
    const { source, before, after, line } = body.data;
    const bytes = [source, before, after].reduce((sum, text) => sum + Buffer.byteLength(text ?? '', 'utf8'), 0);
    if (bytes > MAX_SOURCE_BYTES) return reply.code(413).send({ error: 'sorgente troppo grande (max 200 KB)' });
    return module.run(id, source, before, { after, line });
  });
}
