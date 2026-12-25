/** Gli esercizi di oggi: quanti, quali, e in che ordine. Funzioni pure. */
import type { TodayItem } from '@so/shared';
import { daysBetween } from '../rome.ts';
import { groupBy, isRetry, MINUTES, type Exercise, type PracticeKind, type SubjectState, type Turns } from './context.ts';
import { FINAL_DAYS, isFinal, pace, PRACTICE, type Lessons } from './lessons.ts';

/** Un esercizio superato si ripete dopo una settimana; negli ultimi giorni anche prima. */
const REPEAT_AFTER = 7;
const REPEAT_AFTER_FINAL = 2;

export const isPressed = ({ daysLeft }: SubjectState, { tight }: Lessons): boolean => tight && daysLeft! <= 2 * FINAL_DAYS;

export function practicePart(state: SubjectState, lessons: Lessons): number {
  // A pochi giorni dall'esame, aver provato almeno un esercizio R per tipo viene prima del ripasso.
  const r = groupBy(state.exercises.filter((e) => e.kind === 'r'), (e) => e.group);
  if (isFinal(state.daysLeft) && [...r.values()].some((group) => group.every((e) => e.mastery === 'nuovo'))) return 1;
  return isFinal(state.daysLeft) ? PRACTICE.final : lessons.steps.length === 0 ? PRACTICE.finished : isPressed(state, lessons) ? PRACTICE.pressed : PRACTICE.studying;
}

/** A quanti esercizi di quel tipo tocca oggi. */
export function turnsToday(state: SubjectState, kind: PracticeKind, minutes: number, turns: Turns): number {
  const perDay = pace(kind, minutes);
  const done = state.doneToday(kind);
  if (perDay >= 1) return Math.max(0, perDay - done);
  const last = turns[kind]?.day;
  return done === 0 && (last === undefined || daysBetween(last, state.today) >= Math.round(1 / perDay)) ? 1 : 0;
}

/** Gli esercizi che si possono fare oggi: rifacimenti e nuovi si alternano, i nuovi girano fra i tipi provati meno. */
export function candidates({ exercises, daysLeft }: SubjectState, kind: PracticeKind, turns: Turns): Exercise[] {
  const mine = exercises.filter((e) => e.kind === kind && !e.today && e.missing.length === 0 && !e.blocked);
  const again = mine.filter(isRetry).sort((a, b) => b.since - a.since);
  const tried = new Map<string, number>();
  for (const e of exercises) if (e.kind === kind && e.mastery !== 'nuovo') tried.set(e.group, (tried.get(e.group) ?? 0) + 1);
  const seen = new Set(tried.keys());
  const fresh: Exercise[] = [];
  const pool = mine.filter((e) => e.mastery === 'nuovo' && !e.held);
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

export function practiceItem(e: Exercise): TodayItem {
  const reason = isRetry(e) ? again(e) : e.mastery === 'padroneggiato' ? `superato ${e.since} giorni fa: ripetilo`
    : e.kind === 'r' ? `esercizio d’esame${e.exam ? `: ${e.exam}` : ''}` : 'esercizio nuovo sulle tappe già fatte';
  return e.kind === 'r'
    ? { type: 'code', kind: 'r', exerciseId: e.id, title: e.title, minutes: MINUTES.r, reason, ...(e.exam && { exam: e.exam }) }
    : { type: 'numeric', module: `calc:${e.id}`, title: e.title, minutes: MINUTES.calc, reason };
}

/** Gli esercizi superati da ripetere quando non c'è altro, dal più vecchio; vicino all'esame prima quelli in R. */
export function repeats({ exercises, daysLeft }: SubjectState): Exercise[] {
  const after = isFinal(daysLeft) ? REPEAT_AFTER_FINAL : REPEAT_AFTER;
  const byKind = (e: Exercise): number => (isFinal(daysLeft) && e.kind === 'r' ? 0 : 1);
  return exercises.filter((e) => !e.today && !e.held && !e.blocked && e.missing.length === 0 && e.mastery === 'padroneggiato' && e.since >= after)
    .sort((a, b) => byKind(a) - byKind(b) || b.since - a.since);
}
