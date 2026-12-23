import type { CodeExerciseView, CodeKind, ExerciseSummary, GradeReport, SolutionView } from '@so/shared';

export interface CodeExerciseModule {
  kind: CodeKind;
  list(): ExerciseSummary[];
  view(id: string): CodeExerciseView | null;
  grade(id: string, source: string): Promise<GradeReport>;
  solution(id: string): SolutionView | null;
  /** Testo del suggerimento `n` (da 1), o `null`. */
  hint(id: string, n: number): string | null;
  chapterOf(id: string): number | null;
}
