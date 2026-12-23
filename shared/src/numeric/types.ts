export type Difficulty = 1 | 2 | 3;

/** Un passaggio dello svolgimento, mostrato dopo la correzione. La prima riga di `table` è l'intestazione. */
export interface Step { text: string; table?: string[][] }

export interface FieldResult { field: string; expected: string; actual: string; ok: boolean }

export interface NumericModule<I, S, A> {
  id: 'scheduling' | 'paging' | 'banker' | 'placement' | 'translation';
  chapter: number;
  generate(seed: number, d: Difficulty): I;
  solve(i: I): S & { steps: Step[] };
  /**
   * Restituisce sempre tutti i campi di una risposta completa: uno mancante, vuoto ('' o NaN) o
   * malformato è errato. Non lancia mai per una risposta malformata.
   */
  grade(i: I, answer: A): FieldResult[];
  /** Regole adottate, da mostrare nella traccia. */
  convention(i: I): string[];
}

/** Parte di una risposta che dovrebbe essere un oggetto: se non lo è, tutti i suoi campi mancano. */
export const asRecord = (x: unknown): Record<string, unknown> =>
  typeof x === 'object' && x !== null ? x as Record<string, unknown> : {};

/** Testo di una risposta senza spazi ai lati; i trattini lunghi («–», «−») valgono «-». */
export const normalizeText = (s: string): string => s.trim().replace(/^[–−]$/, '-');
