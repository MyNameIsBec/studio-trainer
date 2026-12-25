/** Le tappe di oggi: quali, in che ordine, e se ci stanno prima dell'esame. Funzioni pure. */
import { groupBy, isRetry, MINUTES, ORAL_MINUTES, type Exercise, type PracticeKind, type Step, type SubjectState } from './context.ts';
import { spokenPerDay } from './review.ts';

/** Negli ultimi giorni non si aprono tappe, se non per sbloccare un esercizio d'esame. */
export const FINAL_DAYS = 5;
/** Quanto del tempo va agli esercizi: mentre si studia, se l'esame è vicino e le tappe non ci stanno, a percorso finito, negli ultimi giorni. */
export const PRACTICE = { studying: 0.4, pressed: 0.6, finished: 2 / 3, final: 3 / 4 };
/** Finché restano tappe: il ripasso al massimo un terzo del tempo (sotto la metà consentita), le tappe almeno un quarto. */
export const REVIEW_PART = 1 / 3;
export const LESSON_FLOOR = 1 / 4;
/** Dove ci sono esercizi R, a quelli di calcolo va una parte più piccola: il tempo serve alle tappe. */
export const CALC_BESIDE_R = 1 / 4;
/** Quando tocca a un esercizio R ogni giorno, uno di calcolo ne prende il posto ogni tanti giorni. */
export const CALC_EVERY = 3;
/** Le giornate che una prova intera toglie alle tappe. */
const EXAM_DAYS = 1;

export const isFinal = (daysLeft: number | null): boolean => daysLeft !== null && daysLeft <= FINAL_DAYS;
const examKind = (exercises: Exercise[]): PracticeKind => (exercises.some((e) => e.kind === 'r') ? 'r' : 'calc');

export interface Lessons {
  steps: { step: Step; reason: string }[];
  /** Le tappe rimaste non ci stanno nei giorni rimasti. Negli ultimi giorni basta che ne restino; senza data mai. */
  tight: boolean;
}

/** Quanti esercizi al giorno, in media: uno o più se la parte ne contiene, altrimenti uno ogni tanti giorni. */
export function pace(kind: PracticeKind, minutes: number): number {
  const perDay = minutes / MINUTES[kind];
  return perDay >= 1 ? Math.floor(perDay) : 1 / Math.round(1 / perDay);
}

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

export function isTight({ pending, daysLeft, exercises, input }: SubjectState, share: number): boolean {
  if (daysLeft === null || pending.length === 0) return false;
  if (isFinal(daysLeft)) return true;
  return lessonMinutes(share, exercises.some((e) => e.kind === 'r'), input.oral !== undefined) * (daysLeft - FINAL_DAYS - EXAM_DAYS) < pending.reduce((n, s) => n + s.minutes, 0);
}

/**
 * Le tappe che servono agli esercizi d'esame, un tipo di esercizio alla volta: prima quello con meno esercizi pronti, e
 * lì l'esercizio più vicino. `enough`: quanti pronti e mai provati bastano per tipo.
 */
export function unlocking({ exercises }: SubjectState, enough: number): Lessons['steps'] {
  const kind = examKind(exercises);
  const all = exercises.filter((e) => e.kind === kind && !e.held && !e.blocked && e.mastery === 'nuovo');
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

/** Le tappe non fatte degli esercizi da rifare: si leggono prima di riprovarci. Negli ultimi giorni solo per quelli d'esame. */
const forRetries = ({ exercises, daysLeft }: SubjectState): Lessons['steps'] =>
  exercises.filter((e) => isRetry(e) && !e.held && !e.blocked && (!isFinal(daysLeft) || e.kind === examKind(exercises)))
    .flatMap((e) => e.missing.map((step) => ({ step, reason: `serve per rifare «${e.title}»` })));

export function lessonsOf(state: SubjectState, share: number): Lessons {
  const tight = isTight(state, share);
  if (isFinal(state.daysLeft)) {
    // Un esercizio pronto per tipo, poi ciò che manca ai rifacimenti.
    const steps = new Map([...forRetries(state), ...unlocking(state, 1)].map((x) => [x.step, x]));
    const types = unlocking(state, 1).map((x) => x.step);
    return { steps: [...types, ...[...steps.keys()].filter((s) => !types.includes(s))].map((s) => steps.get(s)!), tight };
  }
  // Prima quelle che mancano a un rifacimento; se non ci stanno tutte, poi quelle che servono all'esame.
  const first = new Map(forRetries(state).map((x) => [x.step, x]));
  if (tight) for (const x of unlocking(state, Infinity)) if (!first.has(x.step)) first.set(x.step, x);
  return { steps: [...first.values(), ...state.pending.filter((s) => !first.has(s)).map((step) => ({ step, reason: 'prossima tappa del percorso' }))], tight };
}

/** Con che ordine il piano apre le tappe quando non ci stanno tutte. */
function orderOf(state: SubjectState): string {
  if (unlocking(state, Infinity).length === 0) return 'Il piano le apre in ordine.';
  return `Il piano comincia da quelle che servono agli esercizi ${examKind(state.exercises) === 'r' ? 'd’esame' : 'di calcolo'}.`;
}

/** L'avviso sulle tappe che non ci stanno. `enough`: i minuti al giorno, in tutto, con cui ci starebbero; `null` se non c'è un numero realistico. */
export function lessonNotice(state: SubjectState, enough: number | null): string {
  const { pending, daysLeft } = state;
  const one = pending.length === 1;
  const count = `${one ? 'Resta 1 tappa' : `Restano ${pending.length} tappe`} (${pending.reduce((n, s) => n + s.minutes, 0)} minuti)`;
  if (enough !== null) return `${count}: con questi minuti non ci stanno prima dell’esame. Per ${one ? 'leggerla' : 'leggerle tutte'} porta i minuti al giorno, in tutto, a ${enough}. ${orderOf(state)}`;
  if (isFinal(daysLeft)) return `${count} e l’esame è troppo vicino per ${one ? 'leggerla' : 'leggerle tutte'}: il piano apre solo quelle che servono agli esercizi.`;
  return `${count}: con questi giorni e questi minuti difficilmente ${one ? 'la leggerai' : 'le leggerai tutte'}. ${orderOf(state)}`;
}
