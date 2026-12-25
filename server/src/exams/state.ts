/** A che punto sono le prove di Statistica: lo stesso conto per la pagina «Prove», l'avvio e «Oggi». */
import type { ExerciseSummary, RExamSpec } from '@so/shared';
import type { ProgressStore } from '../store/db.ts';
import { appelli, heldAppelli, historyOf, mixedPool, type Appello, type SeenMap } from './compose.ts';

export interface ExamState {
  pool: Appello[];
  seen: SeenMap;
  /** Gli appelli ancora da parte come prove finali. */
  held: Appello[];
  /** Quelli da cui pesca la prova mista. */
  usable: Appello[];
  /** Il seme della prossima prova mista: cambia solo quando se ne avvia un'altra, così l'anteprima è la prova che parte. */
  seed: number;
  /** Le prove in corso o consegnate, e quelle abbandonate, in ordine di avvio. */
  kept: RExamSpec[];
  abandoned: RExamSpec[];
}

/** Gli esercizi degli appelli da parte: tappe ed elenco li segnano finché l'appello non si avvia. */
export const heldExercises = (store: ProgressStore, list: Pick<ExerciseSummary, 'id' | 'exam'>[]): Set<string> =>
  new Set(examState(store, list).held.flatMap((a) => a.exercises.map((e) => e.id)));

const hash = (text: string): number => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 0) >>> 0;

export function examState(store: ProgressStore, list: Pick<ExerciseSummary, 'id' | 'exam'>[]): ExamState {
  const pool = appelli(list);
  const started = store.startedRExams();
  const present = new Set(store.listRExams().map((e) => e.spec.id));
  const kept = started.filter((e) => present.has(e.id));
  const attempts = store.listAttempts({ kind: 'r' }).filter((a) => a.outcome !== 'error');
  const help = store.listHelp();
  // Una prova finale abbandonata resta da parte: averla aperta non basta a consumarla.
  const known = historyOf(attempts, help, kept);
  return {
    pool, kept, abandoned: started.filter((e) => !present.has(e.id)),
    seen: historyOf(attempts, help, started),
    held: heldAppelli(pool, kept, known),
    usable: mixedPool(pool, kept, known),
    seed: hash(started.at(-1)?.id ?? ''),
  };
}
