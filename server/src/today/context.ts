/** Lo stato di una materia visto dal piano di oggi: tappe, esercizi, tempo già usato. Funzioni pure. */
import {
  parseRExerciseId, parseStudyRef, R_EXAM_MIN, resumeStep,
  type Attempt, type CalcSummary, type ChapterPath, type ExerciseSummary, type HelpEvent, type Mastery, type PathStep, type PlannedSubject,
} from '@so/shared';
import { CODE_MINUTES, keyOf, masteryOf, NUMERIC_MINUTES, REVIEW_AFTER, type PlanQuestion } from '../progress/plan-context.ts';
import { oralRecordId, type OralItem } from '../oral/bank.ts';
import { dueOral } from '../oral/select.ts';
import type { OralExams } from '../oral/exams.ts';
import { daysBetween, romeDay } from '../rome.ts';
import type { LeitnerState } from '../theory/leitner.ts';
import type { WrittenExams } from './rehearsal.ts';

/** Una domanda d'orale, per ciò che serve al piano. */
export type OralQuestionInfo = Pick<OralItem, 'id' | 'question' | 'chapter' | 'study' | 'outside'>;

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
  /** Prove scritte intere (Statistica). */
  exams?: WrittenExams;
  /** Domande e prove d'orale (Fisica). */
  oral?: { questions: OralQuestionInfo[]; exams: OralExams };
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
  /** Una sua sezione sta in una nota che non si legge: non si sa che cosa manca. */
  blocked: boolean;
  /** Tenuto da parte per una prova intera. */
  held: boolean;
}

export const MINUTES: Record<PracticeKind, number> = { r: CODE_MINUTES.r, calc: NUMERIC_MINUTES };
/** Rispondere e confrontarsi con i punti chiave. */
export const ORAL_MINUTES = 5;

/** Consegnare o abbandonare una prova scaduta. */
export const CLOSE_MIN = 15;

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
  // Note illeggibili: le loro tappe non si vedono, ma ci sono.
  const broken = new Set(input.lessons.flatMap((p) => (p.problem === undefined ? [] : [p.chapter])));
  const unreadable = broken.size > 0 || input.lessonProblems.length > 0;
  const isBlocked = (study: string[] = []): boolean => unreadable && study.some((ref) => {
    const r = parseStudyRef(ref);
    return r !== null && (input.lessons.length === 0 || broken.has(r.chapter)) && !steps.some((s) => s.chapter === r.chapter && s.sezioni.includes(r.sezione));
  });
  // Una sezione che non si trova più non blocca l'esercizio.
  const missingFor = (study: string[] = []): Step[] => [...new Set(study.flatMap((ref) => {
    const r = parseStudyRef(ref);
    const found = r && steps.find((s) => s.chapter === r.chapter && s.sezioni.includes(r.sezione));
    return found && !isDone(found) ? [found] : [];
  }))].sort((a, b) => a.order - b.order);
  const held = new Set(input.exams?.held.map((a) => a.key));

  const exercise = (kind: PracticeKind, key: string, e: ExerciseSummary | CalcSummary, group: string): Exercise => {
    const mine = history.get(key) ?? [];
    const help = kind === 'r' ? input.help.filter((h) => h.kind === 'r' && h.exerciseId === e.id) : [];
    const last = mine.at(-1);
    return {
      kind, key, id: e.id, title: e.title, group, missing: missingFor(e.study), blocked: isBlocked(e.study),
      ...('exam' in e && e.exam !== undefined && { exam: e.exam }),
      mastery: masteryOf(mine, help),
      failed: last !== undefined && last.outcome !== 'pass',
      since: last ? daysBetween(romeDay(last.at), today) : 0,
      today: [...mine, ...help.filter((h) => h.what === 'solution')].some((x) => romeDay(x.at) === today),
      held: kind === 'r' && (held.has(parseRExerciseId(e.id)?.appello ?? '') || input.exams?.open?.exercises.includes(e.id) === true),
    };
  };
  const exercises = [
    ...input.r.map((e) => exercise('r', keyOf('r', e.id), e, e.family)),
    ...input.calc.map((e) => exercise('calc', keyOf('numeric', `calc:${e.id}`), e, String(e.chapter))),
  ];

  // Ciò che oggi è già fatto non è più tempo libero: gli esercizi una volta sola, le domande di una tappa con la tappa.
  const todays = attempts.filter((a) => a.simulationId === null && romeDay(a.at) === today);
  const known = new Set(input.questions.map((q) => q.id));
  const lessonsToday = steps.filter((s) => isDone(s) && s.at !== undefined && romeDay(s.at) === today);
  const asked = lessonsToday.reduce((n, s) => n + Math.min(5, s.questions), 0);
  const triedToday = new Set(todays.map((a) => keyOf(a.kind, a.exerciseId)));
  const doneToday = (kind: PracticeKind): number => exercises.filter((e) => e.kind === kind && triedToday.has(e.key)).length;
  // Le risposte d'orale hanno il loro giro in `simulationId`: contano anche quelle di una prova.
  const oralToday = attempts.filter((a) => a.exerciseId.startsWith(oralRecordId('')) && romeDay(a.at) === today).length;
  const answered = new Set(attempts.map((a) => a.exerciseId));
  const spoken = (input.oral?.questions ?? []).filter((q) => !isBlocked(q.study)).map((q) => ({ ...q, record: oralRecordId(q.id), steps: missingFor(q.study) }));
  const stepDay = (study: string[]): string => {
    const r = parseStudyRef(study[0]!);
    return steps.find((s) => s.chapter === r?.chapter && s.sezioni.includes(r.sezione))?.at ?? '';
  };
  const oral = {
    doneToday: oralToday,
    due: dueOral(input.oral?.questions ?? [], input.boxes, now),
    /** Già viste, non oggi: prima quelle meno sicure e più vecchie. */
    seen: (input.oral?.questions ?? []).flatMap((q) => {
      const box = input.boxes.get(oralRecordId(q.id));
      return box && romeDay(box.lastReview) !== today ? [{ q, box }] : [];
    }).sort((a, b) => a.box.box - b.box.box || a.box.lastReview.localeCompare(b.box.lastReview)).map(({ q }) => q),
    /** Capitoli con domande a cui si può già rispondere. */
    chapters: new Set(spoken.filter((q) => q.steps.length === 0).map((q) => q.chapter)).size,
    /** Mai provate, con le tappe fatte: prima quelle della tappa più recente, per ultime quelle che le lezioni non spiegano. */
    fresh: spoken.filter((q) => q.steps.length === 0 && !answered.has(q.record))
      .map((q) => ({ q, at: stepDay(q.study) }))
      .sort((a, b) => Number(a.q.outside === 'manca') - Number(b.q.outside === 'manca') || (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).map(({ q }) => q),
  };
  const spent = Math.max(0, todays.filter((a) => a.kind === 'theory' && known.has(a.exerciseId)).length - asked)
    + lessonsToday.reduce((n, s) => n + s.minutes, 0)
    + doneToday('r') * MINUTES.r + doneToday('calc') * MINUTES.calc
    + oralToday * ORAL_MINUTES + (input.exams?.lastDay !== today ? 0 : input.exams.lastStart === today ? R_EXAM_MIN : CLOSE_MIN);

  return {
    input, now, today, pending, unreadable, exercises, spent, doneToday, oral,
    daysLeft: input.examDate === null ? null : daysBetween(today, input.examDate),
  };
}

/** Da rifare: non passato, risolto leggendo la soluzione, o risolto con un aiuto qualche giorno fa. */
export const isRetry = (e: Exercise): boolean => !e.today
  && ((e.mastery === 'da-rifare' && e.since >= 1) || (e.mastery === 'con-aiuto' && e.since >= REVIEW_AFTER['con-aiuto']));
