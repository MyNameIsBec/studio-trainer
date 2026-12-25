/**
 * Che cosa fare oggi in una materia, con i minuti che le toccano: ripasso, tappe, pratica. Funzioni pure.
 * Gli esercizi hanno un posto riservato, altrimenti arriverebbero solo a percorso finito.
 */
import { SUBJECTS, type RehearsalItem, type TodayItem, type TodaySubject } from '@so/shared';
import { chapterPriorities } from '../progress/summary.ts';
import { daysBetween } from '../rome.ts';
import { dueQuestions, unseenQuestions } from '../theory/leitner.ts';
import { groupBy, isRetry, MINUTES, ORAL_MINUTES, subjectState, type Exercise, type OralQuestionInfo, type PracticeKind, type Step, type SubjectInput, type SubjectState, type Turns } from './context.ts';
import { rehearsalItem } from './rehearsal.ts';
import { EVE_MINUTES, isEve } from './split.ts';

export type { SubjectInput, Turns } from './context.ts';

/** Negli ultimi giorni non si aprono tappe, se non per sbloccare un esercizio d'esame. */
const FINAL_DAYS = 5;
/** Quanto del tempo va agli esercizi: mentre si studia, se l'esame è vicino e le tappe non ci stanno, a percorso finito, negli ultimi giorni. */
const PRACTICE = { studying: 0.4, pressed: 0.6, finished: 2 / 3, final: 3 / 4 };
/** Finché restano tappe: il ripasso al massimo un terzo del tempo (sotto la metà consentita), le tappe almeno un quarto. */
const REVIEW_PART = 1 / 3;
const LESSON_FLOOR = 1 / 4;
/** Dove ci sono esercizi R, a quelli di calcolo va una parte più piccola: il tempo serve alle tappe. */
const CALC_BESIDE_R = 1 / 4;
/** Quando tocca a un esercizio R ogni giorno, uno di calcolo ne prende il posto ogni tanti giorni. */
const CALC_EVERY = 3;
/** Le giornate che una prova intera toglie alle tappe. */
const EXAM_DAYS = 1;
const QUIZ_SIZE = 10;
const REPEAT_AFTER = 7;
export interface Options {
  now: string;
  /** Minuti di oggi per la materia, compresi quelli già fatti. */
  minutes: number;
  turns: Turns;
  /** I minuti che di solito toccano alla materia, senza prestiti: servono all'avviso sulle tappe. */
  usual?: number;
  /** Vigilia o giorno dell'esame dell'altra materia: qui arriva solo ciò che resta, e una prova scritta nuova aspetta. */
  leftover?: boolean;
}

export interface Composed extends Pick<TodaySubject, 'notices' | 'reread'> {
  items: TodayItem[];
  /** Minuti già fatti oggi. */
  spent: number;
}

const isFinal = (daysLeft: number | null): boolean => daysLeft !== null && daysLeft <= FINAL_DAYS;

// ---- tappe ------------------------------------------------------------------------------------------------------------

interface Lessons {
  steps: { step: Step; reason: string }[];
  /** Le tappe rimaste non ci stanno nei giorni rimasti. Negli ultimi giorni basta che ne restino; senza data mai. */
  tight: boolean;
}

/** Quanti esercizi al giorno, in media: uno o più se la parte ne contiene, altrimenti uno ogni tanti giorni. */
function pace(kind: PracticeKind, minutes: number): number {
  const perDay = minutes / MINUTES[kind];
  return perDay >= 1 ? Math.floor(perDay) : 1 / Math.round(1 / perDay);
}

/** Quante domande d'orale nuove al giorno: una mentre si studia, di più quando le tappe sono finite o l'esame è vicino. */
const spokenPerDay = (minutes: number, phase: 'studying' | 'finished' | 'final'): number =>
  (phase === 'studying' ? Math.max(1, Math.floor(minutes / 60)) : Math.max(1, Math.floor(minutes / (phase === 'final' ? 3 : 4) / ORAL_MINUTES)));

/** I minuti di tappe che il piano dà in media ogni giorno a una materia che ne ha `minutes`. */
function lessonMinutes(minutes: number, hasR: boolean, hasOral: boolean): number {
  const practice = minutes * PRACTICE.studying;
  const calc = MINUTES.calc * pace('calc', practice * (hasR ? CALC_BESIDE_R : 1));
  const usual = Math.max(minutes * LESSON_FLOOR, minutes * (1 - REVIEW_PART) - calc - (hasOral ? spokenPerDay(minutes, 'studying') * ORAL_MINUTES : 0));
  if (!hasR) return usual;
  const perDay = pace('r', practice);
  const room = Math.max(0, minutes - MINUTES.r * Math.max(1, perDay));
  const days = perDay >= 1 ? 1 - 1 / CALC_EVERY : perDay;
  return days * Math.min(room, Math.max(minutes * LESSON_FLOOR, room - minutes * REVIEW_PART)) + (1 - days) * usual;
}

function isTight({ pending, daysLeft, exercises, input }: SubjectState, share: number): boolean {
  if (daysLeft === null || pending.length === 0) return false;
  if (isFinal(daysLeft)) return true;
  return lessonMinutes(share, exercises.some((e) => e.kind === 'r'), input.oral !== undefined) * (daysLeft - FINAL_DAYS - EXAM_DAYS) < pending.reduce((n, s) => n + s.minutes, 0);
}

/**
 * Le tappe che servono agli esercizi d'esame, un tipo di esercizio alla volta: prima quello con meno esercizi pronti, e
 * lì l'esercizio più vicino. `enough`: quanti pronti e mai provati bastano per tipo.
 */
function unlocking({ exercises }: SubjectState, enough: number): Lessons['steps'] {
  const examKind: PracticeKind = exercises.some((e) => e.kind === 'r') ? 'r' : 'calc';
  const all = exercises.filter((e) => e.kind === examKind && !e.held && e.mastery === 'nuovo');
  const taken = new Map<Step, string>();
  const left = (e: Exercise): Step[] => e.missing.filter((s) => !taken.has(s));
  const minutes = (e: Exercise): number => left(e).reduce((n, s) => n + s.minutes, 0);
  for (;;) {
    const next = [...groupBy(all, (e) => e.group).values()]
      .map((group) => ({ ready: group.filter((e) => left(e).length === 0).length, locked: group.filter((e) => left(e).length > 0) }))
      .filter((g) => g.locked.length > 0 && g.ready < enough)
      .sort((a, b) => a.ready - b.ready)[0];
    if (!next) break;
    const target = next.locked.reduce((a, b) => (minutes(b) < minutes(a) ? b : a));
    for (const s of left(target)) taken.set(s, `serve per «${target.title}»`);
  }
  return [...taken].map(([step, reason]) => ({ step, reason }));
}

function lessonsOf(state: SubjectState, share: number): Lessons {
  const tight = isTight(state, share);
  if (isFinal(state.daysLeft)) return { steps: unlocking(state, 1), tight };
  // Se non ci stanno tutte, prima quelle che servono all'esame.
  const first = tight ? unlocking(state, Infinity) : [];
  const chosen = new Set(first.map((x) => x.step));
  return { steps: [...first, ...state.pending.filter((s) => !chosen.has(s)).map((step) => ({ step, reason: 'prossima tappa del percorso' }))], tight };
}

/** Lo stesso conto a ogni distanza dall'esame: il numero non salta da un giorno all'altro. */
function paceNotice({ pending, daysLeft }: SubjectState): string {
  const count = pending.length === 1 ? 'Resta 1 tappa' : `Restano ${pending.length} tappe`;
  const minutes = pending.reduce((n, s) => n + s.minutes, 0);
  const daily = Math.ceil(minutes / Math.max(1, daysLeft! - 1) / 5) * 5;
  const plan = isFinal(daysLeft) ? 'Da qui all’esame il piano apre solo quelle che servono agli esercizi.' : 'Si comincia da quelle che servono agli esercizi d’esame.';
  return `${count} (${minutes} minuti): per ${pending.length === 1 ? 'leggerla' : 'leggerle tutte'} ci vorrebbero circa ${daily} minuti di tappe al giorno. ${plan}`;
}

// ---- pratica ----------------------------------------------------------------------------------------------------------

const isPressed = ({ daysLeft }: SubjectState, { tight }: Lessons): boolean => tight && daysLeft! <= 2 * FINAL_DAYS;

function practicePart(state: SubjectState, lessons: Lessons): number {
  // A pochi giorni dall'esame, aver provato almeno un esercizio R per tipo viene prima del ripasso.
  const r = groupBy(state.exercises.filter((e) => e.kind === 'r'), (e) => e.group);
  if (isFinal(state.daysLeft) && [...r.values()].some((group) => group.every((e) => e.mastery === 'nuovo'))) return 1;
  return isFinal(state.daysLeft) ? PRACTICE.final : lessons.steps.length === 0 ? PRACTICE.finished : isPressed(state, lessons) ? PRACTICE.pressed : PRACTICE.studying;
}

/** A quanti esercizi di quel tipo tocca oggi. */
function turnsToday(state: SubjectState, kind: PracticeKind, minutes: number, turns: Turns): number {
  const perDay = pace(kind, minutes);
  const done = state.doneToday(kind);
  if (perDay >= 1) return Math.max(0, perDay - done);
  const last = turns[kind]?.day;
  return done === 0 && (last === undefined || daysBetween(last, state.today) >= Math.round(1 / perDay)) ? 1 : 0;
}

/** Gli esercizi che si possono fare oggi: rifacimenti e nuovi si alternano, i nuovi girano fra i tipi provati meno. */
function candidates({ exercises, daysLeft }: SubjectState, kind: PracticeKind, turns: Turns): Exercise[] {
  const mine = exercises.filter((e) => e.kind === kind && !e.today);
  const again = mine.filter(isRetry).sort((a, b) => b.since - a.since);
  const tried = new Map<string, number>();
  for (const e of exercises) if (e.kind === kind && e.mastery !== 'nuovo') tried.set(e.group, (tried.get(e.group) ?? 0) + 1);
  const seen = new Set(tried.keys());
  const fresh: Exercise[] = [];
  const pool = mine.filter((e) => e.mastery === 'nuovo' && e.missing.length === 0 && !e.held);
  while (pool.length > 0) {
    const next = pool.reduce((a, b) => ((tried.get(b.group) ?? 0) < (tried.get(a.group) ?? 0) ? b : a));
    pool.splice(pool.indexOf(next), 1);
    tried.set(next.group, (tried.get(next.group) ?? 0) + 1);
    fresh.push(next);
  }
  // Vicino all'esame conta averne provato almeno uno per tipo: quelli vengono prima di ogni rifacimento.
  const unseen = isFinal(daysLeft) ? fresh.filter((e, i) => !seen.has(e.group) && fresh.findIndex((x) => x.group === e.group) === i) : [];
  const rest = fresh.filter((e) => !unseen.includes(e));
  const [a, b] = turns[kind]?.again ? [rest, again] : [again, rest];
  return unseen.concat(Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]]).flat().filter((e) => e !== undefined));
}

const again = (e: Exercise): string =>
  `da rifare: ${e.failed ? 'l’ultima volta non è passato' : e.mastery === 'con-aiuto' ? 'l’avevi risolto con un aiuto' : 'avevi letto la soluzione'}`;

function practiceItem(e: Exercise): TodayItem {
  const reason = isRetry(e) ? again(e) : e.mastery === 'padroneggiato' ? `superato ${e.since} giorni fa: ripetilo`
    : e.kind === 'r' ? `esercizio d’esame${e.exam ? `: ${e.exam}` : ''}` : 'esercizio nuovo sulle tappe già fatte';
  return e.kind === 'r'
    ? { type: 'code', kind: 'r', exerciseId: e.id, title: e.title, minutes: MINUTES.r, reason, ...(e.exam && { exam: e.exam }) }
    : { type: 'numeric', module: `calc:${e.id}`, title: e.title, minutes: MINUTES.calc, reason };
}

// ---- quiz -------------------------------------------------------------------------------------------------------------

/** Domande in scadenza per capitolo, il capitolo che ne ha più bisogno per primo. Sono quelle che serve `?ripasso=1`. */
function dueQuizzes({ input, now }: SubjectState): { chapter: number; ids: string[] }[] {
  const topical = new Set(input.questions.filter((q) => q.topic).map((q) => q.id));
  const due = [...groupBy(input.questions, (q) => q.chapter)]
    .map(([chapter, list]) => ({ chapter, ids: dueQuestions(list.map((q) => q.id), input.boxes, now, (id) => topical.has(id)) }));
  const priority = new Map(chapterPriorities(input.attempts, new Map(due.map((g) => [g.chapter, g.ids.length])), SUBJECTS[input.id]).map((c) => [c.chapter, c.priority]));
  return due.filter((g) => g.ids.length > 0).sort((a, b) => priority.get(b.chapter)! - priority.get(a.chapter)! || a.chapter - b.chapter);
}

function newQuizzes({ input, pending }: SubjectState): { chapter: number; ids: string[] }[] {
  const topical = new Set(input.questions.filter((q) => q.topic).map((q) => q.id));
  const open = new Set(pending.map((s) => s.chapter));
  return [...groupBy(input.questions, (q) => q.chapter)].filter(([chapter]) => !open.has(chapter))
    .map(([chapter, list]) => ({ chapter, ids: unseenQuestions(list.map((q) => q.id), input.boxes, (id) => topical.has(id)).slice(0, QUIZ_SIZE) }))
    .filter((g) => g.ids.length > 0);
}

/** Tanti quiz quanti ne stanno in `minutes`, un minuto a domanda. */
function quizItems(groups: { chapter: number; ids: string[] }[], minutes: number, review: boolean): TodayItem[] {
  let room = minutes;
  return groups.flatMap(({ chapter, ids }): TodayItem[] => {
    const count = Math.min(ids.length, room);
    if (count <= 0) return [];
    room -= count;
    const reason = review ? `ripasso: ${ids.length} ${ids.length === 1 ? 'domanda in scadenza' : 'domande in scadenza'}` : 'domande che non hai ancora visto';
    return [{ type: 'theory', chapter, review, count, ids: ids.slice(0, count), minutes: count, reason }];
  });
}

/** Il ripasso in scadenza, quiz e orale, in al più `minutes`: le domande d'orale ne prendono metà, o ciò che i quiz non usano. */
function reviewItems(state: SubjectState, quizzes: { chapter: number; ids: string[] }[], minutes: number): TodayItem[] {
  const { due } = state.oral;
  const quiz = quizzes.reduce((n, g) => n + g.ids.length, 0);
  const wanted = Math.max(1, Math.floor(minutes / 2 / ORAL_MINUTES), Math.floor((minutes - quiz) / ORAL_MINUTES));
  const spoken = due.slice(0, Math.min(wanted, Math.floor(minutes / ORAL_MINUTES)));
  return [
    ...quizItems(quizzes, minutes - spoken.length * ORAL_MINUTES, true),
    ...spoken.map((q) => oralItem(q, true)),
  ];
}

const oralItem = ({ id, question, chapter }: OralQuestionInfo, review: boolean): TodayItem => ({
  type: 'oral', id, title: question, chapter, review, minutes: ORAL_MINUTES,
  reason: review ? 'ripasso: domanda d’orale da ripetere' : 'domanda d’orale su una tappa già fatta',
});
const sum = (items: TodayItem[]): number => items.reduce((n, i) => n + i.minutes, 0);

// ---- la giornata ------------------------------------------------------------------------------------------------------

/** Le voci con un posto riservato: la prova, o gli esercizi a cui oggi tocca. */
const phaseOf = (state: SubjectState, lessons: Lessons) => (isFinal(state.daysLeft) ? 'final' : lessons.steps.length === 0 ? 'finished' : 'studying');

/** Le domande d'orale nuove di oggi. Una prova d'orale ha già le sue. */
const spokenToday = (state: SubjectState, lessons: Lessons, minutes: number, rehearsal: RehearsalItem | null): OralQuestionInfo[] =>
  state.oral.fresh.slice(0, rehearsal ? 0 : Math.max(0, spokenPerDay(minutes, phaseOf(state, lessons)) - state.oral.doneToday));

function reserve(state: SubjectState, lessons: Lessons, options: Options): { rehearsal: RehearsalItem | null; practice: Exercise[] } {
  const proposed = rehearsalItem(state, options.turns);
  const { exams } = state.input;
  const rehearsal = proposed && options.leftover && ((exams && !exams.open) || proposed.minutes > options.minutes) ? null : proposed;
  if (rehearsal && rehearsal.minutes >= options.minutes) return { rehearsal, practice: [] };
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

/**
 * I minuti sotto i quali la voce più importante di oggi non ci starebbe: un esercizio R dura 40 minuti anche se alla
 * materia ne toccano 30. `big`: quanto dura la prova o l'esercizio, che non tocca ogni giorno e quindi ha la precedenza.
 */
export function neededMinutes(input: SubjectInput, options: Options): { minutes: number; big?: number } {
  const state = subjectState(input, options.now);
  if (isEve(state.daysLeft)) return { minutes: 0 };
  const lessons = lessonsOf(state, options.usual ?? options.minutes);
  const { rehearsal, practice } = reserve(state, lessons, options);
  if (rehearsal) return { minutes: state.spent + rehearsal.minutes, big: rehearsal.minutes };
  if (practice.length > 0) return { minutes: state.spent + MINUTES[practice[0]!.kind], big: MINUTES[practice[0]!.kind] };
  const next = lessons.steps[0]?.step.minutes ?? 0;
  return { minutes: state.spent + next + Math.min(sum(reviewItems(state, dueQuizzes(state), options.minutes)), Math.floor(options.minutes * REVIEW_PART)) };
}

export function composeSubject(input: SubjectInput, options: Options): Composed {
  const state = subjectState(input, options.now);
  const { daysLeft, spent } = state;
  const profile = SUBJECTS[input.id];
  const quizzes = dueQuizzes(state);
  let left = Math.max(0, options.minutes - spent);

  if (isEve(daysLeft)) {
    return {
      items: reviewItems(state, quizzes, Math.min(left, Math.max(0, EVE_MINUTES - spent))), spent, notices: input.lessonProblems,
      reread: profile.chapters.map((c) => ({ label: c.title, link: `${profile.prefix}/studia/${c.n}` })),
    };
  }

  const lessons = lessonsOf(state, options.usual ?? options.minutes);
  const notices = [...input.lessonProblems, ...(lessons.tight ? [paceNotice(state)] : [])];
  const { rehearsal, practice: turn } = reserve(state, lessons, options);
  if (rehearsal && rehearsal.minutes >= left) {
    // La prova riempie la giornata, e sta da sola.
    return { items: [rehearsal], spent, notices: input.lessonProblems, reread: [] };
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
      state.exercises.filter((e) => !e.today && e.mastery === 'padroneggiato' && e.since >= REPEAT_AFTER).sort((a, b) => b.since - a.since).forEach(take);
    }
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
  return { items, spent, notices, reread: [] };
}
