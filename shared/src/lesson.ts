/** Modalità "Studia": tappe costruite sulle note di teoria. */
import type { CodeKind, ExerciseSummary, TheoryQuestionView } from './api.ts';
import { LAB_CHAPTER } from './chapters.ts';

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

export interface SectionRef {
  chapter: number;
  sezione: string;
}

/** Un esercizio che una tappa può proporre: di codice, o di calcolo (che non ha una famiglia). */
export interface PracticeExercise extends Omit<ExerciseSummary, 'kind' | 'family'> {
  kind: CodeKind | 'calc';
  family?: string;
}

export interface PracticeItem extends PracticeExercise {
  passed: boolean;
  /** Sezione ancora da leggere prima dell'esercizio, l'ultima nell'ordine del percorso; null se questa tappa basta. */
  after: SectionRef | null;
}

/** Una domanda d'orale su questa tappa. */
export interface OralPractice {
  id: string;
  question: string;
  minutes: number;
  /** L'ultima volta è andata bene. */
  passed: boolean;
  after: SectionRef | null;
}

/** Un punto in cui la nota sbaglia, o è giusta solo a una condizione che non dice (`precisazione`). Testi con formule `$…$`. */
export interface NoteErratum {
  tipo: 'errore' | 'precisazione';
  /** Le sezioni della tappa a cui si riferisce. */
  sezioni: string[];
  nota: string;
  giusto: string;
}

export interface LessonView extends LessonStep {
  /** Prima gli errori; assente se non ce ne sono. Da non mostrare prima della domanda iniziale: può contenere la risposta. */
  errata?: NoteErratum[];
  status: LessonStatus;
  /** Domanda da provare prima di leggere: è anche la prima di `check`. */
  pretest: TheoryQuestionView | null;
  /** Domande della verifica, nell'ordine in cui vanno poste. */
  check: TheoryQuestionView[];
  /**
   * Esercizi (di codice o di calcolo) che usano la tappa: prima quelli che si possono già fare, dal più semplice.
   * Quelli tenuti da parte (`held`) ci sono solo se la tappa non ha altro.
   */
  practice: PracticeItem[];
  /** Domande d'orale su questa tappa, nello stesso ordine degli esercizi; assente se non ce ne sono. */
  oral?: OralPractice[];
  /** Tappa precedente e successiva nel capitolo. */
  prev: string | null;
  next: string | null;
  optional: boolean;
  nextOptional: boolean;
}

export interface PathStep {
  sezione: string;
  sezioni: string[];
  title: string;
  minutes: number;
  status: LessonStatus;
  /** Ultimo cambio di stato; assente se la tappa è da fare. */
  at?: string;
  /** Non conta nell'avanzamento: approfondimenti che nessun esercizio richiede. */
  optional: boolean;
  questions: number;
  /** Esercizi che si possono fare arrivati a questa tappa, senza quelli tenuti da parte. */
  practice: number;
}

export interface ChapterPath {
  chapter: number;
  title: string;
  steps: PathStep[];
  /** Una nota del capitolo non si può leggere: le sue tappe mancano da `steps`. */
  problem?: string;
}

export interface PretestResult {
  correct: boolean;
}

/** Sezione che serve per un esercizio; `title` è null se la nota non è leggibile o la sezione non c'è più. */
export interface StudyLink extends SectionRef {
  title: string | null;
}

/**
 * Riferimento nel campo `study` di un esercizio: "11.1.1"; "12.approfondimenti", perché gli approfondimenti
 * non hanno un numero e ogni capitolo ha i suoi; "lab.8", dalla nota di laboratorio del capitolo 3.
 */
export const STUDY_REF = /^(?:(\d+)(?:(?:\.\d+)*|\.approfondimenti)|lab\.\d+)$/;

export function parseStudyRef(ref: string): SectionRef | null {
  const m = STUDY_REF.exec(ref);
  if (!m) return null;
  if (m[1] === undefined) return { chapter: LAB_CHAPTER, sezione: ref };
  return { chapter: Number(m[1]), sezione: ref.endsWith('.approfondimenti') ? 'approfondimenti' : ref };
}

/** Nome breve di una sezione, leggibile anche fuori dal suo capitolo. */
export function sectionName({ chapter, sezione }: SectionRef): string {
  if (sezione === 'approfondimenti') return `Approfondimenti del capitolo ${chapter}`;
  if (sezione === 'intro') return `Introduzione del capitolo ${chapter}`;
  return sezione.startsWith('lab.') ? `Laboratorio ${sezione.slice(4)}` : `§${sezione}`;
}

/** Indirizzo della lezione nell'app; `read` apre direttamente il testo, senza la domanda iniziale. `prefix`: quello della materia. */
export function lessonPath(chapter: number, sezione: string, read = false, prefix = ''): string {
  return `${prefix}/studia/${chapter}/${encodeURIComponent(sezione)}${read ? '?passo=leggi' : ''}`;
}

export interface PathPosition {
  chapter: number;
  step: PathStep;
}

const flatten = (paths: ChapterPath[]): PathPosition[] => paths.flatMap((p) => p.steps.map((step) => ({ chapter: p.chapter, step })));
const toDo = ({ step }: PathPosition): boolean => step.status !== 'fatta' && !step.optional;

/**
 * Da dove riprendere: la prima tappa da finire dopo l'ultima completata, poi la prima rimasta indietro.
 * Una lezione solo aperta (per esempio da "Ti serve") non sposta il percorso.
 */
export function resumeStep(paths: ChapterPath[]): PathPosition | null {
  const all = flatten(paths);
  const last = all.reduce((best, { step }, i) => (step.status === 'fatta' && (best < 0 || (step.at ?? '') >= (all[best]!.step.at ?? '')) ? i : best), -1);
  return all.slice(last + 1).find(toDo) ?? all.find(toDo) ?? null;
}

/** La prossima tappa da finire dopo quella data, anche nei capitoli seguenti. */
export function nextStep(paths: ChapterPath[], chapter: number, sezione: string): PathPosition | null {
  const all = flatten(paths);
  const here = all.findIndex((p) => p.chapter === chapter && p.step.sezioni.includes(sezione));
  return here < 0 ? null : all.slice(here + 1).find(toDo) ?? null;
}
