/** Leitner a 5 scatole: funzioni pure. Le scadenze sono giorni di calendario a Roma. */
import { daysBetween, romeDay } from '../rome.ts';

export interface LeitnerState {
  box: 1 | 2 | 3 | 4 | 5;
  lastReview: string;
}

export const INTERVAL_DAYS = [0, 1, 3, 7, 14] as const; // scatole 1..5

/**
 * Si sale di scatola solo per una domanda nuova o dovuta: ripetere subito la stessa domanda non conta
 * come averla imparata. Un errore riporta sempre in scatola 1.
 */
export function nextState(prev: LeitnerState | null, correct: boolean, now: string): LeitnerState {
  if (correct && prev && !isDue(prev, now)) return prev;
  const box = correct ? (Math.min(5, (prev?.box ?? 1) + 1) as LeitnerState['box']) : 1;
  return { box, lastReview: now };
}

/** Quanti giorni mancano alla scadenza (≤ 0: scaduta). La scatola 1 scade subito. */
export const daysToDue = (s: LeitnerState, now: string): number => INTERVAL_DAYS[s.box - 1]! - daysBetween(romeDay(s.lastReview), romeDay(now));

export function isDue(s: LeitnerState, now: string): boolean {
  return daysToDue(s, now) <= 0;
}

type IsExamTopic = (id: string) => boolean;
const noTopic: IsExamTopic = () => false;

/**
 * Le domande da ripassare oggi: la stessa funzione per il piano, la dashboard e il quiz `ripasso=1`. Quelle già
 * risposte oggi tornano domani. Prima gli argomenti d'esame, poi le scatole più basse, poi le più vecchie.
 */
export function dueQuestions(ids: string[], states: Map<string, LeitnerState>, now: string, isExam = noTopic): string[] {
  const today = romeDay(now);
  return ids
    .flatMap((id) => {
      const s = states.get(id);
      return s && isDue(s, now) && romeDay(s.lastReview) < today ? [{ id, s }] : [];
    })
    .sort((a, b) => Number(isExam(b.id)) - Number(isExam(a.id)) || a.s.box - b.s.box || Date.parse(a.s.lastReview) - Date.parse(b.s.lastReview))
    .map((x) => x.id);
}

/** Le domande mai viste, prima quelle di argomenti d'esame: la stessa per il piano e il quiz `nuove=1`. */
export function unseenQuestions(ids: string[], states: Map<string, LeitnerState>, isExam = noTopic): string[] {
  return ids.filter((id) => !states.has(id)).sort((a, b) => Number(isExam(b)) - Number(isExam(a)));
}

/** Ordine: errori dovuti (più vecchi prima), mai viste, altre dovute per scatola, non dovute per scadenza. */
export function selectQuiz(ids: string[], states: Map<string, LeitnerState>, now: string, size: number): string[] {
  const rank = (id: string): [number, number, number] => {
    const s = states.get(id);
    if (!s) return [1, 0, 0]; // l'ordinamento stabile conserva l'ordine del file
    const last = Date.parse(s.lastReview);
    if (!isDue(s, now)) return [3, daysToDue(s, now), 0];
    return s.box === 1 ? [0, last, 0] : [2, s.box, last];
  };
  return ids
    .map((id) => ({ id, r: rank(id) }))
    .sort((a, b) => a.r[0] - b.r[0] || a.r[1] - b.r[1] || a.r[2] - b.r[2])
    .slice(0, size)
    .map((x) => x.id);
}
