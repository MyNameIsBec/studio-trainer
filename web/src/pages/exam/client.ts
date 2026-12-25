/** Rotte e indirizzi delle prove. `prefix` è quello della materia: "/statistica". */
import type { RExamOverview, RExamView, RExamWork, RHistory, RSlot } from '@so/shared';
import { ApiError, getJson, postJson } from '../../api.ts';

const url = (prefix: string, id?: string): string => `/api${prefix}/exams${id === undefined ? '' : `/${encodeURIComponent(id)}`}`;

export type StartExam = { kind: 'mista'; durationMin: number } | { kind: 'appello'; key: string; durationMin: number };

export const examApi = {
  overview: (prefix: string) => getJson<RExamOverview>(url(prefix)),
  start: (prefix: string, body: StartExam) => postJson<RExamView>(url(prefix), body),
  view: (prefix: string, id: string) => getJson<RExamView>(url(prefix, id)),
  submit: (prefix: string, id: string, work: RExamWork) => postJson<RExamView>(`${url(prefix, id)}/submit`, { work }),
  /** `again`: rifà una correzione interrotta per tempo o memoria. */
  grade: (prefix: string, id: string, slot: RSlot, again = false) => postJson<RExamView>(`${url(prefix, id)}/grade`, { slot, ...(again && { again: true }) }),
  abandon: async (prefix: string, id: string): Promise<void> => {
    const r = await fetch(url(prefix, id), { method: 'DELETE' }).catch(() => { throw new Error('il server non risponde'); });
    if (r.ok || r.status === 404) return; // già abbandonata da un'altra scheda
    const body = (await r.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(url(prefix, id), r.status, body?.error ?? null);
  },
};

/** Messaggio per lo studente: quello del server, o che il server non risponde. */
export const reason = (e: unknown): string => (e instanceof ApiError ? e.detail ?? e.message : 'il server non risponde');

export const examIndexPath = (prefix: string): string => `${prefix}/prove`;
export const examPath = (prefix: string, id: string): string => `${examIndexPath(prefix)}/${encodeURIComponent(id)}`;

/** "2 h 35 min", "45 min", "3 h". */
export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [...(h > 0 ? [`${h} h`] : []), ...(m > 0 || h === 0 ? [`${m} min`] : [])].join(' ');
}

const HISTORY: Record<RHistory, string> = { nuovo: 'nuovo', 'visto-in-prova': 'visto in una prova', 'soluzione-vista': 'soluzione letta', 'non-superato': 'non superato', superato: 'superato' };

/** Che cosa si è già fatto di questi esercizi: più ne sono noti, meno la prova dice come andrà l'esame. */
export function knownText(exercises: { slot: RSlot; history: RHistory }[]): string {
  const seen = exercises.filter((e) => e.history !== 'nuovo');
  if (seen.length === 0) return 'Gli esercizi sono tutti nuovi.';
  return `Hai già visto ${seen.length} ${seen.length === 1 ? 'esercizio' : 'esercizi'} su ${exercises.length} (${seen.map((e) => `${e.slot} ${HISTORY[e.history]}`).join(', ')}): la prova misura meno.`;
}
