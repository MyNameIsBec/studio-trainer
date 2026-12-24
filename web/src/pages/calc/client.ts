/** Rotte del calcolo, memoria delle risposte e dei dati già corretti. `prefix` è quello della materia: "/fisica". */
import { variantIndex, type CalcCheck, type CalcCheckRequest, type CalcSummary, type CalcView } from '@so/shared';
import { getJson, postJson } from '../../api.ts';
import { randomSeed } from '../numeric/instance.ts';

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

/** Un seme per «Nuovi dati»: dove i dati vengono da un elenco, mai la stessa voce due volte di fila. */
export function nextSeed({ seed, variants }: Pick<CalcView, 'seed' | 'variants'>): number {
  let next = randomSeed();
  while (variants !== undefined && variants > 1 && variantIndex(next, variants) === variantIndex(seed, variants)) next = randomSeed();
  return next;
}

export interface Draft { law?: number; answers: Record<string, string> }

const key = (prefix: string, id: string, seed: number): string => `calc:${prefix}:${id}:${seed}`;

/** Com'è andata la prima correzione; `ignoto` per i dati salvati quando l'esito non si ricordava ('corretto'). */
export type FirstResult = 'superato' | 'non-superato' | 'ignoto';

/** Conta la prima correzione: gli stessi dati, rifatti dopo aver visto l'esito, non sono un nuovo tentativo. */
export function firstResult(prefix: string, id: string, seed: number): FirstResult | null {
  try {
    const saved = localStorage.getItem(key(prefix, id, seed));
    return saved === null || saved === 'superato' || saved === 'non-superato' ? saved : 'ignoto';
  } catch { return null; }
}

export const wasCorrected = (prefix: string, id: string, seed: number): boolean => firstResult(prefix, id, seed) !== null;

/** Si scrive solo la prima volta: le correzioni dopo non cambiano l'esito. */
export function markCorrected(prefix: string, id: string, seed: number, passed: boolean): void {
  if (wasCorrected(prefix, id, seed)) return;
  try { localStorage.setItem(key(prefix, id, seed), passed ? 'superato' : 'non-superato'); } catch { /* si perde solo il ricordo fra due visite */ }
}

const lastKey = (prefix: string, id: string): string => `calc:${prefix}:${id}:ultimo`;

/** I dati aperti per ultimi e non ancora corretti: rientrando si riprende da quelli. */
export function rememberSeed(prefix: string, id: string, seed: number): void {
  if (wasCorrected(prefix, id, seed)) return;
  try { localStorage.setItem(lastKey(prefix, id), String(seed)); } catch { /* rientrando si ricomincia */ }
}

export function lastSeed(prefix: string, id: string): number | null {
  try {
    const saved = localStorage.getItem(lastKey(prefix, id));
    return saved === null ? null : Number(saved);
  } catch { return null; }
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
