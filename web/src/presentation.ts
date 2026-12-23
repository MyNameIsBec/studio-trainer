/**
 * Numero di presentazione di una domanda: con l'id decide l'ordine delle opzioni. Sale a ogni nuova comparsa ed è
 * salvato, così l'ordine non riparte uguale dopo un ricaricamento.
 */
const KEY = 'so:presentazioni';
let last = 0;

export function nextPresentation(): number {
  try {
    last = Math.max(last, Number(localStorage.getItem(KEY)) || 0) + 1;
    localStorage.setItem(KEY, String(last));
  } catch {
    last += 1; // senza salvataggio vale per questa pagina
  }
  return last;
}
