/** Piano di studio: cosa fare oggi in vista dell'esame. */
import type { CodeKind } from './api.ts';
import type { ExamMode } from './exam.ts';

export type Mastery = 'nuovo' | 'da-rifare' | 'con-aiuto' | 'padroneggiato';

/** Un aiuto chiesto su un esercizio di codice. */
export interface HelpEvent {
  kind: CodeKind;
  exerciseId: string;
  what: 'hint' | 'solution';
  at: string;
}

export interface StudySettings {
  /** YYYY-MM-DD, solo se l'ha scritta lo studente. */
  examDate: string | null;
  mode: ExamMode;
  minutesPerDay: number;
}

export const MIN_MINUTES_PER_DAY = 15;
export const MAX_MINUTES_PER_DAY = 480;
export const DEFAULT_SETTINGS: Readonly<StudySettings> = { examDate: null, mode: 'finale', minutesPerDay: 90 };

/** `done`: voce dell'elenco di oggi già fatta. `tried`: provata oggi e non ancora superata. */
export type PlanItem = { done?: boolean; tried?: boolean } & (
  /**
   * Un quiz: di un capitolo, o di un insieme extra se c'è `set`. `review`: domande dovute, altrimenti mai viste.
   * `ids` sono le domande che il link serve: fatte tutte, la voce è fatta.
   */
  | { type: 'theory'; chapter: number; set?: string; review: boolean; count: number; ids: string[]; minutes: number; reason: string }
  /** `prepares`: l'esercizio per cui la tappa va letta. */
  | { type: 'lesson'; chapter: number; sezione: string; title: string; minutes: number; reason: string; prepares?: { kind: CodeKind; exerciseId: string; title: string } }
  | { type: 'code'; kind: CodeKind; exerciseId: string; title: string; minutes: number; reason: string; exam?: string }
  | { type: 'numeric'; module: string; title: string; minutes: number; reason: string }
  | { type: 'simulation'; mode: ExamMode; minutes: number; reason: string });

export type StudyArea = 'script' | 'c' | 'monitor' | 'theory';

export interface StudyPlan {
  settings: StudySettings;
  daysLeft: number | null;
  /** Il giorno (Roma, YYYY-MM-DD) per cui vale l'elenco. */
  day: string;
  /** Cose che mancano e spiegano un piano incompleto. */
  notices: string[];
  /** Vigilia e giorno dell'esame senza niente in scadenza: gli argomenti d'esame da rileggere. */
  reread: { label: string; link: string }[];
  /** L'elenco di oggi. */
  items: PlanItem[];
  /** Minuti (nominali) già fatti oggi. */
  doneMinutes: number;
  /** Solo le aree della modalità scelta. `total` 0: non ci sono ancora contenuti. */
  readiness: { area: StudyArea; done: number; total: number }[];
}
