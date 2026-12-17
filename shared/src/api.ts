export type ExerciseKind = 'script' | 'program' | 'monitor' | 'theory' | 'numeric';
export type CodeKind = 'script' | 'program' | 'monitor';
export type Outcome = 'pass' | 'fail' | 'error';

export interface Attempt {
  kind: ExerciseKind;
  exerciseId: string;
  chapter: number;
  outcome: Outcome;
  durationMs: number;
  at: string;
  simulationId: string | null;
}

export interface CheckResult {
  name: string;
  passed: boolean;
  severity: 'error' | 'warning';
  message: string;
  expected?: string;
  actual?: string;
}

export interface GradeReport {
  exerciseId: string;
  kind: CodeKind;
  outcome: Outcome;
  checks: CheckResult[];
  warnings: string[];
  notices: string[];
  compileOutput?: string;
  stdout?: string;
  /** Vero se `stdout` è stato troncato a 64 KB. */
  stdoutTruncated?: boolean;
  durationMs: number;
}

export interface ExerciseSummary {
  id: string;
  kind: CodeKind;
  title: string;
  chapter: number;
  family: string;
  /** Prova d'origine, es. "Prova finale 11/06/2026" (badge in UI). */
  exam?: string;
  /** Solo esercizi C in modalità "solo thread function". */
  variant?: 'thread-function';
}

export interface SourceRef {
  note: string;
  section: string;
  link: string;
}

export interface CodeExerciseView {
  id: string;
  kind: CodeKind;
  title: string;
  chapter: number;
  family: string;
  exam?: string;
  variant?: 'thread-function';
  trace: string;
  originalTrace: string;
  starter: string;
  language: 'bash' | 'c' | 'java';
  fileName: string;
  source: SourceRef;
}

export interface SolutionView {
  code: string;
  notes: string[];
  errata: string[];
}
