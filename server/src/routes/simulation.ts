import type { FastifyInstance, FastifyReply } from 'fastify';
import { z } from 'zod';
import {
  EXAM_MODES, EXAM_TOPICS, MAX_DURATION_MIN, MIN_DURATION_MIN, PAST_EXAMS, examScheduling, examTitle, obsidianLink, pastExam,
  scheduling as schedulingModule,
  type CodeExerciseView, type CodeKind, type ExamMode, type GradeReport, type SimulationHistoryEntry, type SimulationOverview, type SimulationReport, type SimulationReview,
  type SimulationSpec, type SimulationSubmission, type SchedAnswer, type SimulationView, type SubmittedSimulation, type TheoryAnswerResult,
} from '@so/shared';
import { attemptOutcome, MAX_SOURCE_BYTES } from '../exercises/routes.ts';
import type { CodeExerciseModule } from '../exercises/types.ts';
import { composePastExam, composeSimulation, missingContent, missingForPastExam, type SimulationPool } from '../simulation/compose.ts';
import { buildReport } from '../simulation/report.ts';
import type { ProgressStore } from '../store/db.ts';
import { isCorrect, toQuestionView, type TheoryBank } from '../theory/bank.ts';
import { nextState } from '../theory/leitner.ts';

export interface SimulationRoutesDeps {
  modules: CodeExerciseModule[];
  bank: TheoryBank;
  store: ProgressStore;
}

const MODES = Object.keys(EXAM_MODES) as [ExamMode, ...ExamMode[]];
const StartBody = z
  .object({
    mode: z.enum(MODES),
    durationMin: z.number().int().min(MIN_DURATION_MIN).max(MAX_DURATION_MIN).optional(),
    seed: z.number().int().min(0).max(2 ** 32 - 1).optional(),
    withC: z.boolean().optional(),
    withScheduling: z.boolean().optional(),
  })
  .refine((b) => b.withC === undefined || b.mode === 'finale')
  .refine((b) => b.withScheduling === undefined || b.mode !== 'itinere');
/** Prova vera: parti e durata sono quelle dell'esame, non si può scegliere altro. */
const PastBody = z.strictObject({
  pastExam: z.string().refine((key) => pastExam(key) !== undefined),
  seed: z.number().int().min(0).max(2 ** 32 - 1).optional(),
});
const randomSeed = () => Math.floor(Math.random() * 2 ** 31);
const SubmitBody = z.object({
  code: z.object({ script: z.string().optional(), programs: z.record(z.string(), z.string()), monitor: z.string().optional() }),
  theory: z.record(z.string(), z.array(z.number())),
  // Senza controlli: una risposta malformata è solo errata, non fa rifiutare la consegna.
  scheduling: z.unknown().optional().transform((x) => x as SchedAnswer | undefined),
});
/** Oltre il default di 1 MB: una consegna non va mai rifiutata perché il codice è lungo. */
const SUBMIT_BODY_LIMIT = 16 * 1024 * 1024;

const NOT_FOUND = { error: 'simulazione non trovata' };

const codeReports = (code: SimulationReport['code']): GradeReport[] =>
  [code.script, ...code.programs, code.monitor].filter((r) => r !== null);

/** Gli esercizi e le domande con cui si compone una prova. */
export function simulationPool(modules: CodeExerciseModule[], bank: TheoryBank): SimulationPool {
  const list = (kind: CodeKind) => modules.find((m) => m.kind === kind)?.list() ?? [];
  const monitors = list('monitor');
  return {
    scripts: list('script'),
    programs: list('program'),
    monitors,
    missingTools: modules.flatMap((m) => m.missingTools ?? []),
    // Nei blocchi solo scelta multipla: i vero/falso restano nei quiz per capitolo.
    theory: [...EXAM_TOPICS.flatMap((t) => bank.byTopic(t.id).filter((q) => q.type === 'mcq')), ...monitors.flatMap((m) => bank.byMonitor(m.id))],
  };
}

export function registerSimulationRoutes(app: FastifyInstance, { modules, bank, store }: SimulationRoutesDeps): void {
  const moduleOf = (kind: CodeKind) => modules.find((m) => m.kind === kind);
  const viewOf = (kind: CodeKind, id: string) => moduleOf(kind)?.view(id) ?? null;
  /** Consegne in correzione, per id. */
  const grading = new Map<string, Promise<unknown>>();

  const pool = (): SimulationPool => simulationPool(modules, bank);

  /** Toglie dalla prova ciò che nel frattempo non c'è più nei contenuti: il resto si deve poter consegnare. */
  const available = (spec: SimulationSpec): SimulationSpec => {
    const has = (kind: CodeKind) => (id: string) => moduleOf(kind)?.chapterOf(id) != null;
    const known = (id: string) => bank.get(id) !== null;
    return {
      ...spec,
      script: spec.script !== null && has('script')(spec.script) ? spec.script : null,
      programs: spec.programs.filter(has('program')),
      monitor: spec.monitor !== null && has('monitor')(spec.monitor) ? spec.monitor : null,
      monitorFollowUp: spec.monitorFollowUp.filter(known),
      theoryBlocks: spec.theoryBlocks.map((b) => ({ ...b, questions: b.questions.filter(known) })),
    };
  };

  const toView = (saved: SimulationSpec, submitted: boolean): SimulationView => {
    const spec = available(saved);
    // Traccia originale e nota di provenienza possono descrivere la soluzione: solo dopo la consegna.
    const code = (v: CodeExerciseView | null): CodeExerciseView | null =>
      v && !submitted ? { ...v, originalTrace: '', source: { note: '', section: '', link: '' } } : v;
    const questions = (ids: string[]) => ids.map((id) => bank.get(id)!).map((q) => toQuestionView(q, q.chapter));
    return {
      spec: saved,
      script: spec.script === null ? null : code(viewOf('script', spec.script)),
      programs: spec.programs.map((id) => code(viewOf('program', id))!),
      monitor: spec.monitor === null ? null : code(viewOf('monitor', spec.monitor)),
      monitorFollowUp: questions(spec.monitorFollowUp),
      theory: spec.theoryBlocks.map((b) => ({
        topic: b.topic, label: EXAM_TOPICS.find((t) => t.id === b.topic)?.label ?? b.topic, questions: questions(b.questions),
      })),
    };
  };

  /** Non lancia mai: un correttore guasto non deve far perdere la consegna delle altre parti (ed è un guasto del computer). */
  const gradeOne = async (kind: CodeKind, id: string, source: string): Promise<GradeReport> => {
    const failed = (notice: string): GradeReport =>
      ({ exerciseId: id, kind, outcome: 'error', checks: [], warnings: [], notices: [notice], durationMs: 0 });
    if (Buffer.byteLength(source, 'utf8') > MAX_SOURCE_BYTES) return failed('Sorgente troppo grande (max 200 KB): non corretto.');
    try {
      return await moduleOf(kind)!.grade(id, source);
    } catch (e) {
      console.error(`Correzione di ${kind}/${id} non riuscita:`, e);
      return { ...failed('Il correttore si è interrotto: i dettagli tecnici sono nel terminale dell’app.'), infrastructure: true };
    }
  };

  const gradeAnswer = (id: string, selected: number[]): TheoryAnswerResult => {
    const q = bank.get(id)!;
    return {
      questionId: id, correct: isCorrect(q, selected), correctIndices: q.correct, spiegazione: q.spiegazione,
      sezione: q.sezione, link: obsidianLink(q.note),
      // Una sbagliata torna in scatola 1 con la consegna; una giusta non si muove.
      box: isCorrect(q, selected) ? store.getBox(id)?.box ?? 1 : 1,
    };
  };

  /** Corregge in sequenza e salva tutto insieme; `null` se la prova risulta già consegnata. */
  const gradeAndSave = async (saved: SimulationSpec, body: SimulationSubmission, submittedAt: string): Promise<SimulationReport | null> => {
    const spec = available(saved);
    const code: SimulationReport['code'] = { script: null, programs: [], monitor: null };
    if (spec.script !== null) code.script = await gradeOne('script', spec.script, body.code.script ?? '');
    for (const id of spec.programs) code.programs.push(await gradeOne('program', id, body.code.programs[id] ?? ''));
    if (spec.monitor !== null) code.monitor = await gradeOne('monitor', spec.monitor, body.code.monitor ?? '');
    const theory = [...spec.theoryBlocks.flatMap((b) => b.questions), ...spec.monitorFollowUp].map((id) => gradeAnswer(id, body.theory[id] ?? []));

    const chapterOf = (kind: CodeKind, id: string) => moduleOf(kind)!.chapterOf(id)!;
    const theoryChapter = (id: string) => bank.get(id)!.chapter;
    const scheduling = spec.scheduling && schedulingModule.grade(examScheduling(spec.scheduling), body.scheduling as SchedAnswer);
    const report = buildReport(spec, code, theory, chapterOf, theoryChapter, submittedAt, scheduling);
    return store.transaction(() => {
      if (!store.submitSimulation(spec.id, report, submittedAt, body)) return null;
      const base = { at: submittedAt, simulationId: spec.id };
      for (const r of [code.script, ...code.programs, code.monitor]) {
        const outcome = r && attemptOutcome(r);
        if (r && outcome) store.addAttempt({ ...base, kind: r.kind, exerciseId: r.exerciseId, chapter: chapterOf(r.kind, r.exerciseId), outcome, durationMs: r.durationMs });
      }
      for (const t of theory) {
        // Sbagliare in prova conta per il ripasso a intervalli; indovinare in prova no. La consegna è una sola.
        if (!t.correct) store.setBox(t.questionId, nextState(store.getBox(t.questionId), false, submittedAt));
        store.addAttempt({ ...base, kind: 'theory', exerciseId: t.questionId, chapter: theoryChapter(t.questionId), outcome: t.correct ? 'pass' : 'fail', durationMs: 0 });
      }
      if (scheduling) {
        store.addAttempt({
          ...base, kind: 'numeric', exerciseId: `scheduling:${spec.scheduling!.algo}`, chapter: schedulingModule.chapter,
          outcome: scheduling.every((f) => f.ok) ? 'pass' : 'fail', durationMs: 0,
        });
      }
      return report;
    });
  };

  /** Superati e totale di una prova consegnata, come nel suo report. */
  const historyEntry = ({ spec, submittedAt }: { spec: SimulationSpec; submittedAt: string }): SimulationHistoryEntry => {
    const { byKind, code } = store.getSimulation(spec.id)!.report!;
    const sum = (of: 'passed' | 'total') => byKind.reduce((n, k) => n + k[of], 0);
    const ungraded = codeReports(code).filter((r) => r.infrastructure).length;
    return { id: spec.id, label: examTitle(spec), submittedAt, passed: sum('passed'), total: sum('total'), ungraded };
  };

  /** Esercizi e domande della prova il cui ultimo tentativo dopo la consegna è superato. */
  const redone = (spec: SimulationSpec, report: SimulationReport, since: string): string[] => {
    const asked = new Set([
      ...codeReports(report.code).map((r) => `${r.kind}/${r.exerciseId}`),
      ...report.theory.map((t) => `theory/${t.questionId}`),
      ...(spec.scheduling ? [`numeric/scheduling:${spec.scheduling.algo}`] : []),
    ]);
    // In ordine di data: per ogni chiave resta l'ultimo.
    const latest = new Map(store.listAttempts({ since }).filter((a) => a.simulationId !== report.id).map((a) => [`${a.kind}/${a.exerciseId}`, a.outcome]));
    return [...latest].flatMap(([key, outcome]) => (outcome === 'pass' && asked.has(key) ? [key] : []));
  };

  const reviewOf = (saved: SimulationSpec, report: SimulationReport, submittedAt: string): SimulationReview => {
    const view = toView(saved, true);
    const byId = new Map([...view.theory.flatMap((b) => b.questions), ...view.monitorFollowUp].map((q) => [q.id, q]));
    const exercises = [view.script, ...view.programs, view.monitor].flatMap((v) => {
      const graded = v && codeReports(report.code).find((r) => r.kind === v.kind && r.exerciseId === v.id);
      return v && graded && (graded.infrastructure || graded.outcome !== 'pass') ? [{ view: v, ungraded: graded.infrastructure === true }] : [];
    });
    const failedScheduling = report.scheduling !== undefined && !report.scheduling.every((f) => f.ok) && saved.scheduling;
    return {
      id: saved.id, mode: saved.mode, ...(saved.pastExam && { pastExam: saved.pastExam }),
      questions: report.theory.flatMap((t) => (t.correct ? [] : byId.get(t.questionId) ?? [])),
      exercises,
      scheduling: failedScheduling ? { algo: saved.scheduling!.algo } : null,
      redone: redone(saved, report, submittedAt),
    };
  };

  app.get('/api/simulations', async (): Promise<SimulationOverview> => {
    const p = pool();
    const all = store.listSimulations();
    const submitted = all.filter((s): s is typeof s & { submittedAt: string } => s.submittedAt !== null)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    const last = submitted[0];
    return {
      modes: MODES.map((mode) => ({ mode, missing: missingContent(p, mode) })),
      open: all.filter((s) => s.submittedAt === null)
        .map(({ spec: { id, mode, pastExam: key, startedAt, deadline } }) =>
          ({ id, mode, ...(key && { pastExam: key }), startedAt, deadline, grading: grading.has(id) })),
      last: last
        ? { id: last.spec.id, mode: last.spec.mode, ...(last.spec.pastExam && { pastExam: last.spec.pastExam }), submittedAt: last.submittedAt }
        : null,
      pastExams: PAST_EXAMS.map((e) => ({
        key: e.key, missing: missingForPastExam(p, e), followUp: e.monitor !== null && bank.byMonitor(e.monitor).length > 0,
      })),
      history: submitted.map(historyEntry),
    };
  });

  const startPastExam = (req: { body: unknown }, reply: FastifyReply) => {
    const body = PastBody.safeParse(req.body);
    if (!body.success) {
      return reply.code(400).send({ error: `richiesta non valida: pastExam tra ${PAST_EXAMS.map((e) => e.key).join(', ')}, senza altre scelte` });
    }
    const exam = pastExam(body.data.pastExam)!;
    const p = pool();
    const missing = missingForPastExam(p, exam);
    if (missing.length > 0) return reply.code(422).send({ error: `${exam.label} non disponibile: ${missing.join('; ')}` });
    const spec = composePastExam(body.data.seed ?? randomSeed(), new Date().toISOString(), exam, p);
    store.saveSimulation(spec);
    return toView(spec, false);
  };

  app.post('/api/simulations', async (req, reply) => {
    if (typeof req.body === 'object' && req.body !== null && 'pastExam' in req.body) return startPastExam(req, reply);
    const body = StartBody.safeParse(req.body);
    if (!body.success) {
      return reply.code(400).send({ error: `richiesta non valida: mode tra ${MODES.join(', ')}; durationMin ${MIN_DURATION_MIN}–${MAX_DURATION_MIN}; withC solo per la prova finale; withScheduling non per la prova in itinere` });
    }
    const { mode, seed = randomSeed(), ...opts } = body.data;
    const p = pool();
    const missing = missingContent(p, mode, opts);
    if (missing.length > 0) return reply.code(422).send({ error: `${EXAM_MODES[mode].label} non disponibile: ${missing.join('; ')}` });
    const spec = composeSimulation(seed, new Date().toISOString(), mode, p, opts);
    store.saveSimulation(spec);
    return toView(spec, false);
  });

  app.get('/api/simulations/:id', async (req, reply): Promise<SimulationView | SubmittedSimulation> => {
    const { id } = req.params as { id: string };
    const sim = store.getSimulation(id);
    if (!sim) return reply.code(404).send(NOT_FOUND);
    if (sim.report) return { report: sim.report, view: toView(sim.spec, true), submission: sim.submission };
    return { ...toView(sim.spec, false), ...(grading.has(id) && { grading: true as const }) };
  });

  app.get('/api/simulations/:id/review', async (req, reply) => {
    const { id } = req.params as { id: string };
    const sim = store.getSimulation(id);
    if (!sim) return reply.code(404).send(NOT_FOUND);
    if (!sim.report) return reply.code(409).send({ error: 'la prova non è ancora consegnata' });
    return reviewOf(sim.spec, sim.report, sim.submittedAt!);
  });

  app.delete('/api/simulations/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    if (!store.getSimulation(id)) return reply.code(404).send(NOT_FOUND);
    if (grading.has(id) || !store.deleteSimulation(id)) return reply.code(409).send({ error: 'simulazione già consegnata' });
    return reply.code(204).send();
  });

  app.post('/api/simulations/:id/submit', { bodyLimit: SUBMIT_BODY_LIMIT }, async (req, reply) => {
    // Subito: la correzione dura anche un minuto e non deve far risultare in ritardo la consegna.
    const submittedAt = new Date().toISOString();
    const { id } = req.params as { id: string };
    const body = SubmitBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: 'consegna non valida' });
    // Consegna ripetuta durante la correzione: si aspetta l'esito della prima invece di correggere due volte.
    while (grading.has(id)) await grading.get(id)!.catch(() => {});
    const sim = store.getSimulation(id);
    if (!sim) return reply.code(404).send(NOT_FOUND);
    const conflict = () => reply.code(409).send({ error: 'simulazione già consegnata' });
    if (sim.report) return conflict();
    const run = gradeAndSave(sim.spec, body.data, submittedAt);
    grading.set(id, run);
    try {
      return (await run) ?? conflict();
    } finally {
      grading.delete(id);
    }
  });
}
