import { mulberry32, pick, randInt, shuffle } from '../rng.ts';
import { asRecord, normalizeText } from './types.ts';
import type { Difficulty, FieldResult, NumericModule, Step } from './types.ts';

export type TranslationInstance =
  | { kind: 'paging'; pageSize: number; addressBits: number; pageTable: (number | null)[]; address: number }
  | { kind: 'segmentation'; segments: { base: number; limit: number }[]; s: number; d: number }
  | { kind: 'segpaging'; pageSize: number; segments: { pageTable: (number | null)[] }[]; s: number; p: number; d: number };
export interface TranslationSolution {
  offsetBits?: number; pageBits?: number; p?: number; d?: number;
  frame?: number | null; real: number | 'page fault' | 'violazione';
}
export type TranslationAnswer = Partial<TranslationSolution>;

type Kind = TranslationInstance['kind'];
type Of<K extends Kind> = Extract<TranslationInstance, { kind: K }>;
type Solved = TranslationSolution & { steps: Step[] };

/** Cosa si chiede per ogni tipo: sempre gli stessi campi, qualunque sia l'esito. */
const FIELDS: Record<Kind, readonly (keyof TranslationSolution)[]> = {
  paging: ['offsetBits', 'pageBits', 'p', 'd', 'frame', 'real'],
  segmentation: ['real'],
  segpaging: ['frame', 'real'],
};

const isNat = (x: number) => Number.isInteger(x) && x >= 0;
const bits = (x: number, width: number) => x.toString(2).padStart(width, '0');

function invalid(what: string): never {
  throw new RangeError(`istanza non valida: ${what}`);
}

/** Bit di spiazzamento di una pagina di `pageSize` byte. */
function offsetBitsOf(pageSize: number): number {
  const n = Math.log2(pageSize);
  return Number.isInteger(n) && n >= 1 ? n : invalid('la dimensione di pagina deve essere una potenza di 2');
}

/** Frame × pageSize + d, con la concatenazione binaria che dà lo stesso numero. */
function compose(frame: number, pageSize: number, d: number): string {
  const o = offsetBitsOf(pageSize);
  const real = frame * pageSize + d;
  return `r = frame × dimensione di pagina + d = ${frame} × ${pageSize} + ${d} = ${real}. `
    + `In binario basta concatenare il numero di frame con i ${o} bit di d: ${frame.toString(2)} | ${bits(d, o)} `
    + '(moltiplicare per la dimensione di pagina sposta il frame a sinistra di tanti posti quanti sono i bit di d).';
}

const notResident = (page: string) => `La pagina ${page} non è in memoria: page fault. `
  + 'Non c\'è un indirizzo reale finché il sistema operativo non carica la pagina in un frame e aggiorna la tabella.';

function solvePaged(i: Of<'paging'>): Solved {
  const { pageSize, addressBits, pageTable, address } = i;
  const offsetBits = offsetBitsOf(pageSize);
  const pageBits = addressBits - offsetBits;
  if (!Number.isInteger(addressBits) || pageBits < 0 || !isNat(address) || address >= 2 ** addressBits
    || pageTable.length !== 2 ** pageBits)
    invalid('indirizzo di addressBits bit e una riga di tabella per ogni pagina');

  const p = Math.floor(address / pageSize);
  const d = address % pageSize;
  const frame = pageTable[p]!;
  const real = frame === null ? 'page fault' as const : frame * pageSize + d;
  const binary = bits(address, addressBits);
  const steps: Step[] = [
    {
      text: `Una pagina è di ${pageSize} = 2^${offsetBits} byte: per indicare un byte al suo interno (lo spiazzamento d) `
        + `servono ${offsetBits} bit. Dei ${addressBits} bit dell'indirizzo restano per il numero di pagina `
        + `${addressBits} − ${offsetBits} = ${pageBits} bit (2^${pageBits} = ${pageTable.length} pagine).`,
    },
    {
      text: `Il numero di pagina dice quante pagine intere precedono l'indirizzo: p = ${address} div ${pageSize} = ${p}. `
        + `Lo spiazzamento è ciò che avanza: d = ${address} mod ${pageSize} = ${d}.`,
    },
    {
      text: `In binario è la stessa divisione: ${address} = ${binary.slice(0, pageBits)} | ${binary.slice(pageBits)}. `
        + `I primi ${pageBits} bit valgono p = ${p}, gli ultimi ${offsetBits} valgono d = ${d}.`,
    },
    {
      text: frame === null
        ? `Si cerca p = ${p} nella tabella delle pagine: non ha un frame. ${notResident(String(p))}`
        : `Si cerca p = ${p} nella tabella delle pagine: la pagina ${p} è nel frame ${frame}. `
          + 'Lo spiazzamento non cambia, perché pagina e frame hanno la stessa dimensione.',
      table: [['Pagina', 'Frame'], [String(p), frame === null ? 'non in memoria' : String(frame)]],
    },
    {
      text: frame === null ? `Risultato: ${real}.` : compose(frame, pageSize, d),
    },
  ];
  return { offsetBits, pageBits, p, d, frame, real, steps };
}

function solveSegmented(i: Of<'segmentation'>): Solved {
  const { segments, s, d } = i;
  if (!isNat(s) || !isNat(d) || !segments.every(x => isNat(x.base) && isNat(x.limit)))
    invalid('segmento, spiazzamento, basi e limiti interi >= 0');
  const segment = segments[s];
  if (!segment) {
    return {
      real: 'violazione',
      steps: [{ text: `Il segmento ${s} non esiste (la tabella ha ${segments.length} righe): violazione.` }],
    };
  }
  const { base, limit } = segment;
  const lookup: Step = {
    text: `s = ${s}: la riga ${s} della tabella dei segmenti dice che il segmento inizia all'indirizzo ${base} (base) `
      + `ed è lungo ${limit} (limite).`,
    table: [['Segmento', 'Base', 'Limite'], [String(s), String(base), String(limit)]],
  };
  const range = limit === 0 ? 'il segmento è vuoto' : `gli spiazzamenti validi vanno da 0 a ${limit - 1}`;
  if (d >= limit) {
    return {
      real: 'violazione',
      steps: [lookup, {
        text: `Prima di sommare si controlla d < limite: qui ${d} ≥ ${limit}, e ${range}. `
          + 'L\'indirizzo è fuori dal segmento: base + d potrebbe cadere in un altro segmento o in memoria di altri, '
          + 'quindi l\'hardware blocca l\'accesso. '
          + 'Risultato: violazione (la somma non si fa).',
      }],
    };
  }
  const real = base + d;
  return {
    real,
    steps: [
      lookup,
      { text: `Prima di sommare si controlla d < limite: ${d} < ${limit}, perché ${range}. L'accesso è consentito.` },
      {
        text: `r = base + d = ${base} + ${d} = ${real}. Si somma, non si concatena: i segmenti hanno dimensione `
          + 'variabile e possono iniziare a un indirizzo qualsiasi.',
      },
    ],
  };
}

function solveSegPaged(i: Of<'segpaging'>): Solved {
  const { pageSize, segments, s, p, d } = i;
  offsetBitsOf(pageSize);
  if (!isNat(s) || !isNat(p) || !isNat(d) || d >= pageSize)
    invalid('s e p interi >= 0, d fra 0 e la dimensione di pagina - 1');
  const violation = (steps: Step[]): Solved => ({ frame: null, real: 'violazione', steps });
  const segment = segments[s];
  if (!segment) return violation([{ text: `Il segmento ${s} non esiste: violazione.` }]);

  const { pageTable } = segment;
  const n = pageTable.length;
  const pages = n === 0 ? 'che è vuota: il segmento non ha pagine'
    : n === 1 ? 'che ha una sola riga: il segmento è fatto della sola pagina 0'
    : `che ha ${n} righe: il segmento è fatto di ${n} pagine, numerate da 0 a ${n - 1}`;
  const lookup: Step = {
    text: `v = (s, p, d) = (${s}, ${p}, ${d}). La riga ${s} della tabella dei segmenti porta alla tabella delle pagine `
      + `del segmento ${s}, ${pages}.`,
  };
  if (p >= n) {
    return violation([lookup, {
      text: `Si controlla che p sia una pagina del segmento: ${p} ≥ ${n}, quindi la pagina ${p} non ne fa parte. `
        + 'Non è un page fault (non c\'è nulla da caricare): l\'indirizzo è fuori dal segmento. Risultato: violazione.',
    }]);
  }
  const frame = pageTable[p]!;
  const table = [['Segmento', 'Pagina', 'Frame'], [String(s), String(p), frame === null ? 'non in memoria' : String(frame)]];
  if (frame === null) {
    return {
      frame,
      real: 'page fault',
      steps: [lookup, {
        text: `p = ${p} < ${n}: la pagina appartiene al segmento, ma la sua riga non ha un frame. `
          + `${notResident(`${p} del segmento ${s}`)} Risultato: page fault.`,
        table,
      }],
    };
  }
  return {
    frame,
    real: frame * pageSize + d,
    steps: [
      lookup,
      { text: `p = ${p} < ${n}: la riga ${p} di quella tabella dice che la pagina è nel frame ${frame}.`, table },
      {
        text: `La segmentazione ha solo scelto quale tabella usare: l'indirizzo si compone come nella paginazione. `
          + compose(frame, pageSize, d),
      },
    ],
  };
}

export function solveTranslation(i: TranslationInstance): Solved {
  switch (i.kind) {
    case 'paging': return solvePaged(i);
    case 'segmentation': return solveSegmented(i);
    case 'segpaging': return solveSegPaged(i);
    default: return invalid('tipo di traduzione sconosciuto');
  }
}

/** Un numero, «-» (nessun frame) o uno degli esiti a parole; il campo in bianco non è mai corretto. */
function valueField(field: string, expected: number | string | null, actual: unknown): FieldResult {
  const want = expected === null ? '-' : String(expected);
  const got = actual === null ? '-'
    : typeof actual === 'number' && Number.isFinite(actual) ? String(actual)
    : typeof actual === 'string' ? normalizeText(actual).toLowerCase() : '';
  // il tipo conta: la stringa «2120» non è il numero 2120, e «-» scritto a mano vale come null
  const sameType = typeof expected === 'number' ? typeof actual === 'number'
    : expected === null ? actual === null || typeof actual === 'string' : typeof actual === 'string';
  return { field, expected: want, actual: got, ok: sameType && got === want };
}

function grade(i: TranslationInstance, answer: TranslationAnswer): FieldResult[] {
  const solution = solveTranslation(i);
  const given = asRecord(answer);
  return FIELDS[i.kind].map(field => valueField(field, solution[field]!, given[field]));
}

function convention(i: TranslationInstance): string[] {
  const rules: Record<Kind, string[]> = {
    paging: [
      'Indirizzi al byte; pagine e frame hanno la stessa dimensione e si numerano da 0.',
      'La tabella delle pagine elenca solo le pagine in memoria: quelle non elencate non sono in memoria.',
      'L\'indirizzo reale è un numero in base 10. Se la pagina non è in memoria l\'indirizzo reale è «page fault» '
        + 'e il frame è «-»; bit, p e d si indicano comunque.',
    ],
    segmentation: [
      'Ogni segmento ha una base (indirizzo reale iniziale) e un limite (la sua lunghezza); i segmenti si numerano da 0.',
      'Indirizzo virtuale (s, d): segmento, spiazzamento.',
      'Se d ≥ limite la risposta è «violazione»; altrimenti è l\'indirizzo reale in base 10.',
    ],
    segpaging: [
      'Indirizzo virtuale (s, p, d): segmento, pagina nel segmento, spiazzamento nella pagina; si numera da 0.',
      'Ogni segmento ha la sua tabella delle pagine, con una riga per ogni pagina del segmento; «-» = non in memoria.',
      'Se p non è una pagina del segmento la risposta è «violazione»; se la pagina non è in memoria è «page fault»; '
        + 'in entrambi i casi il frame è «-».',
      'Altrimenti l\'indirizzo reale è un numero in base 10.',
    ],
  };
  return rules[i.kind];
}

// ---- generatore ----

/** Bit per il numero di pagina (al massimo 256 pagine), segmenti della segmentazione. */
const PAGE_BITS: Record<Difficulty, [number, number]> = { 1: [3, 4], 2: [4, 6], 3: [6, 8] };
const SEGMENTS: Record<Difficulty, number> = { 1: 3, 2: 4, 3: 5 };

/** `count` interi distinti in [min, max]. */
const distinct = (rng: () => number, count: number, min: number, max: number) =>
  shuffle(rng, Array.from({ length: max - min + 1 }, (_, k) => min + k)).slice(0, count);

function generatePaging(rng: () => number, d: Difficulty): Of<'paging'> {
  const pageBits = randInt(rng, ...PAGE_BITS[d]);
  // addressBits deve stare fra 12 e 20
  const offsetBits = randInt(rng, Math.max(8, 12 - pageBits), Math.min(12, 20 - pageBits));
  const pageSize = 2 ** offsetBits;
  const pages = 2 ** pageBits;
  const hit = rng() < 0.5;

  const p = randInt(rng, 0, pages - 1);
  // una vicina di p è sempre residente: chi sbaglia di uno la pagina può trovare comunque un frame
  const neighbour = p === 0 ? 1 : p === pages - 1 ? p - 1 : p + pick(rng, [-1, 1]);
  const others = shuffle(rng, Array.from({ length: pages }, (_, k) => k).filter(k => k !== p && k !== neighbour));
  // il numero di pagine residenti è lo stesso con e senza page fault
  const count = pages === 8 ? 4 : 6;
  const resident = [neighbour, ...(hit ? [p] : []), ...others].slice(0, count);

  // frame diversi da p: altrimenti indirizzo reale e virtuale coinciderebbero
  const frames = distinct(rng, count + 1, 0, 63).filter(f => f !== p);
  const pageTable: (number | null)[] = Array.from({ length: pages }, () => null);
  resident.forEach((page, k) => { pageTable[page] = frames[k]!; });

  const address = p * pageSize + randInt(rng, 0, pageSize - 1);
  return { kind: 'paging', pageSize, addressBits: offsetBits + pageBits, pageTable, address };
}

function generateSegmentation(rng: () => number, d: Difficulty): Of<'segmentation'> {
  let cursor = randInt(rng, 1, 9) * 100;
  const segments = shuffle(rng, Array.from({ length: SEGMENTS[d] }, () => {
    const segment = { base: cursor, limit: randInt(rng, 5, 90) * 10 };
    cursor += segment.limit + randInt(rng, 1, 40) * 10;
    return segment;
  }));
  const s = randInt(rng, 0, segments.length - 1);
  const { limit } = segments[s]!;
  const valid = rng() < 0.5;
  const which = rng();
  let offset: number;
  if (valid) {
    offset = which < 0.35 ? limit - 1 : randInt(rng, 0, limit - 2);
  } else if (which < 0.35) {
    offset = limit;
  } else if (which < 0.55) {
    offset = limit + randInt(rng, 1, 10);
  } else {
    // se si può, dentro il limite di un altro segmento: bisogna guardare la riga giusta
    const longest = Math.max(...segments.map(x => x.limit));
    offset = longest > limit + 11 ? randInt(rng, limit + 11, longest - 1) : limit + randInt(rng, 11, 300);
  }
  return { kind: 'segmentation', segments, s, d: offset };
}

function generateSegPaging(rng: () => number, d: Difficulty): Of<'segpaging'> {
  const pageSize = 2 ** randInt(rng, 8, d === 1 ? 10 : 12);
  const count = d === 3 ? 3 : 2;
  const lengths = Array.from({ length: count }, () => randInt(rng, 3, d === 1 ? 5 : 8));
  const frames = distinct(rng, lengths.reduce((a, b) => a + b, 0), 0, 63);
  const tables: (number | null)[][] = lengths.map(n => Array.from({ length: n }, () => frames.pop()!));
  // in ogni tabella una o due pagine non sono in memoria, qualunque sia l'esito
  const missing = tables.map(t => distinct(rng, randInt(rng, 1, 2), 0, t.length - 1));
  tables.forEach((t, k) => missing[k]!.forEach(j => { t[j] = null; }));

  const s = randInt(rng, 0, count - 1);
  const table = tables[s]!;
  const outcome = rng();
  const pages = table.map((_, k) => k);
  const p = outcome < 0.5 ? pick(rng, pages.filter(k => table[k] !== null))
    : outcome < 0.75 ? pick(rng, missing[s]!)
    : table.length + pick(rng, [0, 0, 1, 2]);
  const offset = randInt(rng, 0, pageSize - 1);
  return { kind: 'segpaging', pageSize, segments: tables.map(pageTable => ({ pageTable })), s, p, d: offset };
}

function generate(seed: number, d: Difficulty): TranslationInstance {
  const rng = mulberry32(seed);
  const kind = pick(rng, ['paging', 'segmentation', 'segpaging'] as const);
  if (kind === 'paging') return generatePaging(rng, d);
  return kind === 'segmentation' ? generateSegmentation(rng, d) : generateSegPaging(rng, d);
}

export const translation: NumericModule<TranslationInstance, TranslationSolution, TranslationAnswer> = {
  id: 'translation',
  chapter: 6,
  generate,
  solve: solveTranslation,
  grade,
  convention,
};
