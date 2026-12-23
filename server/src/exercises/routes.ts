import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { CodeExerciseView, CodeKind, GradeReport, Hint, Outcome, StudyLink } from '@so/shared';
import type { ProgressStore } from '../store/db.ts';
import type { CodeExerciseModule } from './types.ts';

export const MAX_SOURCE_BYTES = 200 * 1024;
const GradeBody = z.object({ source: z.string() });
const KindSchema = z.enum(['script', 'program', 'monitor']);

/**
 * L'esito da salvare, `null` se non è un tentativo (guasto del computer). Un errore di compilazione è un fallimento:
 * un `error` salvato resterebbe ambiguo e il riepilogo lo ignora.
 */
export function attemptOutcome({ outcome, infrastructure }: GradeReport): Outcome | null {
  if (infrastructure) return null;
  return outcome === 'error' ? 'fail' : outcome;
}

export function registerExerciseRoutes(
  app: FastifyInstance,
  modules: CodeExerciseModule[],
  store: ProgressStore,
  /** Risolve le sezioni `study` in link con titolo. */
  studyLinks?: (study: string[]) => StudyLink[],
): void {
  const byKind = (kind: string): CodeExerciseModule | undefined => modules.find((m) => m.kind === kind);

  app.get('/api/exercises', async (req, reply) => {
    const { kind } = req.query as { kind?: string };
    if (kind === undefined) return modules.flatMap((m) => m.list());
    const k = KindSchema.safeParse(kind);
    if (!k.success) return reply.code(400).send({ error: 'tipo di esercizio non valido' });
    return byKind(k.data satisfies CodeKind)?.list() ?? [];
  });

  app.get('/api/exercises/:kind/:id', async (req, reply) => {
    const { kind, id } = req.params as { kind: string; id: string };
    const view = byKind(kind)?.view(id);
    if (!view) return reply.code(404).send({ error: 'esercizio non trovato' });
    return { ...view, ...(view.study && studyLinks && { studyLinks: studyLinks(view.study) }) } satisfies CodeExerciseView;
  });

  // senza HEAD: chiederlo registrerebbe un aiuto che nessuno ha visto
  app.get('/api/exercises/:kind/:id/solution', { exposeHeadRoute: false }, async (req, reply) => {
    const { kind, id } = req.params as { kind: string; id: string };
    const mod = byKind(kind);
    const sol = mod?.solution(id);
    if (!mod || !sol) return reply.code(404).send({ error: 'esercizio non trovato' });
    // Riguardare la soluzione nel report di una prova consegnata (?da=report) non è un aiuto ricevuto.
    if ((req.query as { da?: string }).da !== 'report') store.addHelp(mod.kind, id, 'solution', new Date().toISOString());
    return sol;
  });

  app.get('/api/exercises/:kind/:id/hints/:n', { exposeHeadRoute: false }, async (req, reply) => {
    const { kind, id, n } = req.params as { kind: string; id: string; n: string };
    const mod = byKind(kind);
    const text = /^[1-3]$/.test(n) ? mod?.hint(id, Number(n)) : null;
    if (!mod || !text) return reply.code(404).send({ error: 'suggerimento non trovato' });
    store.addHelp(mod.kind, id, 'hint', new Date().toISOString());
    return { n: Number(n), text } satisfies Hint;
  });

  app.post('/api/exercises/:kind/:id/grade', async (req, reply) => {
    const { kind, id } = req.params as { kind: string; id: string };
    const mod = byKind(kind);
    const chapter = mod?.chapterOf(id) ?? null;
    if (!mod || chapter === null) return reply.code(404).send({ error: 'esercizio non trovato' });
    const body = GradeBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: 'body non valido: atteso { source: string }' });
    if (Buffer.byteLength(body.data.source, 'utf8') > MAX_SOURCE_BYTES) {
      return reply.code(413).send({ error: 'sorgente troppo grande (max 200 KB)' });
    }
    const report = await mod.grade(id, body.data.source);
    const outcome = attemptOutcome(report);
    if (outcome) {
      store.addAttempt({
        kind: mod.kind, exerciseId: id, chapter, outcome, durationMs: report.durationMs,
        at: new Date().toISOString(), simulationId: null,
      });
    }
    return report;
  });
}
