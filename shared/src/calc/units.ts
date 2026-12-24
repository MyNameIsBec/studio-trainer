/** Unità di misura: dal testo a fattore e dimensioni nel SI, con prefissi e forme equivalenti. */

/** Esponenti di kg, m, s, A, K. */
export type Dimension = readonly [number, number, number, number, number];

export interface Unit {
  /** Valore in SI = valore × factor + offset. */
  factor: number;
  dim: Dimension;
  /** Solo per i gradi Celsius scritti da soli. */
  offset: number;
}

const NONE: Dimension = [0, 0, 0, 0, 0];

/** 1 eV con il valore di `e` usato nelle note. */
const EV = 1.6e-19;

type Entry = readonly [factor: number, dim: Dimension];

const N: Dimension = [1, 1, -2, 0, 0];
const J: Dimension = [1, 2, -2, 0, 0];
const W: Dimension = [1, 2, -3, 0, 0];
const C: Dimension = [0, 0, 1, 1, 0];
const V: Dimension = [1, 2, -3, -1, 0];
const OHM: Dimension = [1, 2, -3, -2, 0];
const F: Dimension = [-1, -2, 4, 2, 0];
const T: Dimension = [1, 0, -2, -1, 0];
const WB: Dimension = [1, 2, -2, -1, 0];
const H: Dimension = [1, 2, -2, -2, 0];
const M: Dimension = [0, 1, 0, 0, 0];
const S: Dimension = [0, 0, 1, 0, 0];
const A: Dimension = [0, 0, 0, 1, 0];
const KELVIN: Dimension = [0, 0, 0, 0, 1];

/** Unità che accettano un prefisso. */
const PREFIXABLE: Record<string, Entry> = {
  g: [1e-3, [1, 0, 0, 0, 0]], m: [1, M], s: [1, S], sec: [1, S], A: [1, A], K: [1, KELVIN],
  N: [1, N], J: [1, J], W: [1, W], C: [1, C], V: [1, V], 'Ω': [1, OHM], ohm: [1, OHM], Ohm: [1, OHM], F: [1, F], T: [1, T],
  Wb: [1, WB], H: [1, H], Hz: [1, [0, 0, -1, 0, 0]], Pa: [1, [1, -1, -2, 0, 0]], S: [1, [-1, -2, 3, 2, 0]],
  eV: [EV, J], ev: [EV, J], rad: [1, NONE],
};

/** Unità senza prefissi, nomi per esteso. */
const EXACT: Record<string, Entry> = {
  '%': [0.01, NONE], '°': [Math.PI / 180, NONE], gradi: [Math.PI / 180, NONE], sr: [1, NONE],
  // in un'unità composta («1/°C») conta la differenza, che è la stessa in kelvin
  '°C': [1, KELVIN],
  min: [60, S], minuto: [60, S], minuti: [60, S], h: [3600, S], ore: [3600, S], ora: [3600, S], giorni: [86400, S], giorno: [86400, S],
  giri: [2 * Math.PI, NONE], giro: [2 * Math.PI, NONE], rpm: [2 * Math.PI / 60, [0, 0, -1, 0, 0]], RPM: [2 * Math.PI / 60, [0, 0, -1, 0, 0]],
  G: [1e-4, T], gauss: [1e-4, T], 'Å': [1e-10, M], kWh: [3.6e6, J],
  newton: [1, N], joule: [1, J], watt: [1, W], coulomb: [1, C], volt: [1, V], farad: [1, F], tesla: [1, T],
  weber: [1, WB], henry: [1, H], ampere: [1, A], ampère: [1, A], kelvin: [1, KELVIN], hertz: [1, [0, 0, -1, 0, 0]],
  metri: [1, M], metro: [1, M], secondi: [1, S], secondo: [1, S], siemens: [1, [-1, -2, 3, 2, 0]],
};

/** `K` per chilo è un errore di maiuscola che non lascia dubbi (KeV, Kg); `u` sta per µ sulla tastiera. */
const PREFIXES: Record<string, number> = {
  f: 1e-15, p: 1e-12, n: 1e-9, 'µ': 1e-6, u: 1e-6, m: 1e-3, c: 1e-2, d: 1e-1, da: 10, h: 1e2, k: 1e3, K: 1e3, M: 1e6, G: 1e9, T: 1e12,
};

/** Si leggono in due modi: Tm è tesla·metro o terametro, Gm gauss·metro o gigametro. Decide la dimensione. */
const AMBIGUOUS = new Set(['Tm', 'Ts', 'Gm', 'Gs']);

/** `joined`: le scritture ambigue valgono come prodotto. */
function symbol(name: string, joined: boolean): Entry | null {
  if (Object.hasOwn(EXACT, name)) return EXACT[name]!;
  // i nomi per esteso anche con la maiuscola: «Volt»
  const word = name.toLowerCase();
  if (word.length > 3 && Object.hasOwn(EXACT, word)) return EXACT[word]!;
  if (Object.hasOwn(PREFIXABLE, name)) return PREFIXABLE[name]!;
  if (joined && AMBIGUOUS.has(name)) return null;
  for (const length of [1, 2]) {
    const prefix = name.slice(0, length);
    const rest = name.slice(length);
    if (Object.hasOwn(PREFIXES, prefix) && Object.hasOwn(PREFIXABLE, rest)) {
      const [factor, dim] = PREFIXABLE[rest]!;
      return [PREFIXES[prefix]! * factor, dim];
    }
  }
  return null;
}

/** Un nome, o più unità scritte attaccate («Nm», «Vm», «kgm»). */
function symbols(name: string, joined: boolean): Entry[] | null {
  const whole = symbol(name, joined);
  if (whole) return [whole];
  for (let i = name.length - 1; i > 0; i--) {
    const head = symbol(name.slice(0, i), joined);
    const tail = head && symbols(name.slice(i), joined);
    if (head && tail) return [head, ...tail];
  }
  return null;
}

const SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/** Cifre e segni in apice → «^» e cifre normali. */
export const plainExponents = (text: string): string =>
  text.replace(/[⁺⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (run) =>
    `^${[...run].map((c) => (c === '⁻' ? '-' : c === '⁺' ? '' : SUPERSCRIPTS.indexOf(c))).join('')}`);

const normalize = (text: string): string =>
  plainExponents(text.trim())
    .replace(/μ/g, 'µ').replace(/\u2126/g, 'Ω').replace(/\u212b/g, 'Å').replace(/[−–]/g, '-').replace(/º|˚/g, '°')
    // «giri al minuto»
    .replace(/\s+al\s+(?=minuto$|secondo$)/i, '/').replace(/\*\*/g, '^').replace(/[⋅∙•×*]/g, '·').replace(/[{[]/g, '(').replace(/[}\]]/g, ')');

type Token = { kind: 'unit'; entries: Entry[]; power: number } | { kind: '/' } | { kind: '(' } | { kind: ')' };

function tokenize(text: string, joined: boolean): Token[] | null {
  const tokens: Token[] = [];
  let rest = text;
  while (rest !== '') {
    let m: RegExpExecArray | null;
    if ((m = /^[\s·.]+/.exec(rest))) { /* prodotto: è sottinteso */ }
    else if ((m = /^[/()]/.exec(rest))) tokens.push({ kind: m[0] as '/' | '(' | ')' } as Token);
    // «1/s»: l'uno non conta
    else if ((m = /^1(?=\s*\/)/.exec(rest))) { /* niente */ }
    else if ((m = /^(°C|°|%|\p{L}+)(?:\^?\(([+-]?\d+)\)|\^?([+-]?\d+))?/u.exec(rest))) {
      const entries = symbols(m[1]!, joined);
      if (!entries) return null;
      tokens.push({ kind: 'unit', entries, power: Number(m[2] ?? m[3] ?? 1) });
    } else return null;
    rest = rest.slice(m[0].length);
  }
  return tokens;
}

type Product = { factor: number; dim: number[] };
const one = (): Product => ({ factor: 1, dim: [0, 0, 0, 0, 0] });
function multiply(into: Product, factor: number, dim: readonly number[], power: number): void {
  into.factor *= factor ** power;
  dim.forEach((d, i) => { into.dim[i]! += d * power; });
}

/**
 * `greedy`: ciò che segue «/» sta tutto al denominatore («C²/N·m²» come lo scrivono i libri); altrimenti solo
 * l'unità subito dopo.
 */
function evaluate(tokens: Token[], greedy: boolean): Product | null {
  let at = 0;
  const group = (closing: boolean): Product | null => {
    const out = one();
    let sign = 1;
    let sticky = false;
    let empty = true;
    while (at < tokens.length) {
      const t = tokens[at++]!;
      if (t.kind === ')') return closing && !empty && !sticky ? out : null;
      if (t.kind === '/') { if (sticky) return null; sign = -1; sticky = true; continue; }
      let inner: Product | null;
      if (t.kind === '(') {
        inner = group(true);
        if (!inner) return null;
      } else {
        inner = one();
        // l'esponente tocca solo l'ultima di più unità attaccate: «Nm²» è N·m²
        t.entries.forEach(([f, d], i) => multiply(inner!, f, d, i === t.entries.length - 1 ? t.power : 1));
      }
      multiply(out, inner.factor, inner.dim, sign);
      empty = false;
      sticky = false;
      if (!greedy) sign = 1;
    }
    return closing || empty || sticky ? null : out;
  };
  return group(false);
}

/**
 * Le letture possibili di un'unità; vuoto se non si riconosce. Sono più d'una quando «/» è seguito da un prodotto
 * senza parentesi, e per «Tm» e simili. '' è il numero puro.
 */
export function readUnit(text: string): Unit[] {
  const s = normalize(text);
  if (s === '') return [{ factor: 1, dim: NONE, offset: 0 }];
  if (/^°\s*C$/.test(s)) return [{ factor: 1, dim: KELVIN, offset: 273.15 }];
  const readings: Unit[] = [];
  for (const joined of [true, false]) {
    const tokens = tokenize(s, joined);
    if (!tokens) continue;
    for (const greedy of [false, true]) {
      const p = evaluate(tokens, greedy);
      const unit: Unit | null = p && { factor: p.factor, dim: p.dim as unknown as Dimension, offset: 0 };
      if (unit && !readings.some((r) => sameDimension(r, unit) && r.factor === unit.factor)) readings.push(unit);
    }
  }
  return readings;
}

export const sameDimension = (a: Unit, b: Unit): boolean => a.dim.every((d, i) => d === b.dim[i]);
/** Stessa grandezza e stesso fattore: due modi di scrivere la stessa unità. */
export const sameUnit = (a: Unit, b: Unit): boolean =>
  sameDimension(a, b) && a.offset === b.offset && Math.abs(a.factor / b.factor - 1) < 1e-9;
export const isPure = (u: Unit): boolean => u.dim.every((d) => d === 0);

export const toUnit = (value: number, from: Unit, to: Unit): number =>
  from.factor === to.factor && from.offset === to.offset ? value : (value * from.factor + from.offset - to.offset) / to.factor;
