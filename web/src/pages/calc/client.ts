/** Rotte del calcolo, memoria delle risposte e dei dati già corretti. `prefix` è quello della materia: "/fisica". */
import type { CalcCheck, CalcCheckRequest, CalcSummary, CalcView } from '@so/shared';
import { getJson, postJson } from '../../api.ts';

const url = (prefix: string, id: string): string => `/api${prefix}/calc/${encodeURIComponent(id)}`;

export const calcApi = {
  list: (prefix: string) => getJson<CalcSummary[]>(`/api${prefix}/calc`),
  view: (prefix: string, id: string, seed: number) => getJson<CalcView>(`${url(prefix, id)}?seed=${seed}`),
  check: (prefix: string, id: string, body: CalcCheckRequest) => postJson<CalcCheck>(`${url(prefix, id)}/check`, body),
};

/** Indirizzi delle pagine: `<materia>/calcolo` e `<materia>/calcolo/<id>`. */
export const calcIndexPath = (prefix: string): string => `${prefix}/calcolo`;
export const calcPath = (prefix: string, id: string, seed?: number, step?: string): string => {
  const query = [seed !== undefined && `seed=${seed}`, step !== undefined && `tappa=${encodeURIComponent(step)}`].filter(Boolean).join('&');
  return `${calcIndexPath(prefix)}/${encodeURIComponent(id)}${query && `?${query}`}`;
};

export interface Draft { law?: number; answers: Record<string, string> }

const key = (prefix: string, id: string, seed: number): string => `calc:${prefix}:${id}:${seed}`;

/** Conta la prima correzione: gli stessi dati, rifatti dopo aver visto l'esito, non sono un nuovo tentativo. */
export function wasCorrected(prefix: string, id: string, seed: number): boolean {
  try { return localStorage.getItem(key(prefix, id, seed)) !== null; } catch { return false; }
}

export function markCorrected(prefix: string, id: string, seed: number): void {
  try { localStorage.setItem(key(prefix, id, seed), 'corretto'); } catch { /* si perde solo il ricordo fra due visite */ }
}

/** Le risposte scritte durano quanto la scheda: un ricaricamento non le cancella. */
export function readDraft(prefix: string, id: string, seed: number): Draft {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key(prefix, id, seed)) ?? 'null') as Draft | null;
    return saved ?? { answers: {} };
  } catch {
    return { answers: {} };
  }
}

export function writeDraft(prefix: string, id: string, seed: number, draft: Draft): void {
  try { sessionStorage.setItem(key(prefix, id, seed), JSON.stringify(draft)); } catch { /* si perdono solo al ricaricamento */ }
}
