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

export type PlanItem =
  /** Un quiz: di un capitolo, o di un insieme extra se c'è `set`. `review`: domande dovute, altrimenti mai viste. */
  | { type: 'theory'; chapter: number; set?: string; review: boolean; count: number; minutes: number; reason: string }
  | { type: 'lesson'; chapter: number; sezione: string; title: string; minutes: number; reason: string }
  | { type: 'code'; kind: CodeKind; exerciseId: string; title: string; minutes: number; reason: string; exam?: string }
  | { type: 'numeric'; module: string; title: string; minutes: number; reason: string }
  | { type: 'simulation'; mode: ExamMode; minutes: number; reason: string };

export type StudyArea = 'script' | 'c' | 'monitor' | 'theory';

export interface StudyPlan {
  settings: StudySettings;
  daysLeft: number | null;
  /** Ciò che resta da fare oggi. */
  items: PlanItem[];
  /** Minuti (nominali) già fatti oggi. */
  doneMinutes: number;
  /** Solo le aree della modalità scelta. `total` 0: non ci sono ancora contenuti. */
  readiness: { area: StudyArea; done: number; total: number }[];
}
