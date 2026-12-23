import type { ExamTopicId } from './exam.ts';
import type { StudyLink } from './lesson.ts';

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
  /** L'esito `error` dipende dal computer (sandbox, Java), non dallo studente: non è un tentativo. */
  infrastructure?: boolean;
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
  /** Sezioni delle note che servono per risolverlo, dalla più centrale (vedi `parseStudyRef`). */
  study?: string[];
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
  study?: string[];
  /** Le stesse sezioni con il titolo, per i link alle lezioni. */
  studyLinks?: StudyLink[];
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

/** Domanda di teoria come la vede il client: senza risposte né spiegazione. */
export interface TheoryQuestionView {
  id: string;
  chapter: number;
  type: 'mcq' | 'tf';
  sezione: string;
  stem: string;
  options: string[];
  /** Più di un'opzione corretta: checkbox invece di radio. */
  multiple: boolean;
  extra: boolean;
  topic?: ExamTopicId;
  /** Domanda di coda di un monitor. */
  monitor?: string;
}

export interface TheoryAnswerResult {
  questionId: string;
  correct: boolean;
  correctIndices: number[];
  spiegazione: string;
  sezione: string;
  link: string;
  box: number;
}

/** `correctPct`: percentuale di risposte corrette date, `null` se non ce ne sono. */
export interface TheoryChaptersView {
  chapters: { chapter: number; title: string; count: number; correctPct: number | null }[];
  extraSets: { key: string; chapter: number; title: string; count: number; correctPct: number | null }[];
}

/** Riepilogo della dashboard (`GET /api/progress/summary`). */
export interface ProgressSummary {
  /** I 13 capitoli, su tutti i tentativi; `passRate` è `null` se non ce ne sono. */
  byChapter: { chapter: number; title: string; attempts: number; passed: number; passRate: number | null }[];
  byKind: { kind: ExerciseKind; attempts: number; passed: number }[];
  /** `recovered`: l'ultimo tentativo è superato. */
  mostFailed: { kind: CodeKind | 'numeric'; exerciseId: string; title: string; fails: number; attempts: number; recovered: boolean }[];
  /**
   * `link` è la pagina di studio nell'app, `noteLink` la nota in Obsidian, `due` le domande da ripassare,
   * `recentAttempts` e `recentPassed` i conteggi dietro la percentuale di `reason`.
   */
  today: {
    chapter: number; title: string; priority: number; reason: string; link: string; noteLink: string; due: number;
    recentAttempts: number; recentPassed: number;
  }[];
  /** Domande da ripassare negli insiemi extra, che non contano nei capitoli. */
  extraDue: { key: string; title: string; due: number }[];
}
