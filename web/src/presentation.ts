import type { SubjectId } from '@so/shared';
import { subjectKey } from './subject.ts';

/**
 * Numero di presentazione di una domanda: con l'id decide l'ordine delle opzioni. Sale a ogni nuova comparsa ed è
 * salvato, così l'ordine non riparte uguale dopo un ricaricamento.
 */
const KEY = 'so:presentazioni';
const last = new Map<SubjectId, number>();

export function nextPresentation(subject: SubjectId = 'so'): number {
  const key = subjectKey(subject, KEY);
  const before = last.get(subject) ?? 0;
  let next = before + 1; // senza salvataggio vale per questa pagina
  try {
    next = Math.max(before, Number(localStorage.getItem(key)) || 0) + 1;
    localStorage.setItem(key, String(next));
  } catch {
    // memoria negata
  }
  last.set(subject, next);
  return next;
}
