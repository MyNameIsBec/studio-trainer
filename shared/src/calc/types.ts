/** Esercizi a risposta numerica: dati variabili, unità di misura, errori tipici riconosciuti. */

/** Un errore tipico: il valore a cui porta, nell'unità della parte, e che cosa dire a chi ci arriva. */
export interface WrongValue {
  value: number;
  message: string;
  /** Distanza assoluta entro cui si riconosce; senza, la tolleranza della parte. Serve se due errori portano a valori vicini. */
  within?: number;
}

export interface Caution extends WrongValue {
  /** Il messaggio per una risposta accettata; senza, `message`. */
  accepted?: string;
  /** L'avviso vale anche per il valore giusto arrotondato: l'errore è proprio l'arrotondamento. */
  always?: true;
}

export interface CalcPart {
  id: string;
  /** Markdown, con formule `$…$`. Dice che cosa si chiede in modo che la risposta sia una sola (modulo, o componente e asse). */
  label: string;
  value: number;
  /** Unità di `value`; '' per un numero puro: in quel caso l'unità non si chiede. */
  unit: string;
  /** Tolleranza relativa (predefinita `DEFAULT_TOL`). */
  tol?: number;
  /** Un conteggio o una scelta fra 0 e 1: si accetta solo questo numero, senza tolleranza. */
  integer?: boolean;
  /**
   * Unità che chi risponde può aggiungere a `unit` senza cambiare il numero: «3320 giri/min» per un numero di giri.
   * Anche nomi che non sono unità note: «63,7 GB», «246 studenti».
   */
  alsoUnits?: string[];
  /** L'unità in cui la domanda chiede il valore, se `unit` è '' ma la grandezza non è un numero puro. Serve ai messaggi. */
  stated?: string;
  /** Come scrivere la risposta, per chi ne dà una che non si legge; senza, un esempio di Fisica. */
  example?: string;
  wrong?: WrongValue[];
  /**
   * Errori che possono cadere dentro la tolleranza: una risposta più vicina a loro che al valore giusto è accettata, ma con
   * il messaggio accanto. Che l'errore ci sia non è certo, quindi il messaggio è condizionale («Se questo è …»).
   */
  caution?: Caution[];
}

export const DEFAULT_TOL = 0.02;

/** Un esercizio con i suoi dati. Solo dati, senza funzioni: può arrivare da un file JSON. */
export interface CalcInstance {
  /** La traccia (markdown). */
  text: string;
  parts: CalcPart[];
  /** Lo svolgimento, un passaggio per voce (markdown). */
  steps: string[];
  /** Da dove vengono questi dati, in una frase; senza, la pagina dice solo se sono quelli della nota. */
  origin?: string;
}

export interface CalcSource { note: string; section: string }

export interface CalcExercise {
  id: string;
  title: string;
  chapter: number;
  /** Sezioni della teoria, dalla più centrale: "2.5" è la sezione 5 del capitolo 2. */
  study: string[];
  source: CalcSource;
  /** `why[i]` spiega perché l'opzione `i` va bene o no. */
  law?: { question: string; options: string[]; correct: number; why: string[] };
  /** Teoria che ai capitoli manca (markdown): si legge anche prima di rispondere, quindi non contiene il risultato. */
  richiamo?: string;
  /** Un'avvertenza sulle sezioni di `study` (markdown), per esempio un errore della nota: si legge accanto ai collegamenti. */
  studyWarning?: string;
  /** Le parole sbagliate della nota di `chapter`, fra «»: quando non ce n'è più nessuna l'avviso sparisce. Senza, resta sempre. */
  studyQuote?: string;
  /** Quante istanze diverse ci sono, se vengono da un elenco: il seme sceglie con `variantIndex`. */
  variants?: number;
  /** Stesso seme, stessa istanza. Il seme 0 dà i dati originali della nota. */
  instance(seed: number): CalcInstance;
}

// ---- ciò che vede lo studente ----

export type CalcSummary = Pick<CalcExercise, 'id' | 'title' | 'chapter' | 'study'>;

/** Una voce dell'elenco (`GET <materia>/calc`). `passed`: superato almeno una volta. */
export interface CalcListItem extends CalcSummary { passed?: true }

export interface CalcView extends CalcSummary {
  seed: number;
  text: string;
  /** `needsUnit`: la risposta è una grandezza e va scritta con l'unità. Quale, deve saperlo lo studente. */
  parts: { id: string; label: string; needsUnit: boolean }[];
  law?: { question: string; options: string[] };
  richiamo?: string;
  variants?: number;
  origin?: string;
  studyWarning?: string;
}

/** Posto nell'elenco: il seme 0 è la prima variante, gli altri si dividono le rimanenti in parti uguali. */
export const variantIndex = (seed: number, variants: number): number =>
  seed === 0 || variants < 2 ? 0 : 1 + (seed - 1) % (variants - 1);

export interface CalcLawResult {
  ok: boolean;
  /** Indice dell'opzione giusta. */
  correct: number;
  /** Perché la scelta fatta va bene o no; `null` se non è stata fatta. */
  chosenWhy: string | null;
  correctWhy: string;
}

export interface CalcPartResult { id: string; ok: boolean; message: string; expected: string }

export type CalcCheck =
  /** Solo la legge: i risultati non sono ancora stati dati. */
  | { status: 'legge'; law: CalcLawResult }
  /** Qualche risposta non si legge o è senza unità: non è un errore di fisica, quindi non si corregge ancora niente. */
  | { status: 'da-riscrivere'; problems: { id: string; message: string }[] }
  | {
    status: 'corretta';
    /** Tutto giusto, legge compresa. */
    passed: boolean;
    law?: CalcLawResult;
    parts: CalcPartResult[];
    steps: string[];
    source: CalcSource;
  };

/** Corpo di `POST …/calc/:id/check`. Senza `answers` si corregge solo la legge. */
export interface CalcCheckRequest {
  seed: number;
  law?: number;
  answers?: Record<string, string>;
  durationMs?: number;
  /** `false`: questi dati sono già stati corretti una volta, il tentativo non si registra di nuovo. */
  record?: boolean;
}
