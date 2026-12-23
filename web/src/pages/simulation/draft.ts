/**
 * Lavoro della prova salvato nel browser. localStorage e non sessionStorage: deve sopravvivere anche alla chiusura
 * della scheda.
 */
import type { SimulationSubmission } from '@so/shared';
import { canStore, isUnsaved, readText, removeKey, writeText } from '../../storedDraft.ts';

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

export { canStore };

/** Vero se questa pagina ha lavoro che il browser non ha salvato. */
export const hasUnsaved = (id: string): boolean => isUnsaved(draftKey(id));

export function readDraft(id: string): Draft | null {
  return parseDraft(readText(draftKey(id)).text);
}

/** `false` se il browser non può salvare: il lavoro resta comunque in memoria. */
export const writeDraft = (id: string, d: Draft): boolean => writeText(draftKey(id), JSON.stringify(d));

export const removeDraft = (id: string): void => removeKey(draftKey(id));
