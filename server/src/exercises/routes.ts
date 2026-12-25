import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { CodeExerciseView, GradeReport, Hint, Outcome, StudyLink } from '@so/shared';
import { heldExercises } from '../exams/state.ts';
import type { ProgressStore } from '../store/db.ts';
import type { CodeExerciseModule } from './types.ts';

export const MAX_SOURCE_BYTES = 200 * 1024;
const GradeBody = z.object({ source: z.string() });
const KindSchema = z.enum(['script', 'program', 'monitor']);
/** R è delle materie con un prefisso: per Sistemi Operativi resta un tipo che non esiste. */
const SubjectKindSchema = z.enum([...KindSchema.options, 'r']);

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
  /** `/api`, o quello della materia (`/api/statistica`). */
  base = '/api',
  /** Perché gli esercizi in R non si sono potuti leggere. */
  rProblem?: string,
): void {
  const byKind = (kind: string): CodeExerciseModule | undefined => modules.find((m) => m.kind === kind);
  const passedR = (): Set<string> => new Set(store.listAttempts({ kind: 'r' }).filter((a) => a.outcome === 'pass').map((a) => a.exerciseId));

  const inOpenExam = (id: string): boolean => store.listRExams().some((e) => e.submittedAt === null && e.spec.exercises.some((x) => x.id === id));

  app.get(`${base}/exercises`, async (req, reply) => {
    const { kind } = req.query as { kind?: string };
    if (kind === undefined) return modules.flatMap((m) => m.list());
    const mod = byKind(kind);
    if (!mod && !(base === '/api' ? KindSchema : SubjectKindSchema).safeParse(kind).success) return reply.code(400).send({ error: 'tipo di esercizio non valido' });
    // Un elenco vuoto direbbe che non ce ne sono: si dice invece che cosa non va.
    if (!mod && kind === 'r' && rProblem) return reply.code(503).send({ error: rProblem });
    const list = mod?.list() ?? [];
    // Il segno dei superati nell'elenco di R; gli elenchi di Sistemi Operativi non cambiano.
    if (mod?.kind !== 'r') return list;
    const passed = passedR();
    const held = heldExercises(store, list);
    const inExam = new Map(store.listAttempts({ kind: 'r' }).flatMap((a) =>
      (a.simulationId === null ? [] : [[a.exerciseId, { id: a.simulationId, passed: a.outcome === 'pass' }]])));
    return list.map((e) => ({ ...e, passed: passed.has(e.id), ...(inExam.has(e.id) && { inExam: inExam.get(e.id) }), ...(held.has(e.id) && { held: true as const }) }));
  });

  app.get(`${base}/exercises/:kind/:id`, async (req, reply) => {
    const { kind, id } = req.params as { kind: string; id: string };
    const view = byKind(kind)?.view(id);
    if (!view) return reply.code(404).send({ error: 'esercizio non trovato' });
    return { ...view, ...(view.kind === 'r' && { passed: passedR().has(id), ...(inOpenExam(id) && { inOpenExam: true as const }) }), ...(view.study && studyLinks && { studyLinks: studyLinks(view.study) }) } satisfies CodeExerciseView;
  });

  // senza HEAD: chiederlo registrerebbe un aiuto che nessuno ha visto
  app.get(`${base}/exercises/:kind/:id/solution`, { exposeHeadRoute: false }, async (req, reply) => {
    const { kind, id } = req.params as { kind: string; id: string };
    const mod = byKind(kind);
    const sol = mod?.solution(id);
    if (!mod || !sol) return reply.code(404).send({ error: 'esercizio non trovato' });
    // In R il commento modello sta qui: rileggerlo dopo aver superato l'esercizio non è un aiuto, tranne durante una prova che lo contiene.
    if (mod.kind !== 'r' || !passedR().has(id) || inOpenExam(id)) store.addHelp(mod.kind, id, 'solution', new Date().toISOString());
    return sol;
  });

  app.get(`${base}/exercises/:kind/:id/hints/:n`, { exposeHeadRoute: false }, async (req, reply) => {
    const { kind, id, n } = req.params as { kind: string; id: string; n: string };
    const mod = byKind(kind);
    const text = /^[1-3]$/.test(n) ? mod?.hint(id, Number(n)) : null;
    if (!mod || !text) return reply.code(404).send({ error: 'suggerimento non trovato' });
    store.addHelp(mod.kind, id, 'hint', new Date().toISOString());
    return { n: Number(n), text } satisfies Hint;
  });

  app.post(`${base}/exercises/:kind/:id/grade`, async (req, reply) => {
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
