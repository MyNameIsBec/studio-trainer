/** Prove di Statistica: i quattro esercizi di un appello, o uno per posto da appelli diversi. */
import type { GradeReport, SourceRef } from './api.ts';
import type { StudyLink } from './lesson.ts';

export const R_SLOTS = ['E1', 'E2', 'E3', 'E4'] as const;
export type RSlot = (typeof R_SLOTS)[number];

/** Dal piano di allenamento nelle note («Simulazione piena: 3 ore»); un'altra nota dice 90 minuti e i testi dei 7 appelli nulla. */
export const R_EXAM_MIN = 180;

export interface RExamItem { slot: RSlot; id: string }

export interface RExamSpec {
  id: string;
  kind: 'appello' | 'mista';
  /** "Appello del 6 luglio 2026" o "Prova mista". */
  label: string;
  startedAt: string;
  durationMin: number;
  exercises: RExamItem[];
}

/** Il lavoro consegnato, per posto. */
export type RExamWork = Partial<Record<RSlot, { code: string; comment: string }>>;

/** Che cosa lo studente ha già fatto di un esercizio; conta l'ultimo tentativo. */
/** `visto-in-prova`: capitato in una prova abbandonata o mai corretta. */
export type RHistory = 'nuovo' | 'visto-in-prova' | 'soluzione-vista' | 'non-superato' | 'superato';

/** Un esercizio andato male in una prova e non ancora superato dopo. */
export interface RExamRedo { id: string; slot: RSlot; title: string; exam: string }

/** `GET {prefix}/exams`. */
export interface RExamOverview {
  appelli: { key: string; label: string; exercises: { slot: RSlot; history: RHistory }[] }[];
  /** Gli appelli tenuti da parte come prove finali: la prova mista non ne usa gli esercizi. */
  held: string[];
  /** `null` se gli esercizi non bastano; altrimenti com'è, oggi, la prova mista che si comporrebbe. */
  mixed: { history: RHistory[] } | null;
  /** R non risponde: si può lavorare, non eseguire né correggere. */
  noR?: true;
  /** Pacchetti di R che mancano: chi li usa non si può correggere. */
  missingPackages?: string[];
  open: { id: string; label: string; startedAt: string; durationMin: number } | null;
  /** Consegnate, dalla più recente. `pending`: esercizi ancora da correggere. */
  history: { id: string; label: string; submittedAt: string; passed: number; total: number; pending: number }[];
  redo: RExamRedo[];
}

/** Durante la prova: traccia e scheletro, nulla che aiuti (titolo, capitolo, provenienza, suggerimenti). */
export interface ROpenExam {
  state: 'aperta';
  spec: RExamSpec;
  exercises: (RExamItem & { trace: string; starter: string })[];
}

/** Consegnata, ma con esercizi mai corretti. Quelli non corretti per un guasto (`infrastructure`) hanno già un esito. */
export interface RGradingExam {
  state: 'in-correzione';
  spec: RExamSpec;
  submittedAt: string;
  total: number;
  left: RSlot[];
  /** Ciò che è arrivato: le bozze del browser si tolgono solo se coincidono. */
  work: RExamWork;
}

export interface RGradedExercise extends RExamItem {
  title: string;
  exam: string;
  trace: string;
  code: string;
  comment: string;
  /** Il codice è rimasto quello di partenza. */
  blank: boolean;
  report: GradeReport;
  /** Aiuti letti nella pagina dell'esercizio fra l'avvio e la consegna. */
  help?: ('hint' | 'solution')[];
  source: SourceRef;
}

export interface RExamReport {
  state: 'consegnata';
  spec: RExamSpec;
  submittedAt: string;
  exercises: RGradedExercise[];
  /** Capitoli e sezioni che servono agli esercizi non superati. */
  review: { chapter: number; title: string; sections: StudyLink[] }[];
  redo: RExamRedo[];
}

export type RExamView = ROpenExam | RGradingExam | RExamReport;

/** "2026-07-06-e1": appello e posto. */
export function parseRExerciseId(id: string): { appello: string; slot: RSlot } | null {
  const m = /^(\d{4}-\d{2}-\d{2})-e([1-4])$/.exec(id);
  return m && { appello: m[1]!, slot: `E${m[2]!}` as RSlot };
}

/** Vero se oltre allo scheletro c'è del codice: commenti e righe vuote non contano. */
export function hasCode(code: string, starter: string): boolean {
  // un # dentro una stringa taglia la riga in tutti e due i testi: il confronto regge lo stesso
  const bare = (text: string) => text.split('\n').map((l) => l.replace(/#.*$/, '').trim()).filter(Boolean).join('\n');
  const mine = bare(code);
  return mine !== '' && mine !== bare(starter);
}

const MINUTE = 60_000;
/** Minuti interi fra avvio e consegna. */
export const minutesUsed = (startedAt: string, submittedAt: string): number =>
  Math.max(0, Math.round((Date.parse(submittedAt) - Date.parse(startedAt)) / MINUTE));
