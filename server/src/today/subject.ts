/**
 * Che cosa fare oggi in una materia, con i minuti che le toccano: ripasso, tappe, pratica. Funzioni pure.
 * Gli esercizi hanno un posto riservato, altrimenti arriverebbero solo a percorso finito.
 */
import { MAX_MINUTES_PER_DAY, SUBJECTS, type TodayItem, type TodaySubject } from '@so/shared';
import { chapterPriorities } from '../progress/summary.ts';
import { daysBetween } from '../rome.ts';
import { dueQuestions, unseenQuestions } from '../theory/leitner.ts';
import { groupBy, isRetry, MINUTES, subjectState, type Exercise, type PracticeKind, type Step, type SubjectInput, type SubjectState, type Turns } from './context.ts';
import { isEve } from './split.ts';

export type { Rehearsal, SubjectInput, Turns } from './context.ts';

/** Negli ultimi giorni non si aprono tappe, se non per sbloccare un esercizio d'esame. */
const FINAL_DAYS = 5;
/** Alla vigilia il ripasso è leggero. */
const EVE_MINUTES = 30;
/** Quanto del tempo va agli esercizi: mentre si studia, se l'esame è vicino e le tappe non ci stanno, a percorso finito, negli ultimi giorni. */
const PRACTICE = { studying: 0.4, pressed: 0.6, finished: 2 / 3, final: 3 / 4 };
/** Finché restano tappe: il ripasso al massimo un terzo del tempo (sotto la metà consentita), le tappe almeno un quarto. */
const REVIEW_PART = 1 / 3;
const LESSON_FLOOR = 1 / 4;
/** Dove ci sono esercizi R, a quelli di calcolo va una parte più piccola: il tempo serve alle tappe. */
const CALC_BESIDE_R = 1 / 4;
const QUIZ_SIZE = 10;
const REPEAT_AFTER = 7;
/** Le prove intere si propongono da due settimane prima; a percorso non finito, solo nell'ultima. */
const REHEARSAL_FROM = 14;
const REHEARSAL_ANYWAY = 7;

export interface Options {
  now: string;
  /** Minuti di oggi per la materia, compresi quelli già fatti. */
  minutes: number;
  turns: Turns;
  /** I minuti di tutte le materie e la parte che di solito tocca a questa: servono all'avviso sulle tappe. */
  usual?: { total: number; share: number };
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
  /**
   * Minuti al giorno, in tutto, con cui le tappe rimaste starebbero nei giorni rimasti, o più del massimo se non basta
   * nemmeno quello; `null` se ci stanno già o manca la data. Negli ultimi giorni conta solo che ne restano.
   */
  wanted: number | null;
}

/** Quanti esercizi al giorno, in media: uno o più se la parte ne contiene, altrimenti uno ogni tanti giorni. */
function pace(kind: PracticeKind, minutes: number): number {
  const perDay = minutes / MINUTES[kind];
  return perDay >= 1 ? Math.floor(perDay) : 1 / Math.round(1 / perDay);
}

/** I minuti di tappe che il piano dà in media ogni giorno a una materia che ne ha `minutes`. */
function lessonMinutes(minutes: number, hasR: boolean): number {
  const practice = minutes * PRACTICE.studying;
  const calc = MINUTES.calc * pace('calc', practice * (hasR ? CALC_BESIDE_R : 1));
  const usual = Math.max(minutes * LESSON_FLOOR, minutes * (1 - REVIEW_PART) - calc);
  if (!hasR) return usual;
  const perDay = pace('r', practice);
  const room = Math.max(0, minutes - MINUTES.r * Math.max(1, perDay));
  const days = Math.min(1, perDay);
  return days * Math.min(room, Math.max(minutes * LESSON_FLOOR, room - minutes * REVIEW_PART)) + (1 - days) * usual;
}

function wantedMinutes({ pending, daysLeft, exercises }: SubjectState, { total, share }: { total: number; share: number }): number | null {
  if (daysLeft === null || pending.length === 0) return null;
  if (isFinal(daysLeft)) return total;
  const left = pending.reduce((n, s) => n + s.minutes, 0);
  const hasR = exercises.some((e) => e.kind === 'r');
  const enough = (t: number): boolean => lessonMinutes((t * share) / total, hasR) * (daysLeft - FINAL_DAYS) >= left;
  if (enough(total)) return null;
  let wanted = Math.floor(total / 5) * 5 + 5;
  while (wanted <= MAX_MINUTES_PER_DAY && !enough(wanted)) wanted += 5;
  return wanted;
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

function lessonsOf(state: SubjectState, usual: { total: number; share: number }): Lessons {
  const wanted = wantedMinutes(state, usual);
  if (isFinal(state.daysLeft)) return { steps: unlocking(state, 1), wanted };
  // Se non ci stanno tutte, prima quelle che servono all'esame.
  const first = wanted === null ? [] : unlocking(state, Infinity);
  const chosen = new Set(first.map((x) => x.step));
  return { steps: [...first, ...state.pending.filter((s) => !chosen.has(s)).map((step) => ({ step, reason: 'prossima tappa del percorso' }))], wanted };
}

function paceNotice({ pending, daysLeft }: SubjectState, wanted: number): string {
  const count = pending.length === 1 ? 'Resta 1 tappa' : `Restano ${pending.length} tappe`;
  const minutes = pending.reduce((n, s) => n + s.minutes, 0);
  if (isFinal(daysLeft)) {
    const extra = Math.ceil(minutes / Math.max(1, daysLeft! - 1) / 5) * 5;
    return `${count} (${minutes} minuti). Da qui all’esame il piano apre solo quelle che servono agli esercizi: per leggerle tutte servirebbero circa ${extra} minuti al giorno in più.`;
  }
  const need = wanted > MAX_MINUTES_PER_DAY ? `non ci starebbero tutte nemmeno con ${MAX_MINUTES_PER_DAY} minuti al giorno` : `per farle tutte servirebbero circa ${wanted} minuti al giorno in tutto`;
  return `${count} (${minutes} minuti): ${need}. Si comincia da quelle che servono agli esercizi d’esame.`;
}

// ---- pratica ----------------------------------------------------------------------------------------------------------

function practicePart(state: SubjectState, lessons: Lessons): number {
  // A pochi giorni dall'esame, aver provato almeno un esercizio R per tipo viene prima del ripasso.
  const r = groupBy(state.exercises.filter((e) => e.kind === 'r'), (e) => e.group);
  if (isFinal(state.daysLeft) && [...r.values()].some((group) => group.every((e) => e.mastery === 'nuovo'))) return 1;
  return isFinal(state.daysLeft) ? PRACTICE.final : lessons.steps.length === 0 ? PRACTICE.finished : lessons.wanted !== null && state.daysLeft! <= 2 * FINAL_DAYS ? PRACTICE.pressed : PRACTICE.studying;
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

// ---- la giornata ------------------------------------------------------------------------------------------------------

function rehearsalItem(state: SubjectState, lessons: Lessons, { minutes, turns }: Options): TodayItem | null {
  const { input: { rehearsal: r }, daysLeft, today } = state;
  if (!r) return null;
  const finished = state.pending.length === 0;
  const open = daysLeft === null ? finished : daysLeft >= 2 && daysLeft <= REHEARSAL_FROM && (finished || lessons.steps.length === 0 || daysLeft <= REHEARSAL_ANYWAY);
  const last = [r.lastDay, turns.rehearsal?.day].filter((d) => d != null).sort().at(-1);
  // Almeno 3 giorni fra l'una e l'altra, e non più di metà del tempo.
  const every = Math.max(3, Math.ceil((2 * r.minutes) / Math.max(1, minutes)));
  if (!open || (last !== undefined && daysBetween(last, today) < every)) return null;
  return {
    type: 'rehearsal', title: r.title, path: r.path, minutes: r.minutes,
    reason: r.lastDay === null ? 'non ne hai ancora fatta una' : `l’ultima è di ${daysBetween(r.lastDay, today)} giorni fa`,
  };
}

/** Le voci con un posto riservato: la prova, o gli esercizi a cui oggi tocca. */
function reserve(state: SubjectState, lessons: Lessons, options: Options): { rehearsal: TodayItem | null; practice: Exercise[] } {
  const rehearsal = rehearsalItem(state, lessons, options);
  if (rehearsal && rehearsal.minutes >= options.minutes) return { rehearsal, practice: [] };
  const pick = (kind: PracticeKind, part = practicePart(state, lessons)) => candidates(state, kind, options.turns).slice(0, turnsToday(state, kind, options.minutes * part, options.turns));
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
  const lessons = lessonsOf(state, options.usual ?? { total: options.minutes, share: options.minutes });
  const { rehearsal, practice } = reserve(state, lessons, options);
  if (rehearsal) return { minutes: state.spent + rehearsal.minutes, big: rehearsal.minutes };
  if (practice.length > 0) return { minutes: state.spent + MINUTES[practice[0]!.kind], big: MINUTES[practice[0]!.kind] };
  const next = lessons.steps[0]?.step.minutes ?? 0;
  const due = dueQuizzes(state).reduce((n, g) => n + g.ids.length, 0);
  return { minutes: state.spent + next + Math.min(due, Math.floor(options.minutes * REVIEW_PART)) };
}

export function composeSubject(input: SubjectInput, options: Options): Composed {
  const state = subjectState(input, options.now);
  const { daysLeft, spent } = state;
  const profile = SUBJECTS[input.id];
  const quizzes = dueQuizzes(state);
  let left = Math.max(0, options.minutes - spent);

  if (isEve(daysLeft)) {
    return {
      items: quizItems(quizzes, Math.min(left, Math.max(0, EVE_MINUTES - spent)), true), spent, notices: input.lessonProblems,
      reread: profile.chapters.map((c) => ({ label: c.title, link: `${profile.prefix}/studia/${c.n}` })),
    };
  }

  const lessons = lessonsOf(state, options.usual ?? { total: options.minutes, share: options.minutes });
  const notices = [...input.lessonProblems, ...(lessons.wanted !== null ? [paceNotice(state, lessons.wanted)] : [])];
  const { rehearsal, practice: turn } = reserve(state, lessons, options);
  if (rehearsal && rehearsal.minutes >= left) {
    // La prova riempie la giornata: accanto resta un po' di ripasso.
    return { items: [rehearsal, ...quizItems(quizzes, Math.floor(options.minutes / 4), true)], spent, notices, reread: [] };
  }
  left -= rehearsal?.minutes ?? 0;

  const practice: Exercise[] = [];
  const take = (e: Exercise): void => {
    if (MINUTES[e.kind] > left || practice.includes(e)) return;
    practice.push(e);
    left -= MINUTES[e.kind];
  };
  turn.forEach(take);

  // Il ripasso, rifacimenti compresi, ha un limite e lascia posto alle tappe, finché ce ne sono.
  const studying = lessons.steps.length > 0;
  const redo = practice.filter(isRetry).reduce((n, e) => n + MINUTES[e.kind], 0);
  const half = Math.floor(options.minutes / 2);
  const due = quizzes.reduce((n, g) => n + g.ids.length, 0);
  const lessonRoom = studying ? Math.max(lessons.steps[0]!.step.minutes, Math.floor(options.minutes * LESSON_FLOOR)) : 0;
  let review = Math.max(0, Math.min(due, left - lessonRoom, studying ? Math.floor(options.minutes * REVIEW_PART) - redo : half));
  left -= review;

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
    const more = Math.min(left, due - review);
    review += more;
    left -= more;
    const onlyExam = isFinal(daysLeft) && practice.some((e) => e.kind === 'r');
    candidates(state, 'r', options.turns).forEach(take);
    // Negli ultimi giorni il tempo che avanza sblocca altri esercizi d'esame, prima di passare all'altra materia.
    if (isFinal(daysLeft)) read(unlocking(state, Infinity));
    if (!onlyExam) candidates(state, 'calc', options.turns).forEach(take);
    if (!isFinal(daysLeft)) {
      fresh = quizItems(newQuizzes(state), Math.min(left, QUIZ_SIZE), false);
      left -= fresh.reduce((n, i) => n + i.minutes, 0);
      state.exercises.filter((e) => !e.today && e.mastery === 'padroneggiato' && e.since >= REPEAT_AFTER).sort((a, b) => b.since - a.since).forEach(take);
    }
  }

  // Scelte per importanza, si leggono nell'ordine delle note.
  chosen.sort((a, b) => a.step.order - b.step.order);
  const items: TodayItem[] = [
    ...(rehearsal ? [rehearsal] : []),
    ...quizItems(quizzes, review, true),
    ...chosen.map(({ step: s, reason }): TodayItem => ({ type: 'lesson', chapter: s.chapter, sezione: s.sezione, title: s.title, minutes: s.minutes, reason })),
    ...practice.sort((a, b) => Number(isRetry(b)) - Number(isRetry(a))).map(practiceItem),
    ...fresh,
  ];
  return { items, spent, notices, reread: [] };
}
