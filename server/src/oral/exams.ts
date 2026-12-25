/** Le prove d'orale intere, ricostruite dai tentativi: il server non le salva, ma ogni esito dice di quale prova fa parte. */
import type { Attempt } from '@so/shared';
import { romeDay } from '../rome.ts';
import { QUESTIONS } from './select.ts';

const PREFIX = 'prova:';
/** Ciò che va in `simulationId`: la prova, poi il giro della domanda. */
export const examRunId = (exam: string, run: string): string => `${PREFIX}${exam}:${run}`;

export interface OralExams {
  /** Il giorno (Roma) in cui si è registrato l'ultimo esito dell'ultima prova finita; `null` se non ce ne sono. */
  lastDay: string | null;
  /** Oggi se n'è cominciata una e mancano degli esiti. */
  halfway: boolean;
}

/** `attempts` in ordine di tempo crescente. Una prova è finita quando tutte le domande hanno l'esito. */
export function oralExams(attempts: Attempt[], today: string): OralExams {
  const runs = new Map<string, { ids: Set<string>; day: string }>();
  for (const { simulationId, exerciseId, at } of attempts) {
    if (!simulationId?.startsWith(PREFIX)) continue;
    const exam = simulationId.slice(PREFIX.length).split(':')[0]!;
    const run = runs.get(exam) ?? { ids: new Set(), day: '' };
    run.ids.add(exerciseId);
    run.day = romeDay(at);
    runs.set(exam, run);
  }
  const all = [...runs.values()];
  const done = (r: { ids: Set<string> }) => r.ids.size >= QUESTIONS;
  return {
    lastDay: all.filter(done).map((r) => r.day).sort().at(-1) ?? null,
    halfway: all.some((r) => !done(r) && r.day === today),
  };
}
