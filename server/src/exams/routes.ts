/** `{prefix}/exams`: le prove di Statistica, dall'avvio al resoconto. */
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  apiPrefix, hasCode, MAX_DURATION_MIN, MIN_DURATION_MIN, parseStudyRef, R_SLOTS,
  type GradeReport, type RExamItem, type RExamOverview, type RExamRedo, type RExamReport, type RExamSpec, type RExamView, type RSlot, type StudyLink, type SubjectProfile,
} from '@so/shared';
import { attemptOutcome, MAX_SOURCE_BYTES } from '../exercises/routes.ts';
import type { RModule } from '../r/module.ts';
import type { ProgressStore, SavedRExam } from '../store/db.ts';
import { appelli, composeMixed, heldAppelli, historyOf, mixedPool } from './compose.ts';

export interface RExamRoutesDeps {
  module: RModule;
  store: ProgressStore;
  subject: SubjectProfile;
  /** Sezioni `study` con il titolo. */
  links?: (study: string[]) => StudyLink[];
}

const durationMin = z.number().int().min(MIN_DURATION_MIN).max(MAX_DURATION_MIN);
const StartBody = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('appello'), key: z.string(), durationMin }),
  z.strictObject({ kind: z.literal('mista'), durationMin }),
]);
const SubmitBody = z.object({ work: z.partialRecord(z.enum(R_SLOTS), z.object({ code: z.string(), comment: z.string() })) });
const GradeBody = z.object({ slot: z.enum(R_SLOTS), again: z.literal(true).optional() });
/** Oltre il default di 1 MB: una consegna non va mai rifiutata perché è lunga. */
const SUBMIT_BODY_LIMIT = 16 * 1024 * 1024;

const NOT_FOUND = { error: 'prova non trovata' };
const passed = (r: GradeReport | undefined): boolean => r?.outcome === 'pass';
const failed = (r: GradeReport | undefined): boolean => r !== undefined && !r.infrastructure && !passed(r);
const withoutTitle = (study: string[]): StudyLink[] => study.flatMap((ref) => { const s = parseStudyRef(ref); return s ? [{ ...s, title: null }] : []; });

/** Durante la prova il commento modello non c'è: la traccia lo dice com'è. */
export const examTrace = (trace: string): string =>
  trace.replace('e poi confrontali con il commento modello', 'o nel riquadro del commento; dopo la consegna li confronterai con il commento modello');

export function registerRExamRoutes(app: FastifyInstance, { module, store, subject, links = withoutTitle }: RExamRoutesDeps): void {
  const base = `${apiPrefix(subject)}/exams`;
  /** Ciò che nel frattempo non c'è più nei contenuti si salta: il resto si deve poter consegnare. */
  const itemsOf = ({ exercises }: RExamSpec): RExamItem[] => exercises.filter((e) => module.chapterOf(e.id) !== null);
  const seen = () => historyOf(store.listAttempts({ kind: 'r' }).filter((a) => a.outcome !== 'error'), store.listHelp(), store.startedRExams());

  /** Gli esercizi andati male in queste prove (dalla più recente) che nell'ultimo tentativo non sono superati. */
  const redoOf = (exams: SavedRExam[]): RExamRedo[] => {
    const history = seen();
    const found = new Map<string, RExamRedo>();
    for (const { spec, results } of exams) {
      for (const { id, slot } of itemsOf(spec)) {
        if (!failed(results[slot]) || found.has(id) || history.get(id)?.history === 'superato') continue;
        const { title, exam = '' } = module.view(id)!;
        found.set(id, { id, slot, title, exam });
      }
    }
    return [...found.values()];
  };

  const reportOf = (saved: SavedRExam, submittedAt: string): RExamReport => {
    const { spec, work, results } = saved;
    const items = itemsOf(spec);
    const study = [...new Set(items.filter((e) => failed(results[e.slot])).flatMap((e) => module.view(e.id)!.study ?? []))];
    const chapters = new Map<number, StudyLink[]>();
    for (const link of links(study)) chapters.set(link.chapter, [...(chapters.get(link.chapter) ?? []), link]);
    const help = store.listHelp().filter((h) => h.kind === 'r' && h.at >= spec.startedAt && h.at <= submittedAt);
    return {
      state: 'consegnata', spec, submittedAt,
      exercises: items.map(({ slot, id }) => {
        const { title, exam = '', trace, starter, source } = module.view(id)!;
        const { code, comment } = work?.[slot] ?? { code: starter, comment: '' };
        const read = (['hint', 'solution'] as const).filter((what) => help.some((h) => h.exerciseId === id && h.what === what));
        return { slot, id, title, exam, trace, code, comment, blank: !hasCode(code, starter), report: results[slot]!, ...(read.length > 0 && { help: read }), source };
      }),
      review: [...chapters].sort(([a], [b]) => a - b)
        .map(([chapter, sections]) => ({ chapter, title: subject.chapters[chapter - 1]?.title ?? '', sections })),
      redo: redoOf([saved]),
    };
  };

  const viewOf = (saved: SavedRExam): RExamView => {
    const { spec, submittedAt, results } = saved;
    const items = itemsOf(spec);
    if (submittedAt === null) {
      // Solo ciò che serve a lavorare: titolo, capitolo e provenienza direbbero come si risolve.
      return { state: 'aperta', spec, exercises: items.map(({ slot, id }) => { const { trace, starter } = module.view(id)!; return { slot, id, trace: examTrace(trace), starter }; }) };
    }
    const left = items.filter((e) => !results[e.slot]).map((e) => e.slot);
    return left.length > 0 ? { state: 'in-correzione', spec, submittedAt, total: items.length, left, work: saved.work ?? {} } : reportOf(saved, submittedAt);
  };

  /** Una correzione alla volta, anche con due schede aperte: ogni R occupa molta memoria. */
  let queue: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(job: () => Promise<T>): Promise<T> => {
    const mine = queue.then(job);
    queue = mine.catch(() => {});
    return mine;
  };

  /** Non lancia mai: un correttore guasto è un guasto del computer, e si riprova. */
  const gradeSource = async (id: string, source: string): Promise<GradeReport> => {
    const stopped = (notice: string): GradeReport => ({ exerciseId: id, kind: 'r', outcome: 'error', checks: [], warnings: [], notices: [notice], durationMs: 0 });
    if (Buffer.byteLength(source, 'utf8') > MAX_SOURCE_BYTES) return stopped('Codice troppo lungo (max 200 KB): non corretto.');
    try {
      return await module.grade(id, source);
    } catch (e) {
      console.error(`Correzione di r/${id} non riuscita:`, e);
      return { ...stopped('Il correttore si è interrotto: i dettagli tecnici sono nel terminale dell’app.'), infrastructure: true };
    }
  };

  /**
   * Corregge ciò che è stato consegnato. Un esito vero non si rifà; uno interrotto (tempo o memoria) solo a richiesta
   * (`again`), e se allora R non parte resta com'è: risponde `false`. La prova ha un tentativo solo per esercizio: quello nuovo prende il posto del vecchio.
   */
  const gradeSlot = (examId: string, slot: RSlot, again: boolean): Promise<boolean> => inTurn(async () => {
    const { spec, work, results, submittedAt } = store.getRExam(examId)!;
    const item = itemsOf(spec).find((e) => e.slot === slot);
    const old = results[slot];
    if (!item || (old && !old.infrastructure && !(again && old.interrupted))) return true;
    const report = await gradeSource(item.id, work?.[slot]?.code ?? module.view(item.id)!.starter);
    if (report.infrastructure && old?.interrupted) return false;
    store.transaction(() => {
      store.setRExamResult(examId, slot, report);
      const outcome = attemptOutcome(report);
      if (!outcome) return;
      store.replaceExamAttempt({
        kind: 'r', exerciseId: item.id, chapter: module.chapterOf(item.id)!, outcome, durationMs: report.durationMs, at: submittedAt!, simulationId: examId,
      });
    });
    return true;
  });

  app.get(base, async (): Promise<RExamOverview> => {
    const pool = appelli(module.list());
    const past = seen();
    const historyFor = (id: string) => past.get(id)?.history ?? 'nuovo';
    const all = store.listRExams();
    const open = all.find((e) => e.submittedAt === null);
    const submitted = all.filter((e): e is SavedRExam & { submittedAt: string } => e.submittedAt !== null)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    // Il seme sceglie solo a parità: quanti sono già visti o superati non dipende da lui.
    const started = store.startedRExams();
    const usable = mixedPool(pool, started, past);
    const mixed = composeMixed(0, usable, past);
    return {
      appelli: pool.map(({ key, label, exercises }) => ({ key, label, exercises: exercises.map(({ slot, id }) => ({ slot, history: historyFor(id) })) })),
      // Se servono anche quelli, da parte non ne resta nessuno.
      held: usable === pool ? [] : heldAppelli(pool, started, past).map((a) => a.key),
      mixed: mixed && { history: mixed.map((e) => historyFor(e.id)) },
      ...(module.missingTools?.includes('r') && { noR: true as const }),
      open: open ? { id: open.spec.id, label: open.spec.label, startedAt: open.spec.startedAt, durationMin: open.spec.durationMin } : null,
      history: submitted.map(({ spec, submittedAt, results }) => {
        const reports = itemsOf(spec).map((e) => results[e.slot]);
        return {
          id: spec.id, label: spec.label, submittedAt, passed: reports.filter(passed).length, total: reports.length,
          pending: reports.filter((r) => !r || r.infrastructure).length,
        };
      }),
      redo: redoOf(submitted),
    };
  });

  app.post(base, async (req, reply) => {
    const body = StartBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: `richiesta non valida: un appello o una prova mista, con una durata da ${MIN_DURATION_MIN} a ${MAX_DURATION_MIN} minuti` });
    if (store.listRExams().some((e) => e.submittedAt === null)) {
      return reply.code(409).send({ error: 'c’è già una prova in corso: riprendila, consegnala o abbandonala' });
    }
    const seed = Math.floor(Math.random() * 2 ** 31);
    const pool = appelli(module.list());
    const startedAt = new Date().toISOString();
    const common = { id: `prova-${startedAt.replace(/\D/g, '')}-${seed}`, startedAt, durationMin: body.data.durationMin };
    let spec: RExamSpec;
    if (body.data.kind === 'appello') {
      const { key } = body.data;
      const appello = pool.find((a) => a.key === key);
      if (!appello) return reply.code(404).send({ error: 'appello non trovato' });
      spec = { ...common, kind: 'appello', label: appello.label, exercises: appello.exercises };
    } else {
      const past = seen();
      const exercises = composeMixed(seed, mixedPool(pool, store.startedRExams(), past), past);
      if (!exercises) return reply.code(422).send({ error: 'la prova mista ha bisogno di almeno quattro appelli completi' });
      spec = { ...common, kind: 'mista', label: 'Prova mista', exercises };
    }
    store.saveRExam(spec);
    return viewOf(store.getRExam(spec.id)!);
  });

  app.get(`${base}/:id`, async (req, reply) => {
    const saved = store.getRExam((req.params as { id: string }).id);
    return saved ? viewOf(saved) : reply.code(404).send(NOT_FOUND);
  });

  app.delete(`${base}/:id`, async (req, reply) => {
    const { id } = req.params as { id: string };
    if (!store.getRExam(id)) return reply.code(404).send(NOT_FOUND);
    if (!store.deleteRExam(id)) return reply.code(409).send({ error: 'prova già consegnata' });
    return reply.code(204).send();
  });

  app.post(`${base}/:id/submit`, { bodyLimit: SUBMIT_BODY_LIMIT }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = SubmitBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: 'consegna non valida' });
    if (!store.getRExam(id)) return reply.code(404).send(NOT_FOUND);
    if (!store.submitRExam(id, body.data.work, new Date().toISOString())) return reply.code(409).send({ error: 'prova già consegnata' });
    return viewOf(store.getRExam(id)!);
  });

  app.post(`${base}/:id/grade`, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = GradeBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: `esercizio non valido: uno tra ${R_SLOTS.join(', ')}` });
    const saved = store.getRExam(id);
    if (!saved) return reply.code(404).send(NOT_FOUND);
    if (saved.submittedAt === null) return reply.code(409).send({ error: 'la prova non è ancora consegnata' });
    if (!(await gradeSlot(id, body.data.slot, body.data.again === true))) {
      return reply.code(503).send({ error: 'R non è partito per un problema del computer, l’esito resta quello di prima' });
    }
    return viewOf(store.getRExam(id)!);
  });
}
