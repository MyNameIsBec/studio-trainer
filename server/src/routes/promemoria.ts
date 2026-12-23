import fs from 'node:fs';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { PROMEMORIA_KEYS, type Promemoria, type PromemoriaKey } from '@so/shared';

/** Schede di sintassi: la chiave si cerca in un elenco fisso, non diventa mai un percorso arbitrario. */
export function registerPromemoriaRoutes(app: FastifyInstance, dir: string): void {
  app.get('/api/promemoria/:key', async (req, reply) => {
    const { key } = req.params as { key: string };
    const file = PROMEMORIA_KEYS.includes(key as PromemoriaKey) ? path.join(dir, `${key}.md`) : null;
    if (file === null || !fs.existsSync(file)) return reply.code(404).send({ error: 'promemoria non trovato' });
    const [first = '', ...rest] = fs.readFileSync(file, 'utf8').split('\n');
    return { title: first.replace(/^#\s*/, ''), markdown: rest.join('\n').trim() } satisfies Promemoria;
  });
}
