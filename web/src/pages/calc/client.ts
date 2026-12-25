/** Rotte del calcolo, memoria delle risposte e dei dati già corretti. `prefix` è quello della materia: "/fisica". */
import { variantIndex, type CalcCheck, type CalcCheckRequest, type CalcListItem, type CalcView } from '@so/shared';
import { getJson, postJson } from '../../api.ts';
import { randomSeed } from '../numeric/instance.ts';

const url = (prefix: string, id: string): string => `/api${prefix}/calc/${encodeURIComponent(id)}`;

export const calcApi = {
  list: (prefix: string) => getJson<CalcListItem[]>(`/api${prefix}/calc`),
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

type Shown = Pick<CalcView, 'id' | 'seed' | 'variants'>;
const seenKey = (prefix: string, id: string): string => `calc:${prefix}:${id}:viste`;

/** Le voci dell'elenco già viste in questo giro. La prima volta si ricavano dai tentativi già registrati. */
function seenVariants(prefix: string, id: string, variants: number): Set<number> {
  try {
    const saved = localStorage.getItem(seenKey(prefix, id));
    if (saved !== null) return new Set(JSON.parse(saved) as number[]);
    const start = key(prefix, id, 0).slice(0, -1);
    const seeds = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? '')
      .filter((k) => k.startsWith(start) && /^\d+$/.test(k.slice(start.length))).map((k) => Number(k.slice(start.length)));
    return new Set(seeds.map((s) => variantIndex(s, variants)));
  } catch { return new Set(); }
}

function saveSeen(prefix: string, id: string, seen: Set<number>): void {
  try { localStorage.setItem(seenKey(prefix, id), JSON.stringify([...seen])); } catch { /* le voci possono ripetersi prima */ }
}

export const wasSeen = (prefix: string, { id, seed, variants }: Shown): boolean =>
  variants !== undefined && seenVariants(prefix, id, variants).has(variantIndex(seed, variants));

export function markSeen(prefix: string, { id, seed, variants }: Shown): void {
  if (variants !== undefined) saveSeen(prefix, id, seenVariants(prefix, id, variants).add(variantIndex(seed, variants)));
}

/**
 * Un seme per «Nuovi dati». Se i dati vengono da un elenco si pesca fra le voci non ancora viste: è come scorrere un
 * mazzo mescolato, che ricomincia quando è finito. Una voce già corretta torna con un altro seme, così il tentativo conta.
 */
export function nextSeed(prefix: string, { id, seed, variants }: Shown): number {
  if (variants === undefined || variants < 2) return randomSeed();
  const current = variantIndex(seed, variants);
  let seen = seenVariants(prefix, id, variants).add(current);
  const left = (): number[] => Array.from({ length: variants }, (_, i) => i)
    // la voce 0 ha un seme solo: corretta una volta, non può più contare
    .filter((i) => !seen.has(i) && !(i === 0 && wasCorrected(prefix, id, 0)));
  if (left().length === 0) saveSeen(prefix, id, seen = new Set([current]));
  const pool = left();
  const chosen = pool[Math.floor(Math.random() * pool.length)] ?? current;
  if (chosen === 0) return 0;
  let next = chosen;
  while (wasCorrected(prefix, id, next)) next += variants - 1;
  return next;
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
