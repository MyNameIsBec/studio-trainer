import { mulberry32, pick, randInt } from '../rng.ts';
import { asRecord, normalizeText } from './types.ts';
import type { Difficulty, FieldResult, NumericModule, Step } from './types.ts';

export type Fit = 'first' | 'best' | 'worst' | 'next';
export interface PlacementInstance { strategy: Fit; holes: number[]; requests: number[] }
/** `assignments[k]` è il buco (da 0) della richiesta k, `null` se non entra. */
export interface PlacementSolution { assignments: (number | null)[]; holesAfter: number[] }
export type PlacementAnswer = Partial<PlacementSolution>;

const FITS: readonly Fit[] = ['first', 'best', 'worst', 'next'];
const NAMES: Record<Fit, string> = { first: 'First-fit', best: 'Best-fit', worst: 'Worst-fit', next: 'Next-fit' };

const isInt = (x: number, min: number) => Number.isInteger(x) && x >= min;

/** «A, B e C» */
const listIt = (xs: string[]) => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs.at(-1)}`;

/** Indici dei buchi nell'ordine in cui vengono esaminati: il next-fit parte da `start` e fa il giro. */
const scanOrder = (n: number, start: number) => Array.from({ length: n }, (_, k) => (start + k) % n);

/** Buco scelto per la richiesta, o `null`. `start` conta solo per il next-fit. */
function choose(strategy: Fit, free: number[], size: number, start: number): number | null {
  const order = scanOrder(free.length, strategy === 'next' ? start : 0);
  let chosen: number | null = null;
  for (const k of order) {
    if (free[k]! < size) continue;
    if (strategy === 'first' || strategy === 'next') return k;
    // il confronto stretto lascia vincere, a parità, l'indice minore
    if (chosen === null || (strategy === 'best' ? free[k]! < free[chosen]! : free[k]! > free[chosen]!)) chosen = k;
  }
  return chosen;
}

/** Assegnazioni senza svolgimento: serve al generatore, che prova migliaia di istanze. */
function run(strategy: Fit, holes: number[], requests: number[]): PlacementSolution {
  const free = [...holes];
  let last = 0; // buco dell'ultima allocazione: da lì riparte il next-fit
  const assignments = requests.map(size => {
    const k = choose(strategy, free, size, last);
    if (k !== null) {
      free[k] = free[k]! - size;
      last = k;
    }
    return k;
  });
  return { assignments, holesAfter: free };
}

/** Perché è stato scelto il buco `k` per una richiesta di `size`, con lo stato `free` di prima. */
function explain(
  strategy: Fit, free: number[], size: number, k: number | null, start: number, allocatedBefore: boolean,
): string {
  const fitting = free.flatMap((f, j) => f >= size ? [j] : []);
  const list = fitting.map(j => `${j} (${free[j]})`).join(', ');
  const enough = fitting.length === 0 ? '' : fitting.length === 1
    ? `Solo il buco ${list} è abbastanza grande (dimensione ≥ ${size}). `
    : `Buchi abbastanza grandi (dimensione ≥ ${size}): ${list}. `;
  const left = free[start]! === 0 ? 'ora ha dimensione 0, quindi si passa oltre' : `ora ha dimensione ${free[start]}`;
  const from = strategy !== 'next' ? '' : allocatedBefore
    ? `La ricerca parte dal buco ${start}, quello dell'ultima allocazione (incluso: ${left}), e se serve fa il giro. `
    : `La ricerca parte dal buco ${start}: non c'è ancora stata nessuna allocazione. `;

  if (k === null) {
    const total = free.reduce((a, b) => a + b, 0);
    const why = total >= size
      ? ` Lo spazio libero totale è ${total}, che basterebbe, ma è spezzato: è la frammentazione esterna `
        + '(la partizione deve essere contigua).'
      : ` Lo spazio libero totale è solo ${total}.`;
    const pointer = strategy === 'next' ? ` Il punto di partenza non si sposta: resta il buco ${start}.` : '';
    return `${from}Nessun buco è abbastanza grande: la richiesta non entra («-») e i buchi restano come sono.${why}${pointer}`;
  }

  const rest = free[k]! - size;
  const tied = fitting.filter(j => free[j] === free[k]);
  const tie = tied.length > 1 ? ` Parità tra i buchi ${listIt(tied.map(String))}: vince l'indice minore.` : '';
  let why: string;
  switch (strategy) {
    case 'first':
      why = `Il first-fit scorre i buchi dal primo e si ferma al primo che basta, senza confrontare i candidati: il buco ${k}.`;
      break;
    case 'best':
      why = `Il best-fit sceglie quello che lascia meno spazio inutilizzato, cioè il più piccolo che basta: il buco ${k}.${tie}`;
      break;
    case 'worst':
      why = `Il worst-fit sceglie il più grande${rest > 0 ? ', così l\'avanzo è il più grande possibile' : ''}: il buco ${k}.${tie}`;
      break;
    default: {
      const skipped = scanOrder(free.length, start);
      const before = skipped.slice(0, skipped.indexOf(k)).map(String);
      const passed = before.length === 0 ? ''
        : before.length === 1 ? ` (il buco ${before[0]}, esaminato prima, non basta)`
        : ` (i buchi ${listIt(before)}, esaminati prima, non bastano)`;
      const wrapped = k < start ? ' La ricerca arriva in fondo all\'elenco e riprende dal buco 0.' : '';
      why = `Il primo che basta a partire da lì è il buco ${k}${passed}.${wrapped}`;
    }
  }
  return `${from}${enough}${why} Avanzo: ${free[k]} − ${size} = ${rest}; il buco ${k} resta al suo posto con dimensione ${rest}.`;
}

export function solvePlacement(i: PlacementInstance): PlacementSolution & { steps: Step[] } {
  const { strategy, holes, requests } = i;
  if (!FITS.includes(strategy) || holes.length === 0 || !holes.every(h => isInt(h, 0)) || !requests.every(r => isInt(r, 1)))
    throw new RangeError('istanza non valida: buchi interi >= 0, richieste intere >= 1');

  const solution = run(strategy, holes, requests);
  const free = [...holes];
  let start = 0;
  let allocatedBefore = false;
  const steps: Step[] = requests.map((size, n) => {
    const k = solution.assignments[n]!;
    const text = `${NAMES[strategy]}, richiesta ${n} (dimensione ${size}): ${explain(strategy, free, size, k, start, allocatedBefore)}`;
    const table = [
      ['Buco', 'Libero prima', 'Basta?', 'Libero dopo'],
      ...free.map((f, j) => [
        String(j), String(f), f >= size ? 'sì' : 'no', j === k ? `${f - size} (scelto)` : String(f),
      ]),
    ];
    if (k !== null) {
      free[k] = free[k]! - size;
      start = k;
      allocatedBefore = true;
    }
    return { text, table };
  });

  const placed = solution.assignments.map((k, n) => `${requests[n]} → ${k === null ? '«-»' : `buco ${k}`}`);
  steps.push({
    text: `Riepilogo: ${placed.join(', ')}. Dimensioni finali dei buchi: ${solution.holesAfter.join(', ')}.`,
    table: [
      ['Buco', 'Iniziale', 'Finale'],
      ...holes.map((h, j) => [String(j), String(h), String(solution.holesAfter[j])]),
    ],
  });
  return { ...solution, steps };
}

/** Ciò che è stato scritto, da mostrare accanto al risultato atteso. */
function echo(x: unknown): string {
  if (x === null) return '-';
  if (typeof x === 'string') return normalizeText(x);
  return typeof x === 'number' && Number.isFinite(x) ? String(x) : '';
}

/** `null` o «-» («non entra») è una risposta; un campo lasciato in bianco non lo è. */
function choiceField(field: string, expected: number | null, actual: unknown): FieldResult {
  const actualText = echo(actual);
  const ok = expected === null ? actualText === '-' : actual === expected;
  return { field, expected: expected === null ? '-' : String(expected), actual: actualText, ok };
}

function sizeField(field: string, expected: number, actual: unknown): FieldResult {
  return { field, expected: String(expected), actual: echo(actual), ok: actual === expected };
}

function grade(i: PlacementInstance, answer: PlacementAnswer): FieldResult[] {
  const solution = solvePlacement(i);
  const given = asRecord(answer);
  const check = <T>(name: string, expected: T[], f: (field: string, want: T, actual: unknown) => FieldResult) => {
    const raw = given[name];
    const actual: unknown[] = Array.isArray(raw) ? raw : [];
    return [
      ...expected.map((want, k) => f(`${name}[${k}]`, want, actual[k])),
      ...actual.slice(expected.length).map((x, k) => (
        { field: `${name}[${expected.length + k}]`, expected: '', actual: echo(x), ok: false })),
    ];
  };
  return [
    ...check('assignments', solution.assignments, choiceField),
    ...check('holesAfter', solution.holesAfter, sizeField),
  ];
}

function convention(i: PlacementInstance): string[] {
  const rules: Record<Fit, string> = {
    first: 'First-fit: ogni richiesta va nel primo buco (in ordine di indice) abbastanza grande.',
    best: 'Best-fit: ogni richiesta va nel buco più piccolo fra quelli abbastanza grandi; a parità, indice minore.',
    worst: 'Worst-fit: ogni richiesta va nel buco più grande, se basta; a parità, indice minore.',
    next: 'Next-fit: per la prima richiesta la ricerca parte dal buco 0; poi riparte dal buco dell\'ultima allocazione '
      + '(incluso) e fa il giro. Una richiesta che non entra non sposta il punto di partenza.',
  };
  return [
    rules[i.strategy],
    'Buchi e richieste si numerano da 0; le richieste si servono nell\'ordine dato e nessun processo termina nel frattempo.',
    'Dopo un\'allocazione il buco resta allo stesso indice con la dimensione residua, anche se è 0.',
    'Una richiesta che non entra in nessun buco si indica con «-» (non entra) e si passa alla successiva.',
  ];
}

/** Il next-fit fa il giro quando un'allocazione finisce in un buco che precede quello della precedente. */
function wrapsAround(assignments: (number | null)[]): boolean {
  const used = assignments.filter(k => k !== null);
  return used.some((k, n) => k < (used[n - 1] ?? 0));
}

/** Numero di buchi e di richieste per difficoltà. */
const SIZES: Record<Difficulty, { holes: number; requests: number }> = {
  1: { holes: 4, requests: 3 },
  2: { holes: 5, requests: 4 },
  3: { holes: 6, requests: 5 },
};

function generate(seed: number, d: Difficulty): PlacementInstance {
  const rng = mulberry32(seed);
  const size = SIZES[d];
  const strategy = pick(rng, FITS);
  const unfit = rng() < 0.5; // deciso prima: almeno una richiesta resta fuori
  const wrap = rng() < 0.4; // solo next-fit: a caso il giro capiterebbe di rado
  // multipli di 50: conti semplici, e capitano sia le parità sia i buchi riempiti del tutto
  const draw = (length: number, min: number, max: number) => Array.from({ length }, () => 50 * randInt(rng, min, max));
  // con 3 richieste, di cui una fuori, un next-fit che fa il giro coincide sempre col first-fit: ne servono 4
  const length = strategy === 'next' ? Math.max(size.requests, 4) : size.requests;
  for (;;) {
    const holes = draw(size.holes, 2, 14);
    const requests = draw(length, 1, 12);
    const results = FITS.map(f => run(f, holes, requests).assignments);
    const own = results[FITS.indexOf(strategy)]!;
    if (own.includes(null) !== unfit || own.filter(k => k !== null).length < 2) continue;
    if (strategy === 'next' && wrapsAround(own) !== wrap) continue;
    const keys = results.map(r => r.join());
    // applicare un'altra strategia deve dare un risultato diverso
    if (keys.filter(k => k === own.join()).length === 1 && new Set(keys).size >= 3)
      return { strategy, holes, requests };
  }
}

export const placement: NumericModule<PlacementInstance, PlacementSolution, PlacementAnswer> = {
  id: 'placement',
  chapter: 5,
  generate,
  solve: solvePlacement,
  grade,
  convention,
};
