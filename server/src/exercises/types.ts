import type { CodeExerciseView, CodeKind, ExerciseSummary, GradeReport, SolutionView } from '@so/shared';

/** Programmi del computer senza i quali gli esercizi si vedono ma non si correggono. */
export type Tool = 'bash' | 'gcc' | 'jdk' | 'r';

export interface CodeExerciseModule {
  kind: CodeKind;
  /** Quelli che mancano e che servono a una prova d'esame. */
  missingTools?: Tool[];
  list(): ExerciseSummary[];
  view(id: string): CodeExerciseView | null;
  grade(id: string, source: string): Promise<GradeReport>;
  solution(id: string): SolutionView | null;
  /** Testo del suggerimento `n` (da 1), o `null`. */
  hint(id: string, n: number): string | null;
  chapterOf(id: string): number | null;
}
