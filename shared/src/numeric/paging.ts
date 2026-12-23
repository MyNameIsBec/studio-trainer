import { mulberry32, pick, randInt } from '../rng.ts';
import type { Difficulty, FieldResult, NumericModule, Step } from './types.ts';

export type PagingAlgo = 'FIFO' | 'LRU' | 'LFU' | 'NUR' | 'SECOND_CHANCE' | 'CLOCK' | 'OPT';
export const PAGING_ALGOS: readonly PagingAlgo[] = ['FIFO', 'LRU', 'LFU', 'NUR', 'SECOND_CHANCE', 'CLOCK', 'OPT'];

export interface PageRef { page: string; write?: boolean }
export interface PagingInstance { algo: PagingAlgo; frames: number; refs: PageRef[]; nurResetEvery?: number }
export interface PagingRow { ref: string; fault: boolean; evicted: string | null; frames: (string | null)[] }
export interface PagingSolution { rows: PagingRow[]; faults: number }
export interface PagingAnswer { rows: { fault?: boolean; frames?: (string | null)[] }[]; faults?: number }

/** Ciò che serve sapere di una pagina residente; si perde all'espulsione. I riferimenti si contano da 1. */
interface Page { id: string; loadedAt: number; lastUse: number; uses: number; r: 0 | 1; m: 0 | 1 }

const isPositiveInt = (x: number) => Number.isInteger(x) && x >= 1;

/** «A, B e C» */
const listIt = (xs: string[]) => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs.at(-1)}`;

/** Numero del prossimo riferimento a `id` dopo il riferimento `now`; Infinity se non viene più usata. */
function nextUse(refs: PageRef[], id: string, now: number): number {
  const k = refs.findIndex((x, n) => n >= now && x.page === id);
  return k < 0 ? Infinity : k + 1;
}

/** Politiche che scelgono la vittima confrontando un valore: esce la chiave minima. */
function victimKey(algo: PagingAlgo, refs: PageRef[], now: number, p: Page): number {
  if (algo === 'LRU') return p.lastUse;
  if (algo === 'LFU') return p.uses;
  if (algo === 'NUR') return 2 * p.r + p.m;
  if (algo === 'OPT') return -nextUse(refs, p.id, now);
  return p.loadedAt; // FIFO
}

/** Spiegazione della scelta fra le pagine residenti, già ordinate con la vittima in testa. */
function whyVictim(algo: PagingAlgo, refs: PageRef[], now: number, ordered: Page[]): string {
  const [v] = ordered as [Page, ...Page[]];
  const values = (prefix: string, value: (p: Page) => string) =>
    ordered.map((p, k) => `${p.id} ${k === 0 ? prefix : ''}${value(p)}`).join(', ');
  const sameKey = (p: Page) => victimKey(algo, refs, now, p) === victimKey(algo, refs, now, v);
  const tied = ordered.filter(sameKey);
  const others = ordered.filter(p => !sameKey(p)).map(p => p.id);
  /** Perché restano le pagine che non sono in parità con la vittima. */
  const stay = (one: string, many: string) => others.length === 0 ? ''
    : ` ${listIt(others)} ${others.length === 1 ? `resta perché ${one}` : `restano perché ${many}`}.`;
  const tie = tied.length > 1
    ? ` Parità tra ${listIt(tied.map(p => p.id))}: esce ${v.id}, caricata da più tempo (rif. ${v.loadedAt}); `
      + `${listIt(tied.slice(1).map(p => p.id))} ${tied.length === 2 ? 'resta' : 'restano'}.`
    : '';
  const next = (p: Page) => nextUse(refs, p.id, now);
  switch (algo) {
    case 'LRU':
      return `esce ${v.id}, quella non usata da più tempo: ${values('ultimo uso ', p => `al rif. ${p.lastUse}`)}.`
        + stay('è stata usata più di recente', 'sono state usate più di recente');
    case 'LFU':
      return `esce ${v.id}, quella con meno usi da quando è stata caricata `
        + `(usi: ${ordered.map(p => `${p.id}: ${p.uses}`).join(', ')}).${stay('ha più usi', 'hanno più usi')}${tie}`;
    case 'NUR':
      return `esce ${v.id}, che è nella classe (R,M) più bassa: ${values('', p => `(${p.r},${p.m})`)}.`
        + `${stay('è di classe più alta', 'sono di classe più alta')}${tie}`
        + (v.m ? ` ${v.id} ha M = 1: va scritta su disco prima di liberare il frame.` : '');
    case 'OPT':
      return `esce ${v.id}, quella che servirà più tardi (prossimo uso: ${values('', p =>
        next(p) === Infinity ? 'mai più' : `al rif. ${next(p)}`)}).${stay('serve prima', 'servono prima')}${tie}`;
    default:
      return `esce ${v.id}, la pagina in memoria da più tempo: ${values('caricata ', p => `al rif. ${p.loadedAt}`)}.`
        + stay('è arrivata dopo (gli accessi successivi al caricamento non contano)',
          'sono arrivate dopo (gli accessi successivi al caricamento non contano)');
  }
}

export function solvePaging(i: PagingInstance): PagingSolution & { steps: Step[] } {
  const { algo, refs, nurResetEvery } = i;
  if (!isPositiveInt(i.frames) || (nurResetEvery !== undefined && !isPositiveInt(nurResetEvery))
    || !refs.every(x => x.page !== '' && x.page !== '-'))
    throw new RangeError('istanza non valida: frame e reset interi >= 1, pagine non vuote');

  const slots: (Page | null)[] = Array.from({ length: i.frames }, () => null);
  const queue: Page[] = []; // seconda chance: in testa la prossima da esaminare
  let hand = 0; // clock: frame puntato dalla lancetta
  const rows: PagingRow[] = [];
  const steps: Step[] = [];
  const usesBit = algo === 'SECOND_CHANCE' || algo === 'CLOCK' || algo === 'NUR';

  const table = (now: number): string[][] => {
    const columns: Record<PagingAlgo, [string, (p: Page, k: number) => string | number][]> = {
      FIFO: [['Caricata al rif.', p => p.loadedAt]],
      LRU: [['Ultimo uso (rif.)', p => p.lastUse]],
      LFU: [['Usi', p => p.uses], ['Caricata al rif.', p => p.loadedAt]],
      NUR: [['R', p => p.r], ['M', p => p.m], ['Caricata al rif.', p => p.loadedAt]],
      SECOND_CHANCE: [['R', p => p.r], ['Posto in coda', p => queue.indexOf(p) + 1]],
      CLOCK: [['R', p => p.r]],
      OPT: [['Prossimo uso (rif.)', p => {
        const n = nextUse(refs, p.id, now);
        return n === Infinity ? 'mai' : n;
      }], ['Caricata al rif.', p => p.loadedAt]],
    };
    const cols = columns[algo];
    const pointer = (k: number) => algo === 'CLOCK' ? [k === hand ? '←' : ''] : [];
    return [
      ['Frame', 'Pagina', ...cols.map(c => c[0]), ...(algo === 'CLOCK' ? ['Lancetta'] : [])],
      ...slots.map((p, k) => [
        String(k), p?.id ?? '-', ...cols.map(c => p ? String(c[1](p, k)) : '-'), ...pointer(k),
      ]),
    ];
  };

  /** Perché restano le altre pagine, in base a quali sono state esaminate dalla scansione. */
  const whyOthersStay = (victim: Page, spared: Page[]): string[] => {
    const out: string[] = [];
    const fullLap = spared.includes(victim);
    const saved = spared.filter(p => p !== victim).map(p => p.id);
    const unseen = (slots as Page[]).filter(p => p !== victim && !spared.includes(p)).map(p => p.id);
    const one = (xs: string[]) => xs.length === 1;
    if (fullLap) {
      out.push(`Tutte avevano R = 1: dopo un giro completo si torna alla prima esaminata, ${victim.id}, che ora ha R = 0.`);
      if (saved.length) out.push(`${listIt(saved)} ${one(saved) ? 'resta perché il suo' : 'restano perché il loro'} turno viene dopo.`);
    } else {
      if (saved.length) out.push(`${listIt(saved)} ${one(saved)
        ? 'resta perché aveva R = 1 e ha avuto la seconda possibilità.'
        : 'restano perché avevano R = 1 e hanno avuto la seconda possibilità.'}`);
      if (unseen.length) out.push(`${listIt(unseen)} ${one(unseen) ? 'resta' : 'restano'} `
        + 'perché la scansione si ferma prima di arrivarci.');
    }
    return out;
  };

  /** Seconda chance e clock: azzera i bit R finché non trova una pagina con R = 0. */
  const secondChance = (): { victim: Page; why: string } => {
    const log: string[] = [];
    const spared: Page[] = []; // pagine a cui è stato azzerato il bit, nell'ordine
    for (;;) {
      const p = algo === 'CLOCK' ? slots[hand]! : queue[0]!;
      const who = algo === 'CLOCK' ? `Lancetta sul frame ${hand} (${p.id}): R = ${p.r}` : `${p.id} ha R = ${p.r}`;
      if (p.r === 0) {
        log.push(`${who}, non ha più seconde possibilità: esce ${p.id}.`, ...whyOthersStay(p, spared));
        return { victim: p, why: log.join(' ') };
      }
      p.r = 0;
      spared.push(p);
      if (algo === 'CLOCK') {
        hand = (hand + 1) % slots.length;
        log.push(`${who}, seconda possibilità: azzero il bit e la lancetta avanza.`);
      } else {
        queue.push(queue.shift()!);
        log.push(`${who}, seconda possibilità: azzero il bit e ${p.id} va in fondo alla coda.`);
      }
    }
  };

  refs.forEach(({ page, write }, index) => {
    const now = index + 1;
    const hit = slots.find(p => p?.id === page);
    let evicted: string | null = null;
    let text: string;

    if (hit) {
      hit.lastUse = now;
      hit.uses++;
      hit.r = 1;
      if (write) hit.m = 1;
      const effect: Record<PagingAlgo, string> = {
        FIFO: 'La coda FIFO non cambia: conta solo quando è stata caricata.',
        LRU: `${page} diventa la pagina usata più di recente.`,
        LFU: `Il suo contatore di usi sale a ${hit.uses}.`,
        NUR: `R = 1${write ? ' e, trattandosi di una scrittura, M = 1' : `, M resta ${hit.m}`}.`,
        SECOND_CHANCE: 'R = 1; il suo posto in coda non cambia.',
        CLOCK: 'R = 1; la lancetta non si muove.',
        OPT: 'Non c\'è niente da decidere: cambia solo il suo prossimo uso.',
      };
      text = `${page} è già nel frame ${slots.indexOf(hit)}: nessun page fault. ${effect[algo]}`;
    } else {
      let target = slots.indexOf(null);
      let why: string;
      if (target >= 0) {
        why = `C'è un frame libero (il primo è il frame ${target}): nessuna espulsione.`;
      } else {
        let victim: Page;
        if (algo === 'SECOND_CHANCE' || algo === 'CLOCK') {
          ({ victim, why } = secondChance());
          why = `Memoria piena. ${why}`;
        } else {
          const ordered = (slots as Page[]).slice().sort((a, b) =>
            victimKey(algo, refs, now, a) - victimKey(algo, refs, now, b) || a.loadedAt - b.loadedAt);
          victim = ordered[0]!;
          why = `Memoria piena: ${whyVictim(algo, refs, now, ordered)}`;
        }
        target = slots.indexOf(victim);
        evicted = victim.id;
        if (algo === 'SECOND_CHANCE') queue.shift();
        if (algo === 'CLOCK') hand = (target + 1) % slots.length;
      }
      const loaded: Page = { id: page, loadedAt: now, lastUse: now, uses: 1, r: 1, m: write ? 1 : 0 };
      slots[target] = loaded;
      if (algo === 'SECOND_CHANCE') queue.push(loaded);
      const bits = usesBit ? ` con R = 1${algo === 'NUR' ? ` e M = ${loaded.m}` : ''}` : '';
      text = `page fault perché ${page} non è in memoria. ${why} ${page} entra nel frame ${target}${bits}.`;
    }

    rows.push({ ref: page, fault: !hit, evicted, frames: slots.map(p => p?.id ?? null) });

    // il reset avviene a riferimento concluso: la tabella mostra lo stato da cui parte il successivo
    if (algo === 'NUR' && nurResetEvery !== undefined && now % nurResetEvery === 0) {
      for (const p of slots) if (p) p.r = 0;
      text += ` Sono passati ${now} riferimenti (multiplo di ${nurResetEvery}): azzero tutti i bit R`
        + ' (i bit M restano); la tabella mostra lo stato dopo l\'azzeramento.';
    }
    const kind = algo === 'NUR' ? (write ? ' (scrittura)' : ' (lettura)') : '';
    steps.push({ text: `Riferimento ${now}, pagina ${page}${kind}: ${text}`, table: table(now) });
  });

  const faults = rows.filter(r => r.fault).length;
  const initial = rows.filter(r => r.fault && r.evicted === null).length;
  steps.push({
    text: `Totale: ${faults} page fault su ${refs.length} riferimenti, di cui ${initial} per riempire i frame vuoti `
      + `e ${faults - initial} con sostituzione.`,
  });
  return { rows, faults, steps };
}

const yesNo = (b: boolean) => b ? 'sì' : 'no';

function boolField(field: string, expected: boolean, actual: unknown): FieldResult {
  return {
    field, expected: yesNo(expected), actual: typeof actual === 'boolean' ? yesNo(actual) : '',
    ok: actual === expected,
  };
}

function countField(field: string, expected: number, actual: unknown): FieldResult {
  const value = typeof actual === 'number' && Number.isFinite(actual) ? actual : null;
  return { field, expected: String(expected), actual: value === null ? '' : String(value), ok: value === expected };
}

/** Un frame vuoto è `null` o «-»; un campo lasciato in bianco non lo è. */
function cellField(field: string, expected: string | null, actual: unknown): FieldResult {
  const want = expected ?? '-';
  const got = actual === null ? '-' : typeof actual === 'string' ? actual.trim() : '';
  return { field, expected: want, actual: got, ok: got.toUpperCase() === want.toUpperCase() };
}

function grade(i: PagingInstance, answer: PagingAnswer): FieldResult[] {
  const solution = solvePaging(i);
  const out: FieldResult[] = [];
  if (answer.rows !== undefined) {
    solution.rows.forEach((row, k) => {
      // una riga mancante è tutta sbagliata; in una riga presente si valutano solo i campi presenti
      const given = answer.rows[k] ?? { fault: '' as unknown as boolean, frames: [] };
      if (given.fault !== undefined) out.push(boolField(`rows[${k}].fault`, row.fault, given.fault));
      if (given.frames === undefined) return;
      const cells = Array.isArray(given.frames) ? given.frames : [];
      for (let j = 0; j < Math.max(i.frames, cells.length); j++) {
        const field = `rows[${k}].frames[${j}]`;
        const cell = j < cells.length ? cells[j] : '';
        out.push(j < i.frames
          ? cellField(field, row.frames[j]!, cell)
          : { field, expected: '', actual: String(cell ?? '-'), ok: false });
      }
    });
    for (let k = solution.rows.length; k < answer.rows.length; k++)
      out.push({ field: `rows[${k}]`, expected: '', actual: 'riga in più', ok: false });
  }
  if (answer.faults !== undefined) out.push(countField('faults', solution.faults, answer.faults));
  return out;
}

function convention(i: PagingInstance): string[] {
  const oldest = 'A parità si espelle la pagina caricata da più tempo.';
  const rules: Record<PagingAlgo, string[]> = {
    FIFO: ['FIFO: esce la pagina caricata da più tempo; gli accessi successivi al caricamento non contano.'],
    LRU: ['LRU: esce la pagina il cui ultimo riferimento è il più lontano nel passato.'],
    LFU: [
      'LFU: esce la pagina con meno riferimenti da quando è stata caricata (il caricamento vale 1).',
      'All\'espulsione il contatore si azzera: se la pagina ritorna riparte da 1.',
      oldest,
    ],
    NUR: [
      'NUR: ogni pagina ha i bit R (referenziata) e M (modificata). R = 1 al caricamento e a ogni accesso; '
        + 'M = 1 dopo una scrittura, anche quella che causa il caricamento, e resta finché la pagina è in memoria.',
      'Esce una pagina della classe (R,M) più bassa, nell\'ordine (0,0) < (0,1) < (1,0) < (1,1).',
      i.nurResetEvery === undefined
        ? 'In questo esercizio i bit R non vengono mai azzerati.'
        : `Dopo ogni ${i.nurResetEvery} riferimenti tutti i bit R vengono azzerati (dopo aver servito l'ultimo del gruppo).`,
      oldest,
    ],
    SECOND_CHANCE: [
      'Seconda chance: coda FIFO con bit di riferimento R = 1 al caricamento e a ogni accesso.',
      'Si esamina la pagina in testa: con R = 1 il bit viene azzerato e la pagina va in fondo alla coda; con R = 0 esce.',
      'Dà sempre gli stessi risultati dell\'algoritmo dell\'orologio.',
    ],
    CLOCK: [
      'Orologio (clock): i frame formano una lista circolare; R = 1 al caricamento e a ogni accesso.',
      'La lancetta parte dal frame 0 e non si muove negli accessi senza fault né quando si riempie un frame libero.',
      'Al fault con memoria piena: con R = 1 azzera il bit e avanza, con R = 0 sostituisce la pagina e passa al frame successivo.',
      'Dà sempre gli stessi risultati dell\'algoritmo della seconda chance.',
    ],
    OPT: [
      'OPT (ottimale): esce la pagina che sarà riusata più lontano nel futuro; una mai più usata conta come infinitamente lontana.',
      oldest,
    ],
  };
  return [
    ...rules[i.algo],
    'Ogni pagina occupa un posto fisso: si riempiono i frame 0, 1, 2… e la pagina nuova prende il frame di quella espulsa. '
      + 'Attenzione: le tabelle delle note e delle slide elencano invece le pagine dalla più recente alla più vecchia.',
    'I frame partono vuoti e i caricamenti iniziali contano come page fault.',
    'Un frame vuoto si indica con «-».',
  ];
}

/** Riferimenti casuali alle prime `pages` pagine di `names`, mai la stessa due volte di fila. */
function randomRefs(rng: () => number, length: number, pages: number, names = '1234567'): string[] {
  const out: string[] = [];
  while (out.length < length) {
    const p = names[randInt(rng, 0, pages - 1)]!;
    if (p !== out.at(-1)) out.push(p);
  }
  return out;
}

const SIZES: Record<Difficulty, { frames: number[]; refs: number; pages: number }> = {
  1: { frames: [3], refs: 10, pages: 5 },
  2: { frames: [3, 4], refs: 14, pages: 6 },
  3: { frames: [4], refs: 18, pages: 7 },
};

function generate(seed: number, d: Difficulty): PagingInstance {
  const rng = mulberry32(seed);
  const size = SIZES[d];
  const algo = pick(rng, PAGING_ALGOS);
  const frames = pick(rng, size.frames);
  const nurResetEvery = randInt(rng, 3, 5); // sempre presente: chi chiama può cambiare algo
  for (;;) {
    const refs: PageRef[] = randomRefs(rng, size.refs, size.pages, 'ABCDEFG')
      .map(page => algo === 'NUR' && rng() < 0.3 ? { page, write: true } : { page });
    const instance = { algo, frames, refs, nurResetEvery };
    // con qualunque politica: almeno un hit e almeno una sostituzione
    const useful = PAGING_ALGOS.every(a => {
      const { rows } = solvePaging({ ...instance, algo: a });
      return rows.some(r => !r.fault) && rows.some(r => r.evicted !== null);
    });
    if (useful && (algo !== 'NUR' || refs.some(r => r.write))) return instance;
  }
}

export const paging: NumericModule<PagingInstance, PagingSolution, PagingAnswer> = {
  id: 'paging',
  chapter: 7,
  generate,
  solve: solvePaging,
  grade,
  convention,
};

// ---- anomalia di Belady ----

export interface BeladyInstance { refs: string[]; small: number; large: number }

const CLASSIC_BELADY = ['1', '2', '3', '4', '1', '2', '5', '1', '2', '3', '4', '5'];
const BELADY_ATTEMPTS = 10_000;
/**
 * La lunghezza è estratta prima di decidere l'esito, così non lo rivela. Sotto i 16 riferimenti le
 * sequenze anomale su 5 pagine sono troppo rare (a 12 c'è solo quella classica).
 */
const BELADY_LENGTH = { min: 16, max: 18 };

/** Solo il conteggio dei fault FIFO, senza passaggi: serve per provare migliaia di sequenze. */
function fifoFaults(refs: string[], frames: number): number {
  const queue: string[] = [];
  let faults = 0;
  for (const p of refs) {
    if (queue.includes(p)) continue;
    faults++;
    queue.push(p);
    if (queue.length > frames) queue.shift();
  }
  return faults;
}

/**
 * Sequenza sicura se la ricerca fallisce (circa l'1% dei casi con anomalia; senza, non succede in pratica).
 * Con anomalia: la classica, allungata con riferimenti a 3, 4, 5, che a quel punto sono in memoria
 * in entrambi i casi. Senza: 1…5 in ciclo, dove FIFO sbaglia sempre con 3 e con 4 frame.
 */
function beladyFallback(anomaly: boolean, length: number): string[] {
  if (!anomaly) return Array.from({ length }, (_, k) => String(k % 5 + 1));
  const padding = Array.from({ length: length - CLASSIC_BELADY.length }, (_, k) => String(k % 3 + 3));
  return [...CLASSIC_BELADY, ...padding];
}

/** Il seed decide se l'anomalia c'è (circa metà e metà). */
export function generateBelady(seed: number): BeladyInstance {
  const rng = mulberry32(seed);
  const small = 3, large = 4;
  const length = randInt(rng, BELADY_LENGTH.min, BELADY_LENGTH.max);
  const anomaly = rng() < 0.5;
  // senza anomalia: di quanti fault la memoria grande fa meglio (0 = pareggio)
  const gap = pick(rng, [0, 1, 1, 2]);
  for (let n = 0; n < BELADY_ATTEMPTS; n++) {
    const refs = randomRefs(rng, length, 5);
    if (new Set(refs).size < 5) continue;
    const gain = fifoFaults(refs, small) - fifoFaults(refs, large);
    if (anomaly ? gain < 0 : gain === gap) return { refs, small, large };
  }
  return { refs: beladyFallback(anomaly, length), small, large };
}

export interface BeladySolution { faultsSmall: number; faultsLarge: number; anomaly: boolean }

/** Primo riferimento dopo il quale una pagina residente con pochi frame manca con più frame. */
function firstNotIncluded(small: PagingRow[], large: PagingRow[]): { ref: number; page: string } | null {
  for (let k = 0; k < small.length; k++) {
    const page = small[k]!.frames.find(p => p !== null && !large[k]!.frames.includes(p));
    if (page) return { ref: k + 1, page };
  }
  return null;
}

export function solveBelady(i: BeladyInstance): BeladySolution & { steps: Step[] } {
  const run = (frames: number) =>
    solvePaging({ algo: 'FIFO', frames, refs: i.refs.map(page => ({ page })) });
  const small = run(i.small);
  const large = run(i.large);
  const anomaly = large.faults > small.faults;

  const trace = (frames: number, s: PagingSolution): Step => ({
    text: `FIFO con ${frames} frame: ${s.faults} page fault.`,
    table: [
      ['Rif.', 'Pagina', ...Array.from({ length: frames }, (_, k) => `Frame ${k}`), 'Fault', 'Esce'],
      ...s.rows.map((r, k) => [
        String(k + 1), r.ref, ...r.frames.map(p => p ?? '-'), r.fault ? 'sì' : 'no', r.evicted ?? '-',
      ]),
    ],
  });

  const compared = large.faults === small.faults ? 'lo stesso numero di fault'
    : anomaly ? 'strettamente più fault' : 'meno fault';
  const verdict = anomaly ? 'c\'è l\'anomalia di Belady'
    : 'non c\'è l\'anomalia di Belady, che richiede strettamente più fault con più frame';
  const out = firstNotIncluded(small.rows, large.rows);
  const stack = `FIFO non è un algoritmo a pila: non garantisce che le pagine residenti con ${i.small} frame `
    + `siano sempre fra quelle residenti con ${i.large}`;
  const why = out
    ? `${stack}. Qui, per esempio, dopo il riferimento ${out.ref} con ${i.small} frame c'è la pagina ${out.page}, `
      + `che con ${i.large} frame manca: per questo aggiungere memoria non assicura meno fault. `
      + (anomaly ? 'In questa sequenza il risultato è che ne aumentano.' : 'In questa sequenza però non ne aumentano.')
    : `${stack}. In questa sequenza l'inclusione vale a ogni passo, quindi la memoria più grande non può `
      + 'fare più fault; non è così per tutte le sequenze.';

  return {
    faultsSmall: small.faults,
    faultsLarge: large.faults,
    anomaly,
    steps: [
      trace(i.small, small),
      trace(i.large, large),
      {
        text: `Confronto: con ${i.small} frame ${small.faults} page fault, con ${i.large} frame ${large.faults}. `
          + `Con più memoria si ha ${compared}: ${verdict}. ${why}`,
      },
    ],
  };
}

/** Regole da mostrare nella traccia: dipendono solo dal numero di frame, mai dall'esito. */
export function conventionBelady(i: BeladyInstance): string[] {
  return [
    ...convention({ algo: 'FIFO', frames: i.small, refs: [] }),
    `Si confronta la stessa sequenza con ${i.small} e con ${i.large} frame. C'è l'anomalia di Belady solo se `
      + `con ${i.large} frame i fault sono strettamente di più che con ${i.small}.`,
  ];
}

export function gradeBelady(
  i: BeladyInstance, a: { faultsSmall: number; faultsLarge: number; anomaly: boolean },
): FieldResult[] {
  const { faultsSmall, faultsLarge, anomaly } = solveBelady(i);
  const out: FieldResult[] = [];
  if (a.faultsSmall !== undefined) out.push(countField('faultsSmall', faultsSmall, a.faultsSmall));
  if (a.faultsLarge !== undefined) out.push(countField('faultsLarge', faultsLarge, a.faultsLarge));
  if (a.anomaly !== undefined) out.push(boolField('anomaly', anomaly, a.anomaly));
  return out;
}
