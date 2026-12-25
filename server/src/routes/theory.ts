import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { apiPrefix, obsidianLink, passPercent, SUBJECTS, type SubjectProfile, type TheoryAnswerResult, type TheoryChaptersView, type TheoryQuestionView } from '@so/shared';
import type { ProgressStore } from '../store/db.ts';
import { isCorrect, toQuestionView, type TheoryBank, type TheoryQuestion } from '../theory/bank.ts';
import { dueQuestions, nextState, selectQuiz, unseenQuestions } from '../theory/leitner.ts';

export interface TheoryRoutesDeps {
  bank: TheoryBank;
  store: ProgressStore;
  subject?: SubjectProfile;
}

const quizQuery = (chapters: number) => z
  .object({
    chapter: z.coerce.number().int().min(1).max(chapters).optional(),
    set: z.string().min(1).optional(),
    monitor: z.string().min(1).optional(),
    exercise: z.string().min(1).optional(),
    size: z.coerce.number().int().min(1).max(100).default(10),
    /** Solo le domande dovute (le stesse che il riepilogo conta). */
    ripasso: z.literal('1').optional(),
    /** Solo domande mai viste (il «quiz» del piano di studio). */
    nuove: z.literal('1').optional(),
  })
  .refine((q) => [q.chapter, q.set, q.monitor, q.exercise].filter((v) => v !== undefined).length === 1);
const AnswerBody = z.object({ questionId: z.string(), selected: z.array(z.number().int().min(0)).min(1).max(4) });
const FlagBody = z.object({ questionId: z.string(), reason: z.string().trim().min(1).max(500) });

export function registerTheoryRoutes(app: FastifyInstance, { bank, store, subject = SUBJECTS.so }: TheoryRoutesDeps): void {
  const base = apiPrefix(subject);
  const QuizQuery = quizQuery(subject.chapters.length);
  app.get(`${base}/theory/chapters`, async (): Promise<TheoryChaptersView> => {
    const attempts = store.listAttempts({ kind: 'theory' });
    const pct = (questions: TheoryQuestion[]): number | null => {
      const ids = new Set(questions.map((q) => q.id));
      const mine = attempts.filter((a) => ids.has(a.exerciseId));
      return mine.length === 0 ? null : passPercent(mine.filter((a) => a.outcome === 'pass').length, mine.length);
    };
    return {
      chapters: bank.chapters().map((c) => ({ ...c, correctPct: pct(bank.byChapter(c.chapter)) })),
      extraSets: bank.extraSets().map((s) => ({ ...s, correctPct: pct(bank.byExtra(s.key)) })),
    };
  });

  app.get(`${base}/theory/quiz`, async (req, reply) => {
    // `exercise` c'è solo fuori da Sistemi Operativi, che lo ignora e risponde come sempre.
    const parsed = QuizQuery.safeParse(subject.id === 'so' ? { ...(req.query as object), exercise: undefined } : req.query);
    if (!parsed.success) return reply.code(400).send({ error: subject.id === 'so' ? 'serve uno solo tra chapter, set e monitor (size 1–100)' : 'serve uno solo tra chapter, set, monitor ed exercise (size 1–100)' });
    const { chapter, set, monitor, exercise, size, ripasso, nuove } = parsed.data;
    // Domande di coda: tutte, nell'ordine del file.
    if (monitor !== undefined) return bank.byMonitor(monitor).map((q) => toQuestionView(q, q.chapter));
    if (exercise !== undefined) return bank.byExercise(exercise).map((q) => toQuestionView(q, q.chapter));

    let questions: TheoryQuestion[];
    let from: number;
    if (set !== undefined) {
      const found = bank.extraSets().find((s) => s.key === set);
      if (!found) return reply.code(404).send({ error: 'insieme non trovato' });
      questions = bank.byExtra(set);
      from = found.chapter;
    } else {
      questions = bank.byChapter(chapter!);
      from = chapter!;
    }
    const byId = new Map(questions.map((q) => [q.id, q]));
    const [boxes, now] = [store.allBoxes(), new Date().toISOString()];
    const all = [...byId.keys()];
    const isExam = (id: string) => byId.get(id)!.topic !== undefined;
    const ids = ripasso ? dueQuestions(all, boxes, now, isExam).slice(0, size)
      : nuove ? unseenQuestions(all, boxes, isExam).slice(0, size)
        : selectQuiz(all, boxes, now, size);
    return ids.map((id): TheoryQuestionView => toQuestionView(byId.get(id)!, from));
  });

  app.post(`${base}/theory/answer`, async (req, reply) => {
    const body = AnswerBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: 'body non valido: atteso { questionId, selected: number[] }' });
    const { questionId, selected } = body.data;
    const q = bank.get(questionId);
    if (!q) return reply.code(404).send({ error: 'domanda non trovata' });
    if (selected.some((i) => i >= q.options.length)) return reply.code(400).send({ error: 'opzione inesistente' });

    const correct = isCorrect(q, selected);
    const now = new Date().toISOString();
    const state = store.transaction(() => {
      const next = nextState(store.getBox(questionId), correct, now);
      store.setBox(questionId, next);
      store.addAttempt({
        kind: 'theory', exerciseId: questionId, chapter: q.chapter, outcome: correct ? 'pass' : 'fail',
        durationMs: 0, at: now, simulationId: null,
      });
      return next;
    });
    const result: TheoryAnswerResult = {
      questionId, correct, correctIndices: q.correct, spiegazione: q.spiegazione,
      sezione: q.sezione, link: obsidianLink(q.note), box: state.box,
    };
    return result;
  });

  app.post(`${base}/theory/flag`, async (req, reply) => {
    const body = FlagBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: 'segnalazione non valida: motivo di 1–500 caratteri' });
    if (!bank.get(body.data.questionId)) return reply.code(404).send({ error: 'domanda non trovata' });
    store.addFlag(body.data.questionId, body.data.reason);
    return reply.code(201).send({ ok: true });
  });
}
