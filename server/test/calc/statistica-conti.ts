/**
 * Gli esercizi di Statistica risolti da capo in TypeScript, senza guardare lo script R: servono a ricalcolare i valori
 * attesi e, con uno `Stile` che arrotonda, a fare i conti come li fa uno studente.
 */

// ---- distribuzioni, per integrazione numerica ----

function simpson(f: (x: number) => number, a: number, b: number, steps = 4000): number {
  const h = (b - a) / steps;
  let sum = f(a) + f(b);
  for (let i = 1; i < steps; i++) sum += f(a + i * h) * (i % 2 === 0 ? 2 : 4);
  return (sum * h) / 3;
}
/** Γ(m/2), con m intero. */
const gammaHalf = (m: number): number => (m === 1 ? Math.sqrt(Math.PI) : m === 2 ? 1 : (m / 2 - 1) * gammaHalf(m - 2));

export const pnorm = (z: number): number => 0.5 + simpson((x) => Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI), 0, z);
export function pt(t: number, df: number): number {
  const c = gammaHalf(df + 1) / (Math.sqrt(df * Math.PI) * gammaHalf(df));
  return 0.5 + simpson((x) => c * (1 + (x * x) / df) ** (-(df + 1) / 2), 0, t);
}
/** Con x = u² la funzione da integrare è regolare anche vicino a zero. */
export function pchisq(x: number, df: number): number {
  const c = 2 / (2 ** (df / 2) * gammaHalf(df));
  return simpson((u) => c * u ** (df - 1) * Math.exp((-u * u) / 2), 0, Math.sqrt(x));
}
function inverse(cdf: (x: number) => number, p: number, lo: number, hi: number): number {
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (cdf(mid) < p) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}
const memo = new Map<string, number>();
const once = (key: string, compute: () => number): number => {
  if (!memo.has(key)) memo.set(key, compute());
  return memo.get(key)!;
};
export const qnorm = (p: number): number => once(`z${p}`, () => inverse(pnorm, p, -6, 6));
export const qt = (p: number, df: number): number => once(`t${p} ${df}`, () => inverse((x) => pt(x, df), p, -40, 40));
export const qchisq = (p: number, df: number): number => once(`c${p} ${df}`, () => inverse((x) => pchisq(x, df), p, 1e-9, 200));

const choose = (n: number, k: number): number => (k === 0 ? 1 : (choose(n - 1, k - 1) * n) / k);
const binom = (n: number, p: number) => (k: number): number => (k < 0 || k > n ? 0 : choose(n, k) * p ** k * (1 - p) ** (n - k));
const poisson = (l: number) => (k: number): number => Math.exp(-l) * Array.from({ length: k }, (_, i) => l / (i + 1)).reduce((a, b) => a * b, 1);
/** Probabilità di «esatti», «almeno», «piu», «massimo», «meno» k, sommando dal basso. */
function count(pmf: (k: number) => number, kind: string, k: number): number {
  const upTo = (m: number): number => Array.from({ length: Math.max(0, m + 1) }, (_, i) => pmf(i)).reduce((a, b) => a + b, 0);
  switch (kind) {
    case 'esatti': return pmf(k);
    case 'massimo': return upTo(k);
    case 'meno': return upTo(k - 1);
    case 'almeno': return 1 - upTo(k - 1);
    case 'piu': return 1 - upTo(k);
    default: throw new Error(`evento «${kind}» sconosciuto`);
  }
}

// ---- modo di fare i conti ----

export interface Stile {
  /** Arrotonda un risultato intermedio. */
  r(x: number): number;
  /** Arrotonda la media campionaria (o la proporzione) che calcola lui. */
  m(x: number): number;
  /** Arrotonda la media campionaria scritta nella traccia. */
  dato(x: number): number;
  /** Arrotonda il quantile letto sulle tavole. */
  z(q: number): number;
  t(q: number): number;
  chi(q: number): number;
  /** Arrotonda la statistica prima di cercare il p-value. */
  s(x: number): number;
}
const same = (x: number): number => x;
export const ESATTO: Stile = { r: same, m: same, dato: same, z: same, t: same, chi: same, s: same };

const total = (x: number[]): number => x.reduce((a, b) => a + b, 0);
const mean = (x: number[]): number => total(x) / x.length;
const variance = (x: number[]): number => total(x.map((v) => (v - mean(x)) ** 2)) / (x.length - 1);
type Results = Record<string, number>;

function interval(m: number, q: number, se: number, r: Stile['r']): Results {
  const margine = r(q * se);
  return { q, se, margine, inf: m - margine, sup: m + margine };
}

function test(diff: number, se: number, d: any, q: (p: number) => number, cdf: (x: number) => number, st: Stile): Results {
  const oss = st.r(diff / se);
  const crit = q(d.coda === 'bilaterale' ? 1 - d.alfa / 2 : 1 - d.alfa);
  const seen = st.s(oss);
  const p = d.coda === 'sinistra' ? cdf(seen) : d.coda === 'destra' ? 1 - cdf(seen) : 2 * (1 - cdf(Math.abs(seen)));
  return { se, oss, crit, p, decisione: p < d.alfa ? 1 : 0 };
}

const zQuantile = (st: Stile) => (p: number): number => st.z(qnorm(p));

/** `d`: i `dati` della variante. */
/** Le approssimazioni della Binomiale: Poisson(np), e Normale con la correzione di continuità. */
export function approssimate({ n, p }: any, kind: string, k: number): { poisson: number; normale: number } {
  const cdf = (x: number): number => pnorm((x + 0.5 - n * p) / Math.sqrt(n * p * (1 - p)));
  return { poisson: count(poisson(n * p), kind, k), normale: count((i) => cdf(i) - (i === 0 ? 0 : cdf(i - 1)), kind, k) };
}

export const RISOLTI: Record<string, (d: any, st: Stile) => Results> = {
  'bayes-due-vie': ({ a, b, bn, chiede }, { r }) => {
    const pb = r(b * a + bn * (1 - a));
    const [prior, like] = chiede.startsWith('nA') ? [1 - a, bn] : [a, b];
    const given = chiede.endsWith('nB');
    return { pb, bayes: r(prior * (given ? 1 - like : like)) / (given ? 1 - pb : pb) };
  },
  'bayes-tre-vie': ({ p, b, quale, evento }, { r }) => {
    const pb = r(total(p.map((x: number, i: number) => x * b[i])));
    const i = quale - 1;
    return { pb, bayes: r(p[i] * (evento ? b[i] : 1 - b[i])) / (evento ? pb : 1 - pb) };
  },
  'tabella-congiunta': ({ a, ba, nessuno }, { r }) => {
    const ab = r(a * ba);
    const b = r(1 - r(a - ab) - nessuno);
    return { ab, b, a_dato_b: ab / b, nb_dato_na: nessuno / (1 - a) };
  },
  'variabile-discreta': ({ p, manca, pesi, da, min, max }, { r }) => {
    const k = pesi ? 1 / total(pesi) : 1 - total(p.filter((_: number, i: number) => i !== manca - 1));
    const pr: number[] = (pesi ? pesi.map((w: number) => k * w) : p.map((x: number, i: number) => (i === manca - 1 ? k : x))).map(r);
    const sum = (keep: (x: number) => boolean): number => total(pr.filter((_, x) => keep(x)));
    const m = r(total(pr.map((q, x) => x * q)));
    const v = r(r(total(pr.map((q, x) => x * x * q))) - r(m * m));
    return { k, ge: sum((x) => x >= da), fra: sum((x) => x >= min && x <= max), media: m, var: v, dev: Math.sqrt(v), due: pr[0]! ** 2 };
  },
  'conteggio-prove': ({ n, p, k1, tipo, k2 }, { r }) => {
    // coefficiente e potenze arrotondati uno per uno, come a mano
    const pmf = (k: number): number => (k < 0 || k > n ? 0 : r(choose(n, k) * r(p ** k) * r((1 - p) ** (n - k))));
    return { media: n * p, esatti: pmf(k1), coda: count(pmf, tipo, k2) };
  },
  'conteggio-tempo': ({ tasso, volte, tipo1, k1, tipo2, k2 }, { r }) => {
    const lambda = tasso * volte;
    const pmf = (l: number) => (k: number): number => r(poisson(l)(k));
    return { lambda, prima: count(pmf(lambda), tipo1, k1), seconda: count(pmf(tasso), tipo2, k2) };
  },
  'intervallo-media-sigma-nota': (d, st) => {
    const m = d.x ? st.m(mean(d.x)) : d.media;
    const sd = d.dato === 'varianza' ? st.r(Math.sqrt(d.var)) : d.sd;
    return { ...(d.x ? { media: m } : {}), ...interval(m, zQuantile(st)((1 + d.conf) / 2), st.r(sd / Math.sqrt(d.n)), st.r) };
  },
  'intervallo-media-sigma-ignota': (d, st) => {
    const m = d.x ? st.m(mean(d.x)) : d.media;
    const s = d.x ? st.r(Math.sqrt(variance(d.x))) : d.s;
    return { ...(d.x ? { media: m, s } : {}), ...interval(m, st.t(qt((1 + d.conf) / 2, d.n - 1)), st.r(s / Math.sqrt(d.n)), st.r) };
  },
  'test-media-sigma-nota': (d, st) => {
    const sd = d.sd ?? st.r(Math.sqrt(d.var));
    return test(st.dato(d.media) - d.mu0, st.r(sd / Math.sqrt(d.n)), d, zQuantile(st), pnorm, st);
  },
  'test-media-sigma-ignota': (d, st) =>
    test(st.dato(d.media) - d.mu0, st.r(st.r(d.sd) / Math.sqrt(d.n)), d, (p) => st.t(qt(p, d.n - 1)), (x) => pt(x, d.n - 1), st),
  'intervallo-varianza': (d, st) => {
    const s2 = st.r(d.x ? variance(d.x) : d.s ** 2);
    const [alto, basso] = [st.chi(qchisq((1 + d.conf) / 2, d.n - 1)), st.chi(qchisq((1 - d.conf) / 2, d.n - 1))];
    const [inf, sup] = [st.r(((d.n - 1) * s2) / alto), st.r(((d.n - 1) * s2) / basso)];
    return { ...(d.x ? { s2 } : {}), alto, basso, inf, sup, dev_inf: Math.sqrt(inf), dev_sup: Math.sqrt(sup) };
  },
  'intervallo-proporzione': ({ x, n, conf }, st) => {
    const stima = st.m(x / n);
    const { margine, ...rest } = interval(stima, zQuantile(st)((1 + conf) / 2), st.r(Math.sqrt((stima * (1 - stima)) / n)), st.r);
    return { stima, ...rest, ampiezza: 2 * margine! };
  },
  'test-proporzione': (d, st) => {
    const stima = st.m(d.x / d.n);
    return { stima, ...test(stima - d.p0, st.r(Math.sqrt((d.p0 * (1 - d.p0)) / d.n)), d, zQuantile(st), pnorm, st) };
  },
  'numerosita-campione': ({ sigma, dato, massimo, conf }, st) => {
    const q = zQuantile(st)((1 + conf) / 2);
    const grezzo = st.r(st.r(q * sigma) / (dato === 'ampiezza' ? massimo / 2 : massimo)) ** 2;
    return { q, grezzo, n: Math.ceil(grezzo) };
  },
};
