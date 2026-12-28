import type { ExamMode, ExamTopicId } from './exam.ts';
import type { StudyLink } from './lesson.ts';
import type { SchedAlgo, SchedAnswer } from './numeric/scheduling.ts';
import type { FieldResult } from './numeric/types.ts';

export type ExerciseKind = 'script' | 'program' | 'monitor' | 'r' | 'theory' | 'numeric';
export type CodeKind = 'script' | 'program' | 'monitor' | 'r';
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
  /** Esercizi R: nome dell'oggetto che il codice non ha ancora creato. */
  missing?: string;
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
  /** Grafici disegnati dal codice R, come indirizzi `data:`. */
  plots?: string[];
  durationMs: number;
  /** L'esito `error` dipende dal computer (sandbox, Java), non dallo studente: non è un tentativo. */
  infrastructure?: boolean;
  /** Solo R: fermato dal tempo o ucciso (memoria?). È un esito, ma può dipendere dal computer carico: in prova si può ricorreggere. */
  interrupted?: true;
}

/** «Esegui» di un esercizio R: ciò che si vedrebbe in console. Non è un tentativo. */
export interface RRunView {
  stdout: string;
  /** `line`: la riga da cui parte l'istruzione che si è fermata. */
  error?: { message: string; line?: number };
  /**
   * Il primo errore nelle righe prima della selezione. `more`: quanti altri, se ce ne sono. `stopped`: lì il codice si è
   * fermato del tutto e la selezione non è stata eseguita; altrimenti si è proseguito, come in console.
   */
  beforeError?: { message: string; line?: number; more?: number; stopped?: true };
  /** Riga da cui parte l'istruzione che la selezione taglia: la parte prima della selezione non è stata eseguita. */
  skippedFrom?: number;
  /** Quell'istruzione non si chiude nemmeno con il testo che segue la selezione. */
  unclosed?: true;
  /** Con la riga del cursore: le righe eseguite, e la prima dell'istruzione successiva. */
  ran?: { from: number; to: number };
  next?: number;
  /** Grafici, come indirizzi `data:`. */
  plots: string[];
  durationMs: number;
  /** L'errore dipende dal computer (sandbox, R mancante), non dal codice. */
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
  /** Solo nell'elenco degli esercizi in R: almeno un tentativo superato. */
  passed?: boolean;
  /** Solo nell'elenco degli esercizi in R: l'ultima volta che è capitato in una prova. */
  inExam?: { id: string; passed: boolean };
  /** Solo esercizi in R: il suo appello è tenuto da parte come prova finale. */
  held?: true;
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
  language: 'bash' | 'c' | 'java' | 'r';
  fileName: string;
  source: SourceRef;
  /** Quanti suggerimenti ci sono; i testi si chiedono uno alla volta. */
  hintCount: number;
  /** Solo esercizi in R: almeno un tentativo superato. */
  passed?: boolean;
  /** Solo esercizi in R: fa parte della prova in corso, e un aiuto letto ora finisce nel resoconto. */
  inOpenExam?: true;
  /** Solo esercizi in R: pacchetti che servono e su questo computer non ci sono. */
  missingPackages?: string[];
}

export interface Hint { n: number; text: string }

export interface SolutionView {
  code: string;
  notes: string[];
  errata: string[];
  /** Commento modello ai risultati (markdown), da confrontare con il proprio. */
  commento?: string;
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
  /** Domanda di interpretazione sui risultati di un esercizio. */
  exercise?: string;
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

/** Una nota inclusa nell'app (`GET /api/note?file=`), oppure `vault: true`: c'è il vault, la apre Obsidian. */
export type BundledNote = { vault: true } | { vault: false; title: string; prefix: string; text: string };

/** Riepilogo della dashboard (`GET /api/progress/summary`). */
export interface ProgressSummary {
  /** I 13 capitoli, su tutti i tentativi; `passRate` è `null` se non ce ne sono. */
  byChapter: { chapter: number; title: string; attempts: number; passed: number; passRate: number | null; due: number }[];
  byKind: { kind: ExerciseKind; attempts: number; passed: number }[];
  /** `recovered`: l'ultimo tentativo è superato. */
  mostFailed: {
    kind: CodeKind | 'numeric'; exerciseId: string; title: string; fails: number; attempts: number; recovered: boolean;
    /** Quanti dei non superati sono in una prova; solo per gli esercizi in R, e solo se ce ne sono. */
    inExam?: number;
  }[];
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
  /** Presente se la materia non ha ancora domande: un quiz non si può proporre. */
  noQuiz?: true;
  /** Domande d'orale da ripetere oggi; presente solo se la materia ha l'orale. */
  oral?: { id: string; question: string; chapter: number }[];
}

/** Blocco di teoria della simulazione: THEORY_BLOCK_SIZE id di domande sullo stesso argomento. */
export interface TheoryBlock { topic: ExamTopicId; questions: string[] }

export interface SimulationSpec {
  id: string;
  seed: number;
  mode: ExamMode;
  startedAt: string;
  deadline: string;
  durationMin: number;
  script: string | null;
  programs: string[];
  monitor: string | null;
  monitorFollowUp: string[];
  theoryBlocks: TheoryBlock[];
  /** Solo se richiesto all'avvio; l'istanza si ricava con `examScheduling`. */
  scheduling?: { seed: number; algo: SchedAlgo };
  /** Chiave in `PAST_EXAMS`, per le prove d'esame vere. */
  pastExam?: string;
  /** Opzioni mescolate (ordine dato da id della prova e della domanda). Manca nelle prove salvate prima. */
  shuffled?: true;
}

/** Prima della consegna `originalTrace` e `source` degli esercizi sono vuoti: possono suggerire la soluzione. */
export interface SimulationView {
  spec: SimulationSpec;
  script: CodeExerciseView | null;
  programs: CodeExerciseView[];
  monitor: CodeExerciseView | null;
  monitorFollowUp: TheoryQuestionView[];
  theory: { topic: ExamTopicId; label: string; questions: TheoryQuestionView[] }[];
  /** Consegnata, correzione ancora in corso. */
  grading?: true;
}

/** `theory`: risposte dei blocchi e delle domande di coda, per id. */
export interface SimulationSubmission {
  code: { script?: string; programs: Record<string, string>; monitor?: string };
  theory: Record<string, number[]>;
  scheduling?: SchedAnswer;
}

export interface ChapterScore { chapter: number; title: string; passed: number; total: number }

export interface SimulationReport {
  id: string;
  mode: ExamMode;
  /** Consegna arrivata più di 30 s dopo la scadenza. */
  late: boolean;
  code: { script: GradeReport | null; programs: GradeReport[]; monitor: GradeReport | null };
  theory: TheoryAnswerResult[];
  scheduling?: FieldResult[];
  byChapter: ChapterScore[];
  byKind: { kind: ExerciseKind; passed: number; total: number }[];
  weak: { chapter: number; title: string; ratio: number; link: string }[];
}

/** Prova consegnata: il report con la prova completa e ciò che è stato consegnato. */
export interface SubmittedSimulation { report: SimulationReport; view: SimulationView; submission: SimulationSubmission | null }

/**
 * Ripasso di una prova consegnata: solo ciò che non è andato. Le domande arrivano senza risposte né spiegazioni,
 * che si hanno rispondendo.
 */
export interface SimulationReview {
  id: string;
  mode: ExamMode;
  pastExam?: string;
  /** Sbagliate o lasciate in bianco. */
  questions: TheoryQuestionView[];
  /** Non superati, o non corretti per un problema del computer (`ungraded`). */
  exercises: { view: CodeExerciseView; ungraded: boolean }[];
  /** Solo se lo scheduling della prova non è stato superato. */
  scheduling: { algo: SchedAlgo } | null;
  /** Ciò il cui ultimo tentativo dopo la consegna è superato, come `kind/id`. */
  redone: string[];
}

/** Una prova consegnata, nello storico. */
export interface SimulationHistoryEntry {
  id: string;
  label: string;
  submittedAt: string;
  passed: number;
  total: number;
  /** Esercizi non corretti per un problema del computer: non stanno nel totale. */
  ungraded: number;
}

/** Pagina iniziale: contenuti mancanti per modalità e prova vera, prove non consegnate, consegnate. */
export interface SimulationOverview {
  modes: { mode: ExamMode; missing: string[] }[];
  /** `grading`: già consegnata, correzione in corso. */
  open: { id: string; mode: ExamMode; pastExam?: string; startedAt: string; deadline: string; grading: boolean }[];
  last: { id: string; mode: ExamMode; pastExam?: string; submittedAt: string } | null;
  /** `followUp`: il monitor di quella prova ha le domande su deadlock e posticipazione indefinita. */
  pastExams: { key: string; missing: string[]; followUp: boolean }[];
  /** Dalla più recente. */
  history: SimulationHistoryEntry[];
}
