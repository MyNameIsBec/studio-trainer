/**
 * Lavoro della prova salvato nel browser. localStorage e non sessionStorage: deve sopravvivere anche alla chiusura
 * della scheda.
 */
import type { SimulationSubmission } from '@so/shared';

/** Dello scheduling si conservano i campi come sono scritti («6,» o «6.0» non sono ancora numeri); si convertono alla consegna. */
export type Draft = Omit<SimulationSubmission, 'scheduling'> & { schedulingFields?: Record<string, string> };

export const EMPTY: Draft = { code: { programs: {} }, theory: {} };

export const draftKey = (id: string): string => `sim:${id}`;

export function parseDraft(json: string | null): Draft | null {
  try {
    const d = JSON.parse(json ?? 'null') as Draft | null;
    return d?.code?.programs && d.theory ? d : null;
  } catch {
    return null;
  }
}

/** Lavoro che il browser non ha salvato (memoria piena o negata): vive finché la pagina resta aperta. */
const unsaved = new Map<string, Draft>();
window.addEventListener('beforeunload', (e) => { if (unsaved.size > 0) e.preventDefault(); });

/** Vero se questa pagina ha lavoro che il browser non ha salvato. */
export const hasUnsaved = (id: string): boolean => unsaved.has(id);

export function readDraft(id: string): Draft | null {
  const mine = unsaved.get(id);
  if (mine) return mine;
  try {
    return parseDraft(localStorage.getItem(draftKey(id)));
  } catch {
    return null; // memoria del browser negata
  }
}

/** Scrive e rilegge: ciò che non si può rileggere non è salvato. */
export function canStore(key: string, text: string): boolean {
  try {
    localStorage.setItem(key, text);
    return localStorage.getItem(key) === text;
  } catch {
    return false;
  }
}

/** `false` se il browser non può salvare: il lavoro resta comunque in memoria. */
export function writeDraft(id: string, d: Draft): boolean {
  const ok = canStore(draftKey(id), JSON.stringify(d));
  if (ok) unsaved.delete(id);
  else unsaved.set(id, d);
  return ok;
}

export function removeDraft(id: string): void {
  unsaved.delete(id);
  try {
    localStorage.removeItem(draftKey(id));
  } catch {
    // memoria negata: non c'è nulla da togliere
  }
}
