/** Leitner a 5 scatole: funzioni pure. */
export interface LeitnerState {
  box: 1 | 2 | 3 | 4 | 5;
  lastReview: string;
}

export const INTERVAL_DAYS = [0, 1, 3, 7, 14] as const; // scatole 1..5

const DAY_MS = 86_400_000;

/**
 * Si sale di scatola solo per una domanda nuova o dovuta: ripetere subito la stessa domanda non conta
 * come averla imparata. Un errore riporta sempre in scatola 1.
 */
export function nextState(prev: LeitnerState | null, correct: boolean, now: string): LeitnerState {
  if (correct && prev && !isDue(prev, now)) return prev;
  const box = correct ? (Math.min(5, (prev?.box ?? 1) + 1) as LeitnerState['box']) : 1;
  return { box, lastReview: now };
}

const dueAt = (s: LeitnerState): number => Date.parse(s.lastReview) + INTERVAL_DAYS[s.box - 1]! * DAY_MS;

export function isDue(s: LeitnerState, now: string): boolean {
  return dueAt(s) <= Date.parse(now);
}

/** Solo le domande dovute, per il ripasso: scatola 1, poi le più basse, poi le più vecchie. */
export function dueQuestions(ids: string[], states: Map<string, LeitnerState>, now: string): string[] {
  return ids
    .flatMap((id) => {
      const s = states.get(id);
      return s && isDue(s, now) ? [{ id, s }] : [];
    })
    .sort((a, b) => a.s.box - b.s.box || Date.parse(a.s.lastReview) - Date.parse(b.s.lastReview))
    .map((x) => x.id);
}

/** Ordine: errori dovuti (più vecchi prima), mai viste, altre dovute per scatola, non dovute per scadenza. */
export function selectQuiz(ids: string[], states: Map<string, LeitnerState>, now: string, size: number): string[] {
  const rank = (id: string): [number, number, number] => {
    const s = states.get(id);
    if (!s) return [1, 0, 0]; // l'ordinamento stabile conserva l'ordine del file
    const last = Date.parse(s.lastReview);
    if (!isDue(s, now)) return [3, dueAt(s), 0];
    return s.box === 1 ? [0, last, 0] : [2, s.box, last];
  };
  return ids
    .map((id) => ({ id, r: rank(id) }))
    .sort((a, b) => a.r[0] - b.r[0] || a.r[1] - b.r[1] || a.r[2] - b.r[2])
    .slice(0, size)
    .map((x) => x.id);
}
