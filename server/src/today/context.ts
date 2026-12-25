/** Lo stato di una materia visto dal piano di oggi: tappe, esercizi, tempo già usato. Funzioni pure. */
import {
  parseExerciseDate, parseStudyRef, resumeStep,
  type Attempt, type CalcSummary, type ChapterPath, type ExerciseSummary, type HelpEvent, type Mastery, type PathStep, type PlannedSubject,
} from '@so/shared';
import { CODE_MINUTES, keyOf, masteryOf, NUMERIC_MINUTES, REVIEW_AFTER, type PlanQuestion } from '../progress/plan-context.ts';
import { daysBetween, romeDay } from '../rome.ts';
import type { LeitnerState } from '../theory/leitner.ts';

/** Una prova lunga che un'altra parte dell'app sa offrire: l'esame intero di Statistica, l'orale di Fisica. */
export interface Rehearsal {
  title: string;
  /** Indirizzo della pagina, con il prefisso della materia. */
  path: string;
  minutes: number;
  /** Il giorno (Roma) dell'ultima consegnata; `null` se non ce ne sono. */
  lastDay: string | null;
}

export interface SubjectInput {
  id: PlannedSubject;
  examDate: string | null;
  /** In ordine di tempo crescente. */
  attempts: Attempt[];
  help: HelpEvent[];
  r: ExerciseSummary[];
  calc: CalcSummary[];
  questions: PlanQuestion[];
  boxes: Map<string, LeitnerState>;
  lessons: ChapterPath[];
  lessonProblems: string[];
  rehearsal?: Rehearsal;
}

/** Quando un tipo di voce è stato proposto l'ultima volta prima di oggi; `again`: era un rifacimento. */
export interface Turn { day: string; again: boolean }
export type PracticeKind = 'r' | 'calc';
export type Turns = Partial<Record<PracticeKind | 'rehearsal', Turn>>;

/** `order`: il posto nel percorso. */
export interface Step extends PathStep { chapter: number; order: number }

export interface Exercise {
  kind: PracticeKind;
  /** Come nell'elenco e nei tentativi: "r/<id>", "numeric/calc:<id>". */
  key: string;
  id: string;
  title: string;
  /** Il tipo di esercizio: si gira fra quelli provati meno. */
  group: string;
  exam?: string;
  mastery: Mastery;
  /** L'ultimo tentativo non è passato. */
  failed: boolean;
  /** Giorni dall'ultimo tentativo. */
  since: number;
  /** Tentato, o soluzione letta, oggi. */
  today: boolean;
  /** Tappe che chiede e non sono fatte. */
  missing: Step[];
  /** Tenuto da parte per una prova intera. */
  held: boolean;
}

export const MINUTES: Record<PracticeKind, number> = { r: CODE_MINUTES.r, calc: NUMERIC_MINUTES };
/** Quanti appelli, fra i più recenti, restano da parte come prove vere. */
const HELD_EXAMS = 2;

/** `Map.groupBy`, che i tipi del progetto non conoscono ancora. */
export function groupBy<T, K>(list: Iterable<T>, key: (x: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const x of list) {
    const k = key(x);
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(x);
  }
  return groups;
}

const isDone = (s: PathStep): boolean => s.status === 'fatta';

export type SubjectState = ReturnType<typeof subjectState>;

export function subjectState(input: SubjectInput, now: string) {
  const today = romeDay(now);
  const steps: Step[] = input.lessons.flatMap((p) => p.steps.map((s) => ({ ...s, chapter: p.chapter }))).map((s, order) => ({ ...s, order }));
  const required = steps.filter((s) => !s.optional && !isDone(s));
  // Si comincia dalla tappa che la home chiama «Continua»; quelle rimaste indietro vengono dopo.
  const resume = resumeStep(input.lessons);
  const from = resume ? required.findIndex((s) => s.chapter === resume.chapter && s.sezione === resume.step.sezione) : 0;
  const pending = [...required.slice(from), ...required.slice(0, from)];

  const attempts = input.attempts.filter((a) => a.outcome !== 'error');
  const history = groupBy(attempts, (a) => keyOf(a.kind, a.exerciseId));
  // Una sezione che non si trova più non blocca l'esercizio.
  const missingFor = (study: string[] = []): Step[] => [...new Set(study.flatMap((ref) => {
    const r = parseStudyRef(ref);
    const found = r && steps.find((s) => s.chapter === r.chapter && s.sezioni.includes(r.sezione));
    return found && !isDone(found) ? [found] : [];
  }))].sort((a, b) => a.order - b.order);
  const recentExams = [...new Set(input.r.flatMap((e) => parseExerciseDate(e.id) ?? []))].sort().slice(-HELD_EXAMS);

  const exercise = (kind: PracticeKind, key: string, e: ExerciseSummary | CalcSummary, group: string): Exercise => {
    const mine = history.get(key) ?? [];
    const help = kind === 'r' ? input.help.filter((h) => h.kind === 'r' && h.exerciseId === e.id) : [];
    const last = mine.at(-1);
    return {
      kind, key, id: e.id, title: e.title, group, missing: missingFor(e.study),
      ...('exam' in e && e.exam !== undefined && { exam: e.exam }),
      mastery: masteryOf(mine, help),
      failed: last !== undefined && last.outcome !== 'pass',
      since: last ? daysBetween(romeDay(last.at), today) : 0,
      today: [...mine, ...help.filter((h) => h.what === 'solution')].some((x) => romeDay(x.at) === today),
      held: kind === 'r' && recentExams.includes(parseExerciseDate(e.id) ?? ''),
    };
  };
  const exercises = [
    ...input.r.map((e) => exercise('r', keyOf('r', e.id), e, e.family)),
    ...input.calc.map((e) => exercise('calc', keyOf('numeric', `calc:${e.id}`), e, String(e.chapter))),
  ];
  // Finiti gli altri, anche gli esercizi degli ultimi appelli diventano pratica.
  if (!exercises.some((e) => e.kind === 'r' && !e.held && e.mastery === 'nuovo')) for (const e of exercises) e.held = false;

  // Ciò che oggi è già fatto non è più tempo libero: gli esercizi una volta sola, le domande di una tappa con la tappa.
  const todays = attempts.filter((a) => a.simulationId === null && romeDay(a.at) === today);
  const known = new Set(input.questions.map((q) => q.id));
  const lessonsToday = steps.filter((s) => isDone(s) && s.at !== undefined && romeDay(s.at) === today);
  const asked = lessonsToday.reduce((n, s) => n + Math.min(5, s.questions), 0);
  const triedToday = new Set(todays.map((a) => keyOf(a.kind, a.exerciseId)));
  const doneToday = (kind: PracticeKind): number => exercises.filter((e) => e.kind === kind && triedToday.has(e.key)).length;
  const spent = Math.max(0, todays.filter((a) => a.kind === 'theory' && known.has(a.exerciseId)).length - asked)
    + lessonsToday.reduce((n, s) => n + s.minutes, 0)
    + doneToday('r') * MINUTES.r + doneToday('calc') * MINUTES.calc
    + (input.rehearsal?.lastDay === today ? input.rehearsal.minutes : 0);

  return {
    input, now, today, pending, exercises, spent, doneToday,
    daysLeft: input.examDate === null ? null : daysBetween(today, input.examDate),
  };
}

/** Da rifare: non passato, risolto leggendo la soluzione, o risolto con un aiuto qualche giorno fa. */
export const isRetry = (e: Exercise): boolean => !e.today
  && ((e.mastery === 'da-rifare' && e.since >= 1) || (e.mastery === 'con-aiuto' && e.since >= REVIEW_AFTER['con-aiuto']));
