import type { CodeExerciseView, CodeKind, ExerciseSummary, GradeReport, SolutionView } from '@so/shared';

export interface CodeExerciseModule {
  kind: CodeKind;
  list(): ExerciseSummary[];
  view(id: string): CodeExerciseView | null;
  grade(id: string, source: string): Promise<GradeReport>;
  solution(id: string): SolutionView | null;
  chapterOf(id: string): number | null;
}
