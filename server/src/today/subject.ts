/**
 * Che cosa fare oggi in una materia, con i minuti che le toccano: ripasso, tappe, pratica. Funzioni pure.
 * Gli esercizi hanno un posto riservato, altrimenti arriverebbero solo a percorso finito.
 */
import { SUBJECTS, type RehearsalItem, type TodayItem, type TodaySubject } from '@so/shared';
import { daysBetween } from '../rome.ts';
import { isRetry, MINUTES, ORAL_MINUTES, subjectState, type Exercise, type OralQuestionInfo, type PracticeKind, type SubjectInput, type SubjectState, type Turns } from './context.ts';
import { CALC_BESIDE_R, CALC_EVERY, isFinal, LESSON_FLOOR, lessonsOf, pace, REVIEW_PART, unlocking, type Lessons } from './lessons.ts';
import { candidates, isPressed, practiceItem, practicePart, repeats, turnsToday } from './practice.ts';
import { rehearsalItem } from './rehearsal.ts';
import { dueQuizzes, lightReview, newQuizzes, oralItem, QUIZ_SIZE, quizItems, reviewItems, spokenPerDay, sum } from './review.ts';
import { isEve } from './split.ts';

export type { SubjectInput, Turns } from './context.ts';

export interface Options {
  now: string;
  /** Minuti di oggi per la materia, compresi quelli già fatti. */
  minutes: number;
  turns: Turns;
  /** I minuti che di solito toccano alla materia, senza prestiti: dicono se le tappe ci stanno. */
  usual?: number;
  /** Giorni all'esame dell'altra materia, se è ancora da fare. */
  other?: number | null;
  /** La materia non ha la precedenza di oggi: una prova che non ci sta aspetta. */
  leftover?: boolean;
  /** Oggi niente prova scritta nuova. */
  skipExam?: boolean;
}

export interface Composed extends Pick<TodaySubject, 'reread'> {
  items: TodayItem[];
  /** Le voci che sono rifacimenti, come in `Exercise.key`: domani tocca a un esercizio nuovo. */
  retries: string[];
}

const phaseOf = (state: SubjectState, lessons: Lessons) => (isFinal(state.daysLeft) ? 'final' : lessons.steps.length === 0 ? 'finished' : 'studying');

/** Le domande d'orale nuove di oggi. Una prova d'orale ha già le sue. */
const spokenToday = (state: SubjectState, lessons: Lessons, minutes: number, rehearsal: RehearsalItem | null): OralQuestionInfo[] =>
  state.oral.fresh.slice(0, rehearsal ? 0 : Math.max(0, spokenPerDay(minutes, phaseOf(state, lessons)) - state.oral.doneToday));

/** Le voci con un posto riservato: la prova, o gli esercizi a cui oggi tocca. */
function reserve(state: SubjectState, lessons: Lessons, options: Options): { rehearsal: RehearsalItem | null; practice: Exercise[] } {
  const proposed = rehearsalItem(state, options.turns, options.other ?? null, options.skipExam);
  const { exams } = state.input;
  const waits = proposed !== null && options.leftover === true && !exams?.open && (exams !== undefined || state.spent + proposed.minutes > options.minutes);
  const rehearsal = waits ? null : proposed;
  if (rehearsal && (isWhole(state) || rehearsal.minutes >= options.minutes)) return { rehearsal, practice: [] };
  // Finite le tappe, anche l'orale sta nella parte di pratica: altrimenti non resterebbe posto per il ripasso.
  const talk = lessons.steps.length > 0 ? 0 : rehearsal?.minutes ?? spokenToday(state, lessons, options.minutes, rehearsal).length * ORAL_MINUTES;
  const pick = (kind: PracticeKind, part = practicePart(state, lessons)) =>
    candidates(state, kind, options.turns).slice(0, turnsToday(state, kind, Math.max(0, options.minutes * part - talk), options.turns));
  const daily = pace('r', options.minutes * practicePart(state, lessons)) >= 1;
  const { r: lastR, calc: lastCalc } = options.turns;
  if (daily && lastR && !isPressed(state, lessons) && !isFinal(state.daysLeft) && state.doneToday('r') + state.doneToday('calc') === 0
    && (!lastCalc || daysBetween(lastCalc.day, state.today) >= CALC_EVERY)) {
    const calc = candidates(state, 'calc', options.turns).slice(0, 1);
    if (calc.length > 0) return { rehearsal, practice: calc };
  }
  const r = pick('r');
  if (r.length > 0 || state.doneToday('r') > 0) return { rehearsal, practice: r };
  // Negli ultimi giorni solo esercizi d'esame: quelli di calcolo, dove c'è R, sono un ripiego o un ripasso.
  const onlyRetries = isFinal(state.daysLeft) && candidates(state, 'r', options.turns).length > 0;
  const beside = lessons.steps.length > 0 && state.exercises.some((e) => e.kind === 'r') ? CALC_BESIDE_R : 1;
  return { rehearsal, practice: pick('calc', practicePart(state, lessons) * beside).filter((e) => !onlyRetries || isRetry(e)) };
}

/** Una prova scritta prende la giornata; una scaduta si consegna in poco tempo. */
const isWhole = ({ input: { exams } }: SubjectState): boolean => exams !== undefined && (exams.open === null || exams.open.left > 0);

export interface Need {
  minutes: number;
  /** Quanto dura la prova o l'esercizio, che non tocca ogni giorno e quindi ha la precedenza. */
  big?: number;
  /** Una prova scritta: oggi c'è solo quella. */
  whole?: boolean;
}

/** I minuti sotto i quali la voce più importante di oggi non ci starebbe: un esercizio R dura 40 minuti anche se alla materia ne toccano 30. */
export function neededMinutes(input: SubjectInput, options: Options): Need {
  const state = subjectState(input, options.now);
  if (isEve(state.daysLeft)) return { minutes: 0 };
  const lessons = lessonsOf(state, options.usual ?? options.minutes);
  const { rehearsal, practice } = reserve(state, lessons, options);
  if (rehearsal) return { minutes: state.spent + rehearsal.minutes, big: rehearsal.minutes, whole: isWhole(state) };
  if (practice.length > 0) return { minutes: state.spent + MINUTES[practice[0]!.kind], big: MINUTES[practice[0]!.kind] };
  const next = lessons.steps[0]?.step.minutes ?? 0;
  return { minutes: state.spent + next + Math.min(sum(reviewItems(state, dueQuizzes(state), options.minutes)), Math.floor(options.minutes * REVIEW_PART)) };
}

/** Accanto alla prova dell'altra materia: al massimo ciò che è in scadenza. */
export function composeReview(input: SubjectInput, now: string, minutes: number): Composed {
  const state = subjectState(input, now);
  return { items: reviewItems(state, dueQuizzes(state), Math.max(0, minutes - state.spent)), reread: [], retries: [] };
}

export function composeSubject(input: SubjectInput, options: Options): Composed {
  const state = subjectState(input, options.now);
  const { daysLeft, spent } = state;
  const profile = SUBJECTS[input.id];
  const quizzes = dueQuizzes(state);
  let left = Math.max(0, options.minutes - spent);

  if (isEve(daysLeft)) {
    return { items: lightReview(state, left), reread: profile.chapters.map((c) => ({ label: c.title, link: `${profile.prefix}/studia/${c.n}` })), retries: [] };
  }

  const lessons = lessonsOf(state, options.usual ?? options.minutes);
  const { rehearsal, practice: turn } = reserve(state, lessons, options);
  if (rehearsal && (isWhole(state) || rehearsal.minutes >= left)) {
    // La prova riempie la giornata, e sta da sola.
    return { items: [rehearsal], reread: [], retries: [] };
  }
  left -= rehearsal?.minutes ?? 0;

  const practice: Exercise[] = [];
  const take = (e: Exercise): void => {
    if (MINUTES[e.kind] > left || practice.includes(e)) return;
    practice.push(e);
    left -= MINUTES[e.kind];
  };
  turn.forEach(take);
  const spoken = spokenToday(state, lessons, options.minutes, rehearsal).slice(0, Math.floor(left / ORAL_MINUTES));
  left -= spoken.length * ORAL_MINUTES;

  // Il ripasso, rifacimenti compresi, ha un limite e lascia posto alle tappe, finché ce ne sono.
  const studying = lessons.steps.length > 0;
  const redo = practice.filter(isRetry).reduce((n, e) => n + MINUTES[e.kind], 0);
  const half = Math.floor(options.minutes / 2);
  const lessonRoom = studying ? Math.max(lessons.steps[0]!.step.minutes, Math.floor(options.minutes * LESSON_FLOOR)) : 0;
  let review = reviewItems(state, quizzes, Math.max(0, Math.min(left - lessonRoom, studying ? Math.floor(options.minutes * REVIEW_PART) - redo : half)));
  left -= sum(review);

  const chosen: Lessons['steps'] = [];
  const read = (steps: Lessons['steps']): void => {
    for (const l of steps) {
      if (chosen.some((c) => c.step === l.step)) continue;
      if (l.step.minutes > left) break;
      chosen.push(l);
      left -= l.step.minutes;
    }
  };
  read(lessons.steps);

  // Niente più tappe da aggiungere: il resto va a ciò che è in scadenza e ad altra pratica.
  let fresh: TodayItem[] = [];
  if (chosen.length === lessons.steps.length) {
    left += sum(review);
    review = reviewItems(state, quizzes, left);
    left -= sum(review);
    const onlyExam = isFinal(daysLeft) && practice.some((e) => e.kind === 'r');
    candidates(state, 'r', options.turns).forEach(take);
    // Negli ultimi giorni il tempo che avanza sblocca altri esercizi d'esame, prima di passare all'altra materia.
    if (isFinal(daysLeft)) read(unlocking(state, Infinity));
    if (!onlyExam) candidates(state, 'calc', options.turns).forEach(take);
    if (!isFinal(daysLeft)) {
      const more = state.oral.fresh.slice(spoken.length, spoken.length + Math.floor(left / 2 / ORAL_MINUTES));
      spoken.push(...more);
      left -= more.length * ORAL_MINUTES;
      fresh = quizItems(newQuizzes(state), Math.min(left, QUIZ_SIZE), false);
      left -= fresh.reduce((n, i) => n + i.minutes, 0);
    }
    repeats(state).forEach(take);
  }

  // Scelte per importanza, si leggono nell'ordine delle note.
  chosen.sort((a, b) => a.step.order - b.step.order);
  const items: TodayItem[] = [
    ...(rehearsal ? [rehearsal] : []),
    ...review,
    ...chosen.map(({ step: s, reason }): TodayItem => ({ type: 'lesson', chapter: s.chapter, sezione: s.sezione, title: s.title, minutes: s.minutes, reason })),
    ...practice.sort((a, b) => Number(isRetry(b)) - Number(isRetry(a))).map(practiceItem),
    ...spoken.map((q) => oralItem(q, false)),
    ...fresh,
  ];
  return { items, reread: [], retries: practice.filter(isRetry).map((e) => e.key) };
}
