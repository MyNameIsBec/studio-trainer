/** Le materie dell'app: tutto ciò che le pagine e le rotte comuni devono sapere di una materia sta nel suo profilo. */
import { fisica } from './subjects/fisica.ts';
import { so } from './subjects/so.ts';
import { statistica } from './subjects/statistica.ts';

export type SubjectId = 'so' | 'statistica' | 'fisica';

export interface SubjectChapter {
  n: number;
  title: string;
  /** Percorso della nota nel vault. */
  note: string;
  /** Titoli di sezione della nota da non studiare, senza numero e scritti come nella nota. */
  exclude?: string[];
}

export interface SubjectTopic {
  id: string;
  label: string;
  chapter: number;
  /** Argomento fuori dalle note: le sue domande stanno negli insiemi extra. */
  extra?: boolean;
}

export interface SubjectProfile {
  id: SubjectId;
  label: string;
  /** Davanti agli indirizzi delle pagine; dopo `/api` in quelli del server. */
  prefix: '' | '/statistica' | '/fisica';
  /** Pagina iniziale della materia. */
  home: string;
  chapters: readonly SubjectChapter[];
  topics: readonly SubjectTopic[];
  /** `decimale`: la nota scrive "## 7.5 Titolo". `capitolo`: scrive "## 5. Titolo", che nel capitolo 3 è la sezione 3.5. */
  numbering: 'decimale' | 'capitolo';
  /** Nota di laboratorio che continua un capitolo: sezioni "lab.1", "lab.2"… */
  lab?: { chapter: number; note: string };
}

export const SUBJECTS: Record<SubjectId, SubjectProfile> = { so, statistica, fisica };

/** Inizio degli indirizzi del server per la materia: `/api`, `/api/statistica`… */
export const apiPrefix = ({ prefix }: Pick<SubjectProfile, 'prefix'>): string => `/api${prefix}`;

/** La materia di un indirizzo; quelli senza prefisso sono di Sistemi Operativi. */
export function subjectOfPath(path: string): SubjectProfile {
  const first = `/${path.split('/')[1] ?? ''}`;
  return Object.values(SUBJECTS).find((s) => s.prefix === first) ?? SUBJECTS.so;
}

/** Una materia nella pagina iniziale (`GET /api/subjects`). */
export interface SubjectOverview {
  id: SubjectId;
  /** I progressi non si aprono: perché, e che cosa fare. Allora tutto il resto è vuoto. */
  unavailable?: string;
  /** Vero se la materia ha esercizi di calcolo (`<materia>/calcolo`). */
  calc?: boolean;
  /** Presente se la materia ha le domande d'orale (`<materia>/orale`). */
  oral?: true;
  /** Presente se la materia ha esercizi in R (`<materia>/r`). */
  r?: boolean;
  /** YYYY-MM-DD; null se non è stata scritta. */
  examDate: string | null;
  /** Tappe obbligatorie del percorso. */
  steps: { done: number; total: number };
  /** Da dove continuare; null se il percorso è finito o non si può leggere. */
  resume: { chapter: number; sezione: string; title: string } | null;
  /** Vero se almeno una tappa è iniziata o fatta. */
  started: boolean;
  /** Se ci sono domande di teoria ed esercizi: la pagina annuncia solo ciò che c'è. */
  questions: boolean;
  exercises: boolean;
  /** Che cosa manca perché la materia sia completa, in frasi per lo studente. */
  missing: string[];
}
