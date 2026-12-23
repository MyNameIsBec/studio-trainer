export type Difficulty = 1 | 2 | 3;

/** Un passaggio dello svolgimento, mostrato dopo la correzione. La prima riga di `table` è l'intestazione. */
export interface Step { text: string; table?: string[][] }

export interface FieldResult { field: string; expected: string; actual: string; ok: boolean }

export interface NumericModule<I, S, A> {
  id: 'scheduling' | 'paging' | 'banker' | 'placement' | 'translation';
  chapter: number;
  generate(seed: number, d: Difficulty): I;
  solve(i: I): S & { steps: Step[] };
  /** Valuta solo i campi presenti (non `undefined`) nella risposta; un campo vuoto ('' o NaN) è errato. */
  grade(i: I, answer: A): FieldResult[];
  /** Regole adottate, da mostrare nella traccia. */
  convention(i: I): string[];
}
