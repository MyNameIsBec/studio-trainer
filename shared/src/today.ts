/** «Oggi»: che cosa fare per le materie con un piano in comune (Statistica e Fisica II). Quello di Sistemi Operativi è in `study.ts`. */
import type { PlanItem } from './study.ts';
import type { SubjectId } from './subjects.ts';

/** In tutto, per le due materie insieme. I limiti sono quelli di Sistemi Operativi. */
export const DEFAULT_TODAY_MINUTES = 120;

export type PlannedSubject = Exclude<SubjectId, 'so'>;

/** Una prova lunga: l'esame intero di Statistica o l'orale di Fisica. `path` è l'indirizzo della sua pagina. */
export interface RehearsalItem { type: 'rehearsal'; title: string; path: string; minutes: number; reason: string; done?: boolean; tried?: boolean }

/** Una domanda d'orale: `review` se è da ripetere, altrimenti nuova. */
export interface OralTodayItem { type: 'oral'; id: string; title: string; chapter: number; review: boolean; minutes: number; reason: string; done?: boolean; tried?: boolean }

/** Le voci di Sistemi Operativi che valgono anche qui; un esercizio di calcolo è `numeric` con `module` "calc:<id>". */
export type TodayItem = Extract<PlanItem, { type: 'theory' | 'lesson' | 'code' | 'numeric' }> | RehearsalItem | OralTodayItem;

export interface TodaySubject {
  id: PlannedSubject;
  /** YYYY-MM-DD; `null` se non è stata scritta. */
  examDate: string | null;
  /** Negativo: l'esame è passato e la materia è fuori dal piano. */
  daysLeft: number | null;
  items: TodayItem[];
  /** Minuti (nominali) già fatti oggi. */
  doneMinutes: number;
  /** Ciò che spiega un elenco diverso dal solito, in frasi per lo studente. */
  notices: string[];
  /** Vigilia e giorno dell'esame: i capitoli da rileggere se resta tempo. */
  reread: { label: string; link: string }[];
}

/** `GET /api/today`. */
export interface TodayView {
  /** Il giorno (Roma, YYYY-MM-DD) per cui vale l'elenco. */
  day: string;
  minutesPerDay: number;
  /** Come si dividono i minuti, in una riga; `null` se c'è una sola materia. */
  rule: string | null;
  subjects: TodaySubject[];
  /** Oggi c'è una prova intera che si può rimandare (`today`), o la si è rimandata e si può ancora fare (`later`). */
  exam?: ExamChoice;
}

export type ExamChoice = 'today' | 'later';

/** `PUT /api/today/exam`: `day` è il giorno mostrato, perché una pagina rimasta aperta da ieri non decida per oggi. */
export interface TodayExamChange { exam: ExamChoice; day: string }

/** `PUT /api/today/settings`: solo ciò che cambia, così due schede aperte non si cancellano i dati a vicenda. */
export interface TodaySettingsChange {
  minutesPerDay?: number;
  examDates?: Partial<Record<PlannedSubject, string | null>>;
}
