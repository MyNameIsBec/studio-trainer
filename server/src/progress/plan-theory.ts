/** La teoria del piano: ripasso delle domande scadute, lezioni e domande nuove, gli argomenti d'esame davanti. */
import { EXAM_TOPICS, lessonPath, type ExerciseSummary, type PlanItem, type StudyPlan } from '@so/shared';
import { dueQuestions, unseenQuestions } from '../theory/leitner.ts';
import type { Context, PlanQuestion, Step } from './plan-context.ts';
import { chapterPriorities } from './summary.ts';

const QUIZ_SIZE = 10;
/** Quanti minuti di lezioni prende la teoria a ogni giro. */
const THEORY_TURN = 10;
/** A parità di lezioni fatte, e poi per il resto del programma: prima chi ha più argomenti d'esame. */
const THEORY_ORDER = [10, 9, 4, 3, 5, 13, 2, 8, 1, 6, 7, 11, 12];
const rank = (chapter: number): number => THEORY_ORDER.indexOf(chapter);

export type TheoryPart = ReturnType<typeof theoryPart>;
type Lesson = Extract<PlanItem, { type: 'lesson' }>;
type Prepares = NonNullable<Lesson['prepares']>;

export function theoryPart(ctx: Context) {
  const { questions, boxes, now, steps, done, isExam } = ctx;
  const groups = new Map<string, { chapter: number; set?: string; ids: string[] }>();
  for (const q of questions) {
    const key = q.set ?? String(q.chapter);
    const group = groups.get(key) ?? groups.set(key, { chapter: q.chapter, ...(q.set && { set: q.set }), ids: [] }).get(key)!;
    group.ids.push(q.id);
  }

  const planned = new Map<Step, Lesson>();
  const pending = (s: Step): boolean => !done(s) && !planned.has(s);
  const addLesson = (s: Step, reason: string, prepares?: Prepares): boolean => {
    if (!ctx.fits(s.minutes) && (ctx.items.length > 0 || ctx.spent > 0)) return false;
    const item: Lesson = { type: 'lesson', chapter: s.chapter, sezione: s.sezione, title: s.title, minutes: s.minutes, reason, ...(prepares && { prepares }) };
    planned.set(s, item);
    ctx.add(item);
    return true;
  };
  /** Le tappe già in elenco come teoria generale che servono anche a questo esercizio: vanno lette prima di lui. */
  const claimLessons = (e: ExerciseSummary, prepares: Prepares): void => {
    for (const step of ctx.lessonsFor(e, (s) => planned.has(s))) planned.get(step)!.prepares ??= prepares;
  };

  // --- ripasso -------------------------------------------------------------------------------------------------------
  const due = [...groups.entries()].map(([key, g]) => ({ ...g, key, due: dueQuestions(g.ids, boxes, now, isExam) }));
  const priority = new Map(chapterPriorities(ctx.attempts, new Map(due.filter((g) => !g.set).map((g) => [g.chapter, g.due.length])))
    .map((c) => [c.chapter, c.priority]));
  const exam = (g: (typeof due)[number]) => Number(g.due.some(isExam));
  due.sort((a, b) => exam(b) - exam(a) || priority.get(b.chapter)! - priority.get(a.chapter)! || b.due.length - a.due.length || a.chapter - b.chapter);
  const reviewed = new Set<string>();
  /** `withinTime` falso: il ripasso resta anche se la giornata è già piena (c'è di mezzo una prova). */
  const review = (limit: number, withinTime: boolean): void => {
    let room = withinTime ? Math.min(limit, ctx.left - ctx.used) : limit;
    for (const { key, chapter, set, due: list } of due) {
      if (reviewed.has(key)) continue;
      // Il link porta al quiz con esattamente queste domande.
      const count = Math.min(list.length, room);
      if (count <= 0) continue;
      reviewed.add(key);
      room -= count;
      ctx.add({
        type: 'theory', chapter, ...(set && { set }), review: true, count, ids: list.slice(0, count), minutes: count,
        reason: `ripasso: ${list.length} ${list.length === 1 ? 'domanda scaduta' : 'domande scadute'}`,
      });
    }
  };

  // --- materiale nuovo -----------------------------------------------------------------------------------------------
  const quizzed = new Set<string>();
  const unseen = (ids: string[]): string[] => unseenQuestions(ids, boxes, isExam);
  /** `topicsOnly`: solo le domande di argomenti d'esame. */
  const addQuiz = (key: string, topicsOnly: boolean): boolean => {
    const g = groups.get(key);
    if (!g || quizzed.has(key)) return false;
    const list = unseen(g.ids).filter((id) => !topicsOnly || isExam(id));
    const count = Math.min(list.length, QUIZ_SIZE, ctx.left - ctx.used);
    if (count <= 0) return false;
    quizzed.add(key);
    ctx.add({
      type: 'theory', chapter: g.chapter, ...(g.set && { set: g.set }), review: false, count, ids: list.slice(0, count), minutes: count,
      reason: g.set ? 'argomenti d’esame fuori dal PDF' : topicsOnly ? 'argomenti d’esame: domande che non hai ancora visto' : 'domande che non hai ancora visto',
    });
    return true;
  };

  /** Gli argomenti d'esame della modalità, ciascuno con le tappe che lo trattano (o le domande, se è fuori dal PDF). */
  const topics = EXAM_TOPICS.filter((t) => ctx.inChapters(t.chapter)).map((t) => {
    const mine: PlanQuestion[] = questions.filter((q) => q.topic === t.id);
    const sections = new Set(mine.map((q) => q.sezione));
    return {
      ...t,
      steps: t.extra ? [] : steps.filter((s) => s.chapter === t.chapter && s.sezioni.some((x) => sections.has(x))),
      ids: mine.map((q) => q.id),
      set: t.extra ? mine[0]?.set : undefined,
    };
  });
  type Topic = (typeof topics)[number];
  const topicSteps = new Set(topics.flatMap((t) => t.steps));
  const seen = (t: Topic): number => t.ids.filter((id) => boxes.has(id)).length;
  /** Lezioni fatte sull'argomento (per gli extra, quiz fatti): si gira fra chi ne ha meno. */
  const lessonsDone = (t: Topic): number => (t.set === undefined
    ? t.steps.filter((s) => !pending(s)).length
    : Math.ceil(seen(t) / QUIZ_SIZE) + Number(quizzed.has(t.set)));
  const open = (t: Topic): boolean => (t.set === undefined ? t.steps.some(pending) : !quizzed.has(t.set) && unseen(t.ids).length > 0);

  const turn = (): boolean => {
    let minutes = 0;
    while (minutes < THEORY_TURN) {
      const next = topics.filter((t) => open(t) && (t.set === undefined || minutes === 0))
        .sort((a, b) => lessonsDone(a) - lessonsDone(b) || rank(a.chapter) - rank(b.chapter))[0];
      if (!next) break;
      if (next.set !== undefined) {
        // Un extra senza posto per le domande non ferma le lezioni.
        if (addQuiz(next.set, true)) return true;
        quizzed.add(next.set);
        continue;
      }
      if (!addLesson(next.steps.find(pending)!, `argomento d’esame: ${next.label}`)) return minutes > 0;
      minutes += ctx.items.at(-1)!.minutes;
    }
    if (minutes > 0) return true;
    // Finite le tappe sugli argomenti: le loro domande mai viste, partendo dall'argomento visto meno.
    const chapters = [...topics].filter((t) => !t.extra).sort((a, b) => seen(a) - seen(b) || rank(a.chapter) - rank(b.chapter));
    if (chapters.some((t) => addQuiz(String(t.chapter), true))) return true;
    if (ctx.finalDays) return false;
    const order = THEORY_ORDER.filter(ctx.inChapters);
    for (const chapter of order) {
      for (const s of steps.filter((x) => x.chapter === chapter && !x.optional && pending(x))) {
        if (minutes >= THEORY_TURN || !addLesson(s, 'teoria ancora da studiare')) return minutes > 0;
        minutes += s.minutes;
      }
    }
    return minutes > 0 || order.some((chapter) => addQuiz(String(chapter), false));
  };

  /** Gli argomenti d'esame da rileggere, con il link. */
  const reread = (): StudyPlan['reread'] => topics.flatMap((t) => {
    if (t.set !== undefined) return [{ label: t.label, link: `/teoria/extra/${encodeURIComponent(t.set)}` }];
    const first = t.steps[0];
    return first ? [{ label: t.label, link: lessonPath(first.chapter, first.sezione, true) }] : [];
  });

  return { review, turn, addLesson, claimLessons, pending, topicSteps, reread };
}
