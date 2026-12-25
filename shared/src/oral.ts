/** Domande d'orale: si risponde a voce o con una scaletta, poi ci si confronta con i punti chiave. L'app non giudica il testo. */
import type { StudyLink } from './lesson.ts';

export interface OralPoint {
  /** Che cosa una buona risposta dice: lo studente deve poter decidere da sé se l'ha detto (markdown). */
  text: string;
  /** Indispensabile: senza, la risposta non va bene. */
  key?: true;
}

export interface OralQuestion {
  id: string;
  question: string;
  /** Sezioni da studiare, dalla più centrale: "3.2" è la sezione 2 del capitolo 3. */
  study: string[];
  /** Tempo indicativo della risposta. */
  minutes: number;
  points: OralPoint[];
  /** La risposta modello, un paragrafo per voce (markdown). */
  answer: string[];
  /** Le domande che il docente farebbe dopo. */
  followUps: { question: string; answer: string }[];
  /** L'errore tipico da evitare. */
  mistake: string;
  /** L'argomento manca dalle lezioni, o c'è solo un accenno: si impara dalla risposta modello. */
  outside?: 'manca' | 'accenno';
  /** L'esercizio svolto delle note che lo usa, se c'è. */
  worked?: { note: string; section: string };
  /** Dove la nota da studiare dice altro, e che cosa è giusto. */
  noteError?: string;
}

/** `mai`: ancora da provare; `da-ripetere`: l'ultima volta non è andata; `bene`: l'ultima volta è andata. */
export type OralStatus = 'mai' | 'da-ripetere' | 'bene';

export interface OralSummary extends Pick<OralQuestion, 'id' | 'question' | 'minutes' | 'outside'> {
  chapter: number;
  status: OralStatus;
  /** Da ripetere oggi. */
  due: boolean;
}

/** La domanda prima del confronto: niente punti né risposta. */
export type OralView = Pick<OralQuestion, 'id' | 'question' | 'minutes' | 'outside'> & { chapter: number };

/** Ciò che si scopre con «Confronta». */
export interface OralCard extends Pick<OralQuestion, 'points' | 'answer' | 'followUps' | 'mistake' | 'outside' | 'worked' | 'noteError'> {
  links: StudyLink[];
}

/** Corpo di `POST …/oral/:id/outcome`. */
export interface OralOutcomeRequest {
  /** Uguale se lo stesso esito si invia due volte: si registra una volta sola. */
  run: string;
  /** Il giro della prova intera, se la domanda ne fa parte. */
  exam?: string;
  /** Indici dei punti detti. */
  said: number[];
  durationMs: number;
}

export interface OralOutcome {
  passed: boolean;
  /** Fra quanti giorni la domanda torna nel ripasso: almeno 1. */
  nextInDays: number;
}

/** La prova simulata: un esercizio e tre domande. `exercise` è `null` se la materia non ha esercizi di calcolo. */
export interface OralExam {
  exercise: { id: string; title: string; chapter: number; study: string[]; seed: number } | null;
  questions: OralView[];
}

export interface OralVerdict {
  passed: boolean;
  keys: { said: number; total: number };
  others: { said: number; total: number };
  /** I punti non detti, prima gli indispensabili. */
  missed: OralPoint[];
}

/** La risposta va bene se ci sono tutti i punti indispensabili e almeno metà degli altri. */
export function oralVerdict(points: readonly OralPoint[], said: readonly number[]): OralVerdict {
  const count = (key: boolean) => {
    const group = points.flatMap((p, i) => ((p.key ?? false) === key ? [i] : []));
    return { said: group.filter((i) => said.includes(i)).length, total: group.length };
  };
  const [keys, others] = [count(true), count(false)];
  return {
    passed: keys.said === keys.total && 2 * others.said >= others.total,
    keys, others,
    missed: points.filter((_, i) => !said.includes(i)).sort((a, b) => Number(b.key ?? false) - Number(a.key ?? false)),
  };
}
