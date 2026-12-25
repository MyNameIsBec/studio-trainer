/**
 * Testo dello studente salvato nel browser. localStorage può essere pieno o negato: allora il testo resta in memoria
 * finché la pagina è aperta, chi lo usa lo dice e la chiusura della pagina chiede conferma.
 */
const unsaved = new Map<string, string>();
window.addEventListener('beforeunload', (e) => { if (unsaved.size > 0) e.preventDefault(); });

/** Vero se questa pagina ha testo che il browser non ha salvato. */
export const isUnsaved = (key: string): boolean => unsaved.has(key);

/** `ok` è falso se la memoria del browser è negata. Vince il testo non ancora salvato. */
export function readText(key: string): { text: string | null; ok: boolean } {
  const mine = unsaved.get(key);
  if (mine !== undefined) return { text: mine, ok: false };
  try {
    return { text: localStorage.getItem(key), ok: true };
  } catch {
    return { text: null, ok: false };
  }
}

/** Quello che c'è davvero nel browser, anche se qui c'è un testo non salvato: può averlo scritto un'altra scheda. */
export function readSaved(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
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

/** `false` se il browser non può salvare: il testo resta comunque in memoria. */
export function writeText(key: string, text: string): boolean {
  const ok = canStore(key, text);
  if (ok) unsaved.delete(key);
  else unsaved.set(key, text);
  return ok;
}

/** Lascia nel browser ciò che c'è: il testo non salvato è stato messo altrove da chi chiama. */
export const forgetUnsaved = (key: string): void => { unsaved.delete(key); };

export function removeKey(key: string): void {
  unsaved.delete(key);
  try {
    localStorage.removeItem(key);
  } catch {
    // memoria negata: non c'è nulla da togliere
  }
}
