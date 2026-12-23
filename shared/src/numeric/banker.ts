import { mulberry32, randInt } from '../rng.ts';
import { asRecord } from './types.ts';
import type { Difficulty, FieldResult, NumericModule, Step } from './types.ts';

export interface BankerSingle {
  mode: 'single';
  t: number;
  procs: { id: string; max: number; loan: number }[];
  request?: { proc: string; amount: number };
}
export interface BankerMulti {
  mode: 'multi';
  available: number[];
  max: number[][];
  allocation: number[][];
  request?: { proc: number; vector: number[] };
}
export type BankerInstance = BankerSingle | BankerMulti;
/** `available`, `claims`, `safe` e `sequence` descrivono lo stato dato, prima dell'eventuale richiesta. */
export interface BankerSolution {
  available: number | number[];
  claims: number[] | number[][];
  safe: boolean;
  sequence: string[] | null;
  requestGranted?: boolean;
}
export interface BankerAnswer {
  available?: number | number[];
  claims?: number[] | number[][];
  safe?: boolean;
  /** Per uno stato unsafe la risposta giusta è vuota: `null` o `[]`. */
  sequence?: string[] | null;
  requestGranted?: boolean;
}

/** Forma comune ai due modelli: la risorsa singola è un vettore di una componente. */
interface State { ids: string[]; available: number[]; max: number[][]; loan: number[][] }
interface Request { proc: number; vector: number[] }

const RESOURCES = 'ABCDEFG';

const isCount = (x: unknown) => typeof x === 'number' && Number.isInteger(x) && x >= 0;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const add = (a: number[], b: number[]) => a.map((x, j) => x + b[j]!);
const sub = (a: number[], b: number[]) => a.map((x, j) => x - b[j]!);
const fits = (a: number[], b: number[]) => a.every((x, j) => x <= b[j]!);
const claimsOf = (s: State) => s.max.map((m, k) => sub(m, s.loan[k]!));
/** «3» oppure «(3, 3, 2)» */
const show = (v: number[]) => v.length === 1 ? String(v[0]) : `(${v.join(', ')})`;

function invalid(why: string): never {
  throw new RangeError(`istanza non valida: ${why}`);
}

function stateOf(i: BankerInstance): { state: State; request: Request | null } {
  let state: State;
  let request: Request | null = null;
  if (i.mode === 'single') {
    const ids = i.procs.map(p => p.id);
    if (!ids.every(id => id !== '') || new Set(ids).size !== ids.length) invalid('nomi dei processi distinti');
    if (!isCount(i.t) || !i.procs.every(p => isCount(p.max) && isCount(p.loan))) invalid('interi >= 0');
    state = {
      ids, available: [i.t - sum(i.procs.map(p => p.loan))],
      max: i.procs.map(p => [p.max]), loan: i.procs.map(p => [p.loan]),
    };
    if (i.request) request = { proc: ids.indexOf(i.request.proc), vector: [i.request.amount] };
  } else {
    const m = i.available.length;
    const row = (r: number[]) => r.length === m && r.every(isCount);
    if (m === 0 || m > RESOURCES.length || !row(i.available) || i.max.length !== i.allocation.length
      || !i.max.every(row) || !i.allocation.every(row)) invalid('vettori di interi >= 0, tutti della stessa lunghezza');
    state = { ids: i.max.map((_, k) => `P${k}`), available: i.available, max: i.max, loan: i.allocation };
    if (i.request) request = { proc: i.request.proc, vector: i.request.vector };
  }
  if (state.ids.length === 0) invalid('nessun processo');
  if (!state.available.every(x => x >= 0)) invalid('prestiti oltre il totale');
  const total = state.loan.reduce(add, state.available);
  if (!state.max.every((m, k) => fits(state.loan[k]!, m) && fits(m, total))) invalid('serve loan <= max <= totale');
  if (request && (state.ids[request.proc] === undefined || request.vector.length !== total.length
    || !request.vector.every(isCount))) invalid('richiesta');
  // il banchiere concede solo verso stati safe: una richiesta non può partire da uno stato unsafe
  if (request && safety(state).stuck.length > 0) invalid('richiesta con lo stato di partenza unsafe');
  return { state, request };
}

interface Round { able: number[]; unable: number[]; chosen: number; before: number[]; after: number[] }

/** Algoritmo di sicurezza: a ogni passo fa finire il processo idoneo di indice minore. */
function safety(s: State): { rounds: Round[]; order: number[]; stuck: number[]; work: number[] } {
  const claims = claimsOf(s);
  let work = s.available;
  let left = s.ids.map((_, k) => k);
  const rounds: Round[] = [];
  for (;;) {
    const able = left.filter(k => fits(claims[k]!, work));
    const chosen = able[0];
    if (chosen === undefined) return { rounds, order: rounds.map(r => r.chosen), stuck: left, work };
    const after = add(work, s.loan[chosen]!);
    rounds.push({ able, unable: left.filter(k => !able.includes(k)), chosen, before: work, after });
    work = after;
    left = left.filter(k => k !== chosen);
  }
}

function safeOrder(s: State, order: number[]): boolean {
  if (order.length !== s.ids.length || new Set(order).size !== order.length) return false;
  const claims = claimsOf(s);
  let work = s.available;
  return order.every(k => {
    if (claims[k] === undefined || !fits(claims[k], work)) return false;
    work = add(work, s.loan[k]!);
    return true;
  });
}

export function isSafeSequence(i: BankerInstance, seq: string[]): boolean {
  const { state } = stateOf(i);
  // Array.from: un buco diventa undefined, che `map` ed `every` altrimenti salterebbero
  return safeOrder(state, Array.from(seq, id => state.ids.indexOf(id)));
}

/** «P1 (claim 3 > 2)»; con più risorse indica anche le componenti che non bastano. */
function compare(s: State, k: number, work: number[]): string {
  const claim = claimsOf(s)[k]!;
  if (fits(claim, work)) return `${s.ids[k]} (claim ${show(claim)} ≤ ${show(work)})`;
  const missing = claim.length === 1 ? ''
    : ` in ${claim.flatMap((c, j) => c > work[j]! ? [RESOURCES[j]] : []).join(', ')}`;
  return `${s.ids[k]} (claim ${show(claim)} > ${show(work)}${missing})`;
}

function table(s: State): string[][] {
  const claims = claimsOf(s);
  return [
    ['Processo', 'max', 'loan', 'claim'],
    ...s.ids.map((id, k) => [id, show(s.max[k]!), show(s.loan[k]!), show(claims[k]!)]),
  ];
}

/** I passaggi della verifica di sicurezza di uno stato, fino al verdetto. */
function safetySteps(s: State, prefix: string): Step[] {
  const { rounds, order, stuck, work } = safety(s);
  const claims = claimsOf(s);
  const list = (ks: number[], a: number[]) => ks.map(k => compare(s, k, a)).join(', ');
  const steps: Step[] = rounds.map(({ able, unable, chosen, before, after }) => {
    const id = s.ids[chosen]!;
    return {
      text: `${prefix}Disponibili a = ${show(before)}. Possono finire ora: ${list(able, before)}.`
        + (unable.length ? ` Non possono, perché il claim supera i disponibili: ${list(unable, before)}.` : '')
        + (able.length > 1 ? ` Ne basta uno: prendo ${id}, il primo (anche un altro andrebbe bene).` : ` Tocca a ${id}.`)
        + ` Nel caso peggiore ${id} chiede tutto il claim, ${show(claims[chosen]!)}: lo riceve, termina e restituisce `
        + `max = ${show(s.max[chosen]!)}. Il claim era appena uscito dai disponibili, quindi al netto rientra il suo `
        + `prestito (loan = ${show(s.loan[chosen]!)}): a = ${show(before)} + ${show(s.loan[chosen]!)} = ${show(after)}.`,
    };
  });
  if (stuck.length === 0) {
    steps.push({
      text: `${prefix}Tutti i processi possono finire, uno dopo l'altro: lo stato è safe. Sequenza sicura: `
        + `${order.map(k => s.ids[k]).join(', ')} (vale qualunque altra sequenza sicura). `
        + `Alla fine tutte le risorse sono di nuovo disponibili: a = ${show(work)}.`,
    });
  } else {
    steps.push({
      text: `${prefix}Con a = ${show(work)}, nel caso peggiore (tutti chiedono l'intero claim) nessuno dei processi `
        + `rimasti può ricevere quanto gli manca: ${list(stuck, work)}. `
        + (rounds.length === 0
          ? 'Nessuno può finire per primo, quindi in qualunque ordine non si riesce nemmeno a cominciare. '
          : 'Cambiare ordine non aiuta: chi finisce fa solo crescere i disponibili, e tutti quelli che potevano '
            + 'finire sono già stati fatti finire. ')
        + `Quindi nel caso peggiore, in qualunque ordine, ${stuck.map(k => s.ids[k]).join(', ')} non possono finire. `
        + 'Non esiste una sequenza sicura: lo stato è unsafe. '
        + 'Attenzione: unsafe non significa deadlock già avvenuto (i processi potrebbero non chiedere tutto il claim, '
        + 'o restituire risorse prima di finire), ma il SO non può più garantire che si eviti.',
    });
  }
  return steps;
}

/** I tre controlli del banchiere su una richiesta; si ferma al primo che fallisce. */
function judgeRequest(s: State, { proc, vector }: Request): { granted: boolean; steps: Step[] } {
  const id = s.ids[proc]!;
  const single = vector.length === 1;
  const claim = claimsOf(s)[proc]!;
  const amount = show(vector);
  const each = single ? '' : ' (in ogni componente)';
  const steps: Step[] = [{
    text: `Richiesta: ${id} chiede ${amount}. La si concede solo se supera tre controlli, nell'ordine.`,
  }];
  const deny = (text: string) => {
    steps.push({ text });
    return { granted: false, steps };
  };

  if (!fits(vector, claim)) {
    return deny(`Controllo 1, richiesta ≤ claim: no, ${amount} > claim ${show(claim)}${each && ' in almeno una componente'}. `
      + `${id} chiede più di quanto aveva dichiarato con max: la richiesta è respinta come errore, `
      + 'senza altri controlli e senza simulare nulla.');
  }
  steps.push({ text: `Controllo 1, richiesta ≤ claim: sì, ${amount} ≤ claim ${show(claim)}${each}.` });

  if (!fits(vector, s.available)) {
    return deny(`Controllo 2, richiesta ≤ disponibili: no, ${amount} > a = ${show(s.available)}`
      + `${each && ' in almeno una componente'}. Le risorse non ci sono: ${id} deve attendere, `
      + 'la richiesta ora non è concessa e non c\'è nessuno stato da simulare.');
  }
  steps.push({ text: `Controllo 2, richiesta ≤ disponibili: sì, ${amount} ≤ a = ${show(s.available)}${each}.` });

  const after: State = {
    ...s,
    available: sub(s.available, vector),
    loan: s.loan.map((l, k) => k === proc ? add(l, vector) : l),
  };
  steps.push({
    text: `Controllo 3, lo stato che ne risulta è safe? Fingo di concedere: a = ${show(s.available)} − ${amount} = `
      + `${show(after.available)}, il loan di ${id} sale a ${show(after.loan[proc]!)} e il suo claim scende a `
      + `${show(claimsOf(after)[proc]!)}. Poi applico a questo stato la verifica di sicurezza.`,
    table: table(after),
  });
  steps.push(...safetySteps(after, 'Stato simulato. '));
  const granted = safety(after).stuck.length === 0;
  steps.push({
    text: granted
      ? `Lo stato simulato è safe: la richiesta di ${id} è concessa.`
      : `Lo stato simulato è unsafe: la richiesta di ${id} va negata (${id} attende), `
        + 'anche se le risorse chieste in questo momento ci sono.',
  });
  return { granted, steps };
}

export function solveBanker(i: BankerInstance): BankerSolution & { steps: Step[] } {
  const { state: s, request } = stateOf(i);
  const claims = claimsOf(s);
  const { order, stuck } = safety(s);
  const safe = stuck.length === 0;

  const loans = s.loan.map(show).join(' + ');
  const steps: Step[] = [{
    text: (i.mode === 'single'
      ? `Disponibili: a = t − Σloan = ${i.t} − (${loans}) = ${show(s.available)}. `
      : `Disponibili: a = ${show(s.available)} (dati, nell'ordine ${RESOURCES.slice(0, s.available.length).split('').join(', ')}). `)
      + 'Per ogni processo claim = max − loan: è quanto può ancora chiedere prima di finire.',
    table: table(s),
  }, ...safetySteps(s, '')];

  const solution: BankerSolution & { steps: Step[] } = {
    available: i.mode === 'single' ? s.available[0]! : [...s.available],
    claims: i.mode === 'single' ? claims.map(c => c[0]!) : claims,
    safe,
    sequence: safe ? order.map(k => s.ids[k]!) : null,
    steps,
  };
  if (request) {
    const verdict = judgeRequest(s, request);
    solution.requestGranted = verdict.granted;
    steps.push(...verdict.steps);
  }
  return solution;
}

/**
 * I campi che l'esercizio chiede, nell'ordine di `grade`: con una richiesta lo stato mostrato è dichiarato
 * safe (le istanze con richiesta partono da uno stato safe), quindi `safe` non si chiede.
 */
export function bankerFields(i: BankerInstance): (keyof BankerAnswer)[] {
  return i.request ? ['available', 'claims', 'sequence', 'requestGranted'] : ['available', 'claims', 'safe', 'sequence'];
}

const yesNo = (b: boolean) => b ? 'sì' : 'no';

function boolField(field: string, expected: boolean, actual: unknown): FieldResult {
  return {
    field, expected: yesNo(expected), actual: typeof actual === 'boolean' ? yesNo(actual) : '',
    ok: actual === expected,
  };
}

/** `expected` assente: cella che nella soluzione non esiste. */
function countField(field: string, expected: number | undefined, actual: unknown): FieldResult {
  const value = typeof actual === 'number' && Number.isFinite(actual) ? actual : null;
  return {
    field, expected: expected === undefined ? '' : String(expected), actual: value === null ? '' : String(value),
    ok: expected !== undefined && value === expected,
  };
}

/** Una cella per componente attesa, più una (errata) per ogni componente in più. */
function vectorFields(field: string, expected: number[], actual: unknown): FieldResult[] {
  const cells: unknown[] = Array.isArray(actual) ? actual : [];
  return Array.from({ length: Math.max(expected.length, cells.length) },
    (_, j) => countField(`${field}[${j}]`, expected[j], cells[j]));
}

/** Stato safe: qualunque sequenza sicura. Stato unsafe: nessuna, cioè `null` o `[]`. */
function sequenceField(s: State, reference: string[] | null, actual: unknown): FieldResult {
  const none = 'vuota';
  const cells: unknown[] | null = Array.isArray(actual) ? Array.from(actual) : null; // senza buchi
  const names: string[] | null = cells?.every(x => typeof x === 'string') ? cells.map(x => x.trim()) : null;
  const empty = actual === null || names?.length === 0;
  const ids = s.ids.map(id => id.toUpperCase());
  return {
    field: 'sequence',
    expected: reference?.join(', ') ?? none,
    actual: empty ? none : names?.join(', ') ?? '',
    ok: reference === null ? empty : names !== null && safeOrder(s, names.map(n => ids.indexOf(n.toUpperCase()))),
  };
}

function grade(i: BankerInstance, answer: BankerAnswer): FieldResult[] {
  const solution = solveBanker(i);
  const { state } = stateOf(i);
  const given = asRecord(answer);
  const out: FieldResult[] = [];

  if (typeof solution.available === 'number') {
    out.push(countField('available', solution.available, given.available));
  } else out.push(...vectorFields('available', solution.available, given.available));

  const claims: unknown[] = Array.isArray(given.claims) ? given.claims : [];
  for (let k = 0; k < Math.max(solution.claims.length, claims.length); k++) {
    const expected = solution.claims[k];
    if (i.mode === 'single') out.push(countField(`claims[${k}]`, expected as number | undefined, claims[k]));
    else if (expected === undefined) out.push({ field: `claims[${k}]`, expected: '', actual: 'riga in più', ok: false });
    else out.push(...vectorFields(`claims[${k}]`, expected as number[], claims[k]));
  }

  if (bankerFields(i).includes('safe')) out.push(boolField('safe', solution.safe, given.safe));
  out.push(sequenceField(state, solution.sequence, given.sequence));
  if (solution.requestGranted !== undefined)
    out.push(boolField('requestGranted', solution.requestGranted, given.requestGranted));
  return out;
}

function convention(i: BankerInstance): string[] {
  // con una richiesta si dichiara lo stato safe: prima si controlla che lo sia davvero
  if (i.request) stateOf(i);
  const model = i.mode === 'single'
    ? [
      'Banchiere con un solo tipo di risorsa: t unità identiche. max = richiesta massima dichiarata dal processo, '
        + 'loan = unità che ha già in prestito.',
      'claim = max − loan è quanto può ancora chiedere; disponibili a = t − Σloan.',
    ]
    : [
      'Banchiere con più tipi di risorsa (A, B, C): ogni vettore li elenca in quest\'ordine. '
        + 'La matrice allocation è il loan; i disponibili (Available) sono dati.',
      'claim (Need) = max − loan. Un vettore è ≤ di un altro solo se lo è in ogni componente.',
    ];
  const sequence = 'La sequenza sicura elenca tutti i processi, ciascuno una volta: vale qualunque sequenza sicura.';
  return [
    ...model,
    'Un processo può finire se il suo claim è ≤ dei disponibili; finendo restituisce tutto ciò che ha, '
      + 'e i disponibili crescono del suo loan.',
    'Lo stato è safe se esiste una sequenza sicura, cioè un ordine in cui tutti i processi possono finire; '
      + 'altrimenti è unsafe, che non vuol dire deadlock.',
    ...(i.request
      ? [
        'Lo stato mostrato è safe.',
        sequence,
        'Disponibili, claim e sequenza si riferiscono allo stato mostrato, PRIMA della richiesta.',
        'La richiesta si concede solo se è ≤ claim, è ≤ disponibili e lo stato che ne risulta è safe.',
      ]
      : [`${sequence} Se lo stato è unsafe la sequenza va lasciata vuota.`]),
  ];
}

// ---- generatore ----

/** L'esito che l'istanza deve avere, deciso dal seed prima di cercarla. */
type Target =
  | { kind: 'state'; safe: boolean; partial: boolean }
  /** `hard`: concessa a un processo il cui claim supera i disponibili. */
  | { kind: 'request'; outcome: 'granted' | 'unsafe' | 'claim' | 'available'; hard: boolean };

/** Quota di esercizi con richiesta: partono tutti da uno stato safe. */
const REQUEST_RATE = 0.3;
/** Quota di stati safe fra quelli senza richiesta, gli unici in cui `safe` è chiesto. */
const SAFE_RATE = 0.4;

function drawTarget(rng: () => number): Target {
  if (rng() >= REQUEST_RATE) return { kind: 'state', safe: rng() < SAFE_RATE, partial: rng() < 0.5 };
  const x = rng();
  const outcome = x < 0.5 ? 'granted' : x < 0.84 ? 'unsafe' : x < 0.92 ? 'claim' : 'available';
  return { kind: 'request', outcome, hard: rng() < 0.6 };
}

/** Stato casuale con una risorsa: poche unità libere, le altre sparse in prestito. */
function randomSingle(rng: () => number, d: Difficulty): State {
  const n = d === 1 ? 3 : 4;
  const t = d === 1 ? randInt(rng, 10, 12) : randInt(rng, 12, 18);
  const available = randInt(rng, 1, 3);
  const loans = Array.from({ length: n }, () => 0);
  for (let u = available; u < t; u++) loans[randInt(rng, 0, n - 1)]!++;
  const maxClaim = Math.ceil(t / 2);
  return {
    ids: loans.map((_, k) => `P${k + 1}`),
    available: [available],
    loan: loans.map(l => [l]),
    max: loans.map(l => [l + randInt(rng, 1, Math.max(1, Math.min(maxClaim, t - l)))]),
  };
}

function randomMulti(rng: () => number): State {
  const n = randInt(rng, 4, 5);
  const vec = (max: number) => Array.from({ length: 3 }, () => randInt(rng, 0, max));
  const available = vec(3);
  const loan = Array.from({ length: n }, () => vec(3));
  const total = loan.reduce(add, available);
  const max = loan.map(row => row.map((x, j) => x + randInt(rng, 0, Math.min(5, total[j]! - x))));
  return { ids: loan.map((_, k) => `P${k}`), available, loan, max };
}

/** Una richiesta non nulla che rispetta (o viola, in una componente) i limiti voluti; null se impossibile. */
function randomRequest(rng: () => number, s: State, outcome: (Target & { kind: 'request' })['outcome']): Request | null {
  const proc = randInt(rng, 0, s.ids.length - 1);
  const claim = claimsOf(s)[proc]!;
  const vector = claim.map((c, j) => randInt(rng, 0, Math.min(c, s.available[j]!)));
  if (outcome === 'claim' || outcome === 'available') {
    // si viola solo il limite voluto: l'altro resta rispettato
    const [broken, kept] = outcome === 'claim' ? [claim, s.available] : [s.available, claim];
    const where = broken.flatMap((x, j) => x < kept[j]! ? [j] : []);
    if (where.length === 0) return null;
    const j = where[randInt(rng, 0, where.length - 1)]!;
    vector[j] = randInt(rng, broken[j]! + 1, kept[j]!);
  }
  return vector.some(x => x > 0) ? { proc, vector } : null;
}

/** La richiesta che dà allo stato l'esito voluto, se lo stato ne permette una. */
function matchTarget(rng: () => number, s: State, target: Target): { request: Request | null } | null {
  const { rounds, stuck } = safety(s);
  const safe = stuck.length === 0;
  // ogni processo deve avere ancora qualcosa da chiedere
  if (claimsOf(s).some(c => c.every(x => x === 0))) return null;
  // negli stati safe almeno un processo non deve poter finire subito
  if (safe && claimsOf(s).every(c => fits(c, s.available))) return null;
  if (target.kind === 'state') {
    if (safe !== target.safe || (!safe && (rounds.length > 0) !== target.partial)) return null;
    return { request: null };
  }
  if (!safe) return null;
  const request = randomRequest(rng, s, target.outcome);
  if (!request) return null;
  if (target.outcome === 'granted' || target.outcome === 'unsafe') {
    if (judgeRequest(s, request).granted !== (target.outcome === 'granted')) return null;
    if (target.outcome === 'granted' && fits(claimsOf(s)[request.proc]!, s.available) === target.hard) return null;
  }
  return { request };
}

function toInstance(s: State, d: Difficulty, request: Request | null): BankerInstance {
  if (d === 3) {
    const instance: BankerMulti = { mode: 'multi', available: s.available, max: s.max, allocation: s.loan };
    return request ? { ...instance, request } : instance;
  }
  const instance: BankerSingle = {
    mode: 'single',
    t: s.available[0]! + sum(s.loan.map(l => l[0]!)),
    procs: s.ids.map((id, k) => ({ id, max: s.max[k]![0]!, loan: s.loan[k]![0]! })),
  };
  return request ? { ...instance, request: { proc: s.ids[request.proc]!, amount: request.vector[0]! } } : instance;
}

function generate(seed: number, d: Difficulty): BankerInstance {
  // la difficoltà entra nel seed: lo stesso seed non dà lo stesso esito a ogni livello
  const rng = mulberry32(seed * 3 + d);
  const target = drawTarget(rng);
  for (;;) {
    const state = d === 3 ? randomMulti(rng) : randomSingle(rng, d);
    const found = matchTarget(rng, state, target);
    if (found) return toInstance(state, d, found.request);
  }
}

export const banker: NumericModule<BankerInstance, BankerSolution, BankerAnswer> = {
  id: 'banker',
  chapter: 10,
  generate,
  solve: solveBanker,
  grade,
  convention,
};
