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

/**
 * Da dove riprendere: conta l'ultima cosa fatta. Se è una tappa lasciata a metà, quella; se è una tappa finita,
 * la prossima ancora da finire. Una lezione solo aperta tempo fa vale unicamente se dopo non c'è altro.
 */
export function resumeStep(paths: ChapterPath[]): { chapter: number; step: PathStep } | null {
  const all = paths.flatMap((p) => p.steps.map((step) => ({ chapter: p.chapter, step })));
  const latest = (statuses: LessonStatus[]): number =>
    all.reduce((best, { step }, i) => (statuses.includes(step.status) && (best < 0 || (step.at ?? '') >= (all[best]!.step.at ?? '')) ? i : best), -1);
  const last = latest(['iniziata', 'fatta']);
  if (all[last]?.step.status === 'iniziata') return all[last];
  const following = all.slice(last + 1).find(({ step }) => step.status !== 'fatta' && !isOptionalStep(step.sezione));
  return following ?? all[latest(['iniziata'])] ?? all.find(({ step }) => step.status === 'da-fare' && !isOptionalStep(step.sezione)) ?? null;
}
