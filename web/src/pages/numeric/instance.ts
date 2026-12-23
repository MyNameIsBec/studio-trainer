/** Istanze (modulo, variante, difficoltà, seed), URL, lettura delle risposte scritte e memoria dei tentativi. */
import {
  banker, generateBelady, paging, PAGING_ALGOS, placement, SCHED_ALGOS, scheduling, translation,
  type Attempt, type BankerInstance, type BeladyInstance, type Difficulty, type PagingInstance, type PlacementInstance,
  type SchedInstance, type TranslationInstance,
} from '@so/shared';

export type ModuleId = 'scheduling' | 'paging' | 'banker' | 'placement' | 'translation';
export type AnyInstance =
  | SchedInstance | PagingInstance | BeladyInstance | BankerInstance | PlacementInstance | TranslationInstance;

export interface ModuleInfo {
  title: string;
  chapter: number;
  /** Che cosa allena, mostrato nell'indice. */
  trains: string;
  /** Etichette delle varianti; `any` (casuale) si aggiunge a parte. */
  variants: Record<string, string>;
}

export const BELADY = 'BELADY';

export const MODULES: Record<ModuleId, ModuleInfo> = {
  scheduling: {
    title: 'Scheduling della CPU', chapter: scheduling.chapter,
    trains: 'Costruire il Gantt e calcolare completamento, turnaround, attesa e risposta.',
    variants: Object.fromEntries(SCHED_ALGOS.map((a) => [a, a])),
  },
  paging: {
    title: 'Sostituzione delle pagine', chapter: paging.chapter,
    trains: 'Seguire i frame riferimento per riferimento e contare i page fault, anomalia di Belady compresa.',
    variants: {
      ...Object.fromEntries(PAGING_ALGOS.map((a) => [a, a])),
      SECOND_CHANCE: 'Seconda chance', CLOCK: 'Orologio (clock)', [BELADY]: 'Anomalia di Belady',
    },
  },
  banker: {
    title: 'Algoritmo del banchiere', chapter: banker.chapter,
    trains: 'Riconoscere stati safe e unsafe, trovare una sequenza sicura e decidere una richiesta.',
    variants: { state: 'Stato safe o unsafe', request: 'Con una richiesta' },
  },
  placement: {
    title: 'Posizionamento in memoria', chapter: placement.chapter,
    trains: 'Assegnare le richieste ai buchi con first, best, worst e next-fit.',
    variants: { first: 'First-fit', best: 'Best-fit', worst: 'Worst-fit', next: 'Next-fit' },
  },
  translation: {
    title: 'Traduzione degli indirizzi', chapter: translation.chapter,
    trains: 'Tradurre indirizzi virtuali con paginazione, segmentazione e le due insieme.',
    variants: { paging: 'Paginazione', segmentation: 'Segmentazione', segpaging: 'Segmentazione con paginazione' },
  },
};

export const isModule = (x: string): x is ModuleId => Object.hasOwn(MODULES, x);

/** Il banchiere si salva con il modello («single», «multi») e non con la variante dell'URL. */
const BANKER_ALGOS: Record<string, string> = {
  single: 'una risorsa', multi: 'più risorse',
  'single-request': 'una risorsa, con una richiesta', 'multi-request': 'più risorse, con una richiesta',
};

/** Nome leggibile di un tentativo salvato come «modulo:variante»; un id sconosciuto resta com'è. */
export function attemptTitle(exerciseId: string): string {
  const [module = '', algo = ''] = exerciseId.split(':');
  if (!isModule(module)) return exerciseId;
  const { title, variants } = MODULES[module];
  const name = module === 'banker' ? BANKER_ALGOS[algo] : variants[algo];
  return name === undefined ? title : `${title}: ${name}`;
}

export function variantOf(module: ModuleId, i: AnyInstance): string {
  if (module === 'banker') return (i as BankerInstance).request ? 'request' : 'state';
  if (module === 'placement') return (i as PlacementInstance).strategy;
  if (module === 'translation') return (i as TranslationInstance).kind;
  return 'small' in i ? BELADY : (i as SchedInstance | PagingInstance).algo;
}

function generate(module: ModuleId, variant: string, d: Difficulty, seed: number): AnyInstance {
  if (variant === BELADY && module === 'paging') return generateBelady(seed);
  return { scheduling, paging, banker, placement, translation }[module].generate(seed, d);
}

/** La variante più rara compare in media ogni dieci seed, al peggio dopo qualche decina. */
const MAX_TRIES = 1000;

/**
 * La prima istanza della variante chiesta a partire da `seed`: si rigenera finché coincide, senza mai
 * ritoccare i campi (così valgono le garanzie dei generatori). Il seed restituito la riproduce da solo.
 */
export function findInstance(module: ModuleId, variant: string, d: Difficulty, seed: number) {
  for (let k = 0; k < MAX_TRIES; k++) {
    const instance = generate(module, variant, d, seed + k);
    const got = variantOf(module, instance);
    if (variant === 'any' || got === variant) return { instance, variant: got, seed: seed + k };
  }
  throw new Error(`nessun esercizio «${variant}» a partire dal seed ${seed}`);
}

// ---- URL ----

export interface Params { variant: string; difficulty: Difficulty; seed: number }

export const randomSeed = (): number => 1 + Math.floor(Math.random() * 999_999);
/** Anche i seed oltre quelli sorteggiati: rigenerando, quello scritto nell'URL può superare quello chiesto. */
export const parseSeed = (s: string): number | null =>
  /^\d{1,15}$/.test(s.trim()) ? Number(s.trim()) : null;

export function readParams(module: ModuleId, search: string): Params {
  const q = new URLSearchParams(search);
  const v = q.get('v') ?? '';
  const d = Number(q.get('d'));
  return {
    variant: Object.hasOwn(MODULES[module].variants, v) ? v : 'any',
    difficulty: d === 2 || d === 3 ? d : 1,
    seed: parseSeed(q.get('seed') ?? '') ?? randomSeed(),
  };
}

export const paramsUrl = (module: ModuleId, p: Params): string =>
  `/numerici/${module}?v=${p.variant}&d=${p.difficulty}&seed=${p.seed}`;

// ---- risposte scritte -> valori per grade ----

/*
 * Un campo in bianco resta sempre '' (null vuol dire «frame vuoto», «CPU inattiva» o «non entra»); le
 * cifre diventano numeri, il testo non numerico resta stringa. I tipi delle risposte dei moduli non lo
 * prevedono, da qui `any`.
 */

/** «-», anche nelle forme lunghe che certe tastiere inseriscono. */
const isDash = (s: string) => /^[-–—−]$/.test(s);

/** Per le medie: virgola o punto sono il separatore decimale. */
export function asNumber(raw = ''): any {
  const s = raw.trim();
  return /^-?\d+([.,]\d+)?$/.test(s) ? Number(s.replace(',', '.')) : s;
}

/** Gruppi di esattamente tre cifre dopo spazio (anche sottile), punto o apostrofo. */
const THOUSANDS = /^-?[1-9]\d{0,2}([ \u00a0\u2009\u202f.'’]\d{3})+$/;

/** Per i campi interi, dove si possono separare le migliaia. */
export function asInt(raw = ''): any {
  const s = raw.trim();
  return THOUSANDS.test(s) ? Number(s.replace(/[^\d-]/g, '')) : asNumber(s);
}

/** «Page-fault», ««violazione».» → la parola attesa dal correttore; il resto com'è. */
function asOutcome(s: string): string {
  const bare = s.toLowerCase().replace(/[\s\-‐‑–—"'“”‘’«»`]/g, '').replace(/[.!?;:,…]+$/, '');
  return bare === 'pagefault' ? 'page fault' : bare === 'violazione' ? 'violazione' : s;
}

/** Numero, esito a parole o «-» (nessun valore: null). */
export function asChoice(raw = ''): any {
  const s = raw.trim();
  if (isDash(s)) return null;
  const n = asInt(s);
  return typeof n === 'string' ? asOutcome(n) : n;
}

/** Id di pagina o «-» (frame vuoto). */
export function asCell(raw = ''): any {
  const s = raw.trim();
  return isDash(s) ? null : s;
}

export function asBool(raw = ''): any {
  return raw === 'sì' ? true : raw === 'no' ? false : '';
}

/** «s», «S», «si», «sì» → «sì»; «n» → «no»; altro → in bianco. */
export const toYesNo = (s: string): string => /^\s*s/i.test(s) ? 'sì' : /^\s*n/i.test(s) ? 'no' : '';

/**
 * I nomi dei processi, comunque siano separati o racchiusi: «<P1, P3 e P2>», «P 1 → P 3», «1 3 2».
 * Un nome sconosciuto o ripetuto resta nella lista, e il correttore la giudica errata. In bianco → [].
 */
export function asSequence(raw = ''): string[] {
  const names = raw.toUpperCase().replace(/P\s+(?=\d)/g, 'P').replace(/P/g, ' P')
    .split(/[^A-Z0-9]+/)
    .map((x) => x.replace(/^(P?\d+)E$/, '$1'))
    .filter((x) => x !== '' && x !== 'E')
    .map((x) => /^\d+$/.test(x) ? `P${x}` : x);
  // senza nomi è «nessuna sequenza» solo se non c'è scritto altro che trattini o parentesi
  return names.length > 0 || /^[\s\-–—−[\]<>(){}]*$/.test(raw) ? names : [raw.trim()];
}

// ---- memoria dei tentativi e delle risposte ----

/**
 * `seen`: soluzione o valori attesi già visti; `pending`: primo esito deciso ma non ancora confermato
 * dal server (si rinvia tale e quale); `corrected`: salvato.
 */
export type Mark =
  | { state: 'seen' | 'corrected' }
  | { state: 'pending'; attempt: Omit<Attempt, 'at'> }
  | null;

/** Identifica l'istanza dal contenuto (FNV-1a), comunque la si sia aperta. */
export function instanceId(module: ModuleId, i: AnyInstance): string {
  let h = 0x811c9dc5;
  for (const c of JSON.stringify(i)) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  return `${module}:${(h >>> 0).toString(36)}`;
}

export function readMark(id: string): Mark {
  try {
    const m = localStorage.getItem(`so-numeric:${id}`);
    if (m === null) return null;
    return m === 'seen' || m === 'corrected' ? { state: m } : { state: 'pending', attempt: JSON.parse(m) };
  } catch {
    return null; // senza memoria locale si perde solo il ricordo fra una visita e l'altra
  }
}

export function writeMark(id: string, mark: 'seen' | 'corrected' | Omit<Attempt, 'at'>): void {
  try {
    localStorage.setItem(`so-numeric:${id}`, typeof mark === 'string' ? mark : JSON.stringify(mark));
  } catch { /* vedi sopra */ }
}

/** Le risposte scritte durano quanto la scheda: un ricaricamento non le cancella. */
export function readAnswers(id: string): Record<string, string> {
  try {
    return JSON.parse(sessionStorage.getItem(`so-numeric:${id}`) ?? '{}');
  } catch {
    return {};
  }
}

export function writeAnswers(id: string, values: Record<string, string>): void {
  try {
    sessionStorage.setItem(`so-numeric:${id}`, JSON.stringify(values));
  } catch { /* si perdono solo al ricaricamento */ }
}
