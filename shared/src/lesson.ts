/** Modalità "Studia": tappe costruite sulle note di teoria. */
import type { ExerciseSummary, TheoryQuestionView } from './api.ts';

export interface LessonStep {
  chapter: number;
  /** Identifica la tappa: l'ultima delle sezioni che copre. */
  sezione: string;
  /** Tutte le sezioni della nota che la tappa copre, nell'ordine della nota. */
  sezioni: string[];
  title: string;
  markdown: string;
  minutes: number;
  link: string;
}

export type LessonStatus = 'da-fare' | 'iniziata' | 'fatta';

export type PracticeItem = ExerciseSummary & { passed: boolean };

export interface LessonView extends LessonStep {
  status: LessonStatus;
  /** Domanda da provare prima di leggere: è anche la prima di `check`. */
  pretest: TheoryQuestionView | null;
  /** Domande della verifica, nell'ordine in cui vanno poste. */
  check: TheoryQuestionView[];
  /** Esercizi di codice che usano la tappa, prima i non ancora superati. */
  practice: PracticeItem[];
  /** Tappa precedente e successiva nel capitolo. */
  prev: string | null;
  next: string | null;
}

export interface PathStep {
  sezione: string;
  sezioni: string[];
  title: string;
  minutes: number;
  status: LessonStatus;
  /** Ultimo cambio di stato; assente se la tappa è da fare. */
  at?: string;
  questions: number;
  practice: number;
}

export interface ChapterPath {
  chapter: number;
  title: string;
  steps: PathStep[];
  /** La nota del capitolo non si può leggere: `steps` è vuoto. */
  problem?: string;
}

export interface PretestResult {
  correct: boolean;
}

/** Sezione che serve per un esercizio; `title` è null se la nota non è leggibile o la sezione non c'è più. */
export interface StudyLink {
  chapter: number;
  sezione: string;
  title: string | null;
}

/** Gli approfondimenti non contano nell'avanzamento del capitolo. */
export const isOptionalStep = (sezione: string): boolean => sezione === 'approfondimenti';

/**
 * Riferimento nel campo `study` di un esercizio: "11.1.1", oppure "12.approfondimenti",
 * perché gli approfondimenti non hanno un numero e ogni capitolo ha i suoi.
 */
export const STUDY_REF = /^(\d+)(?:(?:\.\d+)*|\.approfondimenti)$/;

export function parseStudyRef(ref: string): { chapter: number; sezione: string } | null {
  const m = STUDY_REF.exec(ref);
  if (!m) return null;
  return { chapter: Number(m[1]), sezione: ref.endsWith('.approfondimenti') ? 'approfondimenti' : ref };
}

/** Indirizzo della lezione nell'app; `read` apre direttamente il testo, senza la domanda iniziale. */
export function lessonPath(chapter: number, sezione: string, read = false): string {
  return `/studia/${chapter}/${encodeURIComponent(sezione)}${read ? '?passo=leggi' : ''}`;
}

/** Da dove riprendere: l'ultima tappa lasciata a metà, altrimenti la prima non fatta dopo l'ultima fatta. */
export function resumeStep(paths: ChapterPath[]): { chapter: number; step: PathStep } | null {
  const all = paths.flatMap((p) => p.steps.map((step) => ({ chapter: p.chapter, step })));
  const latest = (status: LessonStatus): number =>
    all.reduce((best, x, i) => (x.step.status === status && (best < 0 || (x.step.at ?? '') >= (all[best]!.step.at ?? '')) ? i : best), -1);
  const open = latest('iniziata');
  if (open >= 0) return all[open]!;
  const todo = (x: { step: PathStep }): boolean => x.step.status === 'da-fare' && !isOptionalStep(x.step.sezione);
  return all.slice(latest('fatta') + 1).find(todo) ?? all.find(todo) ?? null;
}
