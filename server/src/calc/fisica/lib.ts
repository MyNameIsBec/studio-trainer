/** Attrezzi per scrivere gli esercizi di Fisica: costanti, estrazione dei dati, numeri in LaTeX. Vedi README.md. */
import { DEFAULT_TOL, mulberry32, pick, randInt, type CalcInstance, type CalcPart, type WrongValue } from '@so/shared';

/** I valori usati nelle note. */
export const K = 8.99e9;
export const EPS0 = 8.85e-12;
export const E_CHARGE = 1.6e-19;
export const M_E = 9.11e-31;
export const M_P = 1.67e-27;
export const G = 9.8;
export const MU0 = 4e-7 * Math.PI;
export const C_LIGHT = 3e8;

/** Da mettere in fondo alla traccia: con altre cifre delle costanti il risultato resta nella tolleranza. */
export const COSTANTI = {
  k: String.raw`$k = 8{,}99\times 10^{9}\,\mathrm{N\cdot m^2/C^2}$`,
  eps0: String.raw`$\varepsilon_0 = 8{,}85\times 10^{-12}\,\mathrm{C^2/(N\cdot m^2)}$`,
  e: String.raw`$e = 1{,}60\times 10^{-19}\,\mathrm{C}$`,
  mu0: String.raw`$\mu_0 = 4\pi\times 10^{-7}\,\mathrm{T\cdot m/A}$`,
  c: String.raw`$c = 3{,}00\times 10^{8}\,\mathrm{m/s}$`,
};

/** µ₀ nei conti dei passaggi. */
export const MU = String.raw`4\pi\times 10^{-7}`;

/** Errore tipico di chi calcola un seno o un coseno di ωt. */
export const DEGREES = 'La calcolatrice era in gradi: ωt è un angolo in radianti.';

export interface Draw {
  /** Un multiplo di `step` fra `min` e `max`, estremi inclusi, senza code binarie (0.30000000000000004). */
  num(min: number, max: number, step: number): number;
  pick<T>(xs: readonly T[]): T;
  /** 1 o -1. */
  sign(): 1 | -1;
}

function drawFrom(rng: () => number): Draw {
  return {
    num: (min, max, step) => Number((randInt(rng, Math.round(min / step), Math.round(max / step)) * step).toPrecision(12)),
    pick: (xs) => pick(rng, xs),
    sign: () => pick(rng, [1, -1] as const),
  };
}

/** Tanti, perché il circuito a due maglie tiene circa un'estrazione su cinquanta; negli altri esercizi ne bastano poche. */
const MAX_DRAWS = 5000;

/** Vero se un errore tipico porta tanto vicino al valore giusto da non potersi distinguere. */
export const tooClose = (part: CalcPart, wrong: WrongValue): boolean => {
  const scale = part.value === 0 ? Math.max(0, ...(part.wrong ?? []).map((w) => Math.abs(w.value))) : Math.abs(part.value);
  return Math.abs(wrong.value - part.value) <= 2.5 * (part.tol ?? DEFAULT_TOL) * scale;
};

/** Le formule `$$…$$` vanno su righe proprie, altrimenti il testo delle note non le riconosce. */
export const ownLines = (markdown: string): string => markdown.replace(/\s*(\$\$[\s\S]+?\$\$)\s*/g, '\n\n$1\n\n').trim();

/**
 * Seme 0: i dati originali. Altri semi: dati estratti finché sono sensati e nessun errore tipico cade vicino al
 * valore giusto (con quei dati chi sbaglia avrebbe ragione per caso).
 */
export function instanceFrom<D>({ original, draw, sensible = () => true, solve }: {
  original: D;
  draw(r: Draw): D;
  sensible?(d: D): boolean;
  solve(d: D): CalcInstance;
}): (seed: number) => CalcInstance {
  const build = (d: D): CalcInstance => {
    const instance = solve(d);
    return { ...instance, text: ownLines(instance.text), steps: instance.steps.map(ownLines) };
  };
  return (seed) => {
    if (seed === 0) return build(original);
    const r = drawFrom(mulberry32(seed));
    for (let i = 0; i < MAX_DRAWS; i++) {
      const d = draw(r);
      if (!sensible(d)) continue;
      const instance = build(d);
      if (instance.parts.every((p) => (p.wrong ?? []).every((w) => !tooClose(p, w)))) return instance;
    }
    throw new Error(`nessun dato adatto con il seme ${seed}: i vincoli dell'esercizio sono troppo stretti`);
  };
}

/** Solo gli errori distinguibili dal valore giusto: dove una formula sbagliata, per certi dati, dà quasi il risultato vero. */
export const distinct = (value: number, wrong: WrongValue[]): WrongValue[] =>
  wrong.filter((w) => !tooClose({ id: '', label: '', unit: '', value, wrong }, w));

/**
 * Somme quasi nulle amplificano gli arrotondamenti intermedi: il risultato dev'essere almeno 0,4 volte il termine più
 * grande, così due termini arrotondati a tre cifre restano entro il 2%.
 */
export const wellConditioned = (...terms: number[]): boolean =>
  Math.abs(terms.reduce((a, b) => a + b, 0)) >= 0.4 * Math.max(...terms.map(Math.abs));

/**
 * Istanti adatti a chiedere il valore di un coseno: lontano dagli zeri e dai massimi (dove l'ampiezza basterebbe), con un
 * angolo in radianti tanto piccolo che arrotondarlo a tre cifre non porti fuori tolleranza.
 */
export const readablePhase = (phase: number): boolean => (phase >= 0.35 && phase <= 1) || (phase >= 2.4 && phase <= 2.75);

/** Numero in LaTeX con `digits` cifre significative: `40{,}0`, `3{,}60\times 10^{6}`. Va dentro `$…$`. */
export function num(value: number, digits = 3): string {
  if (value === 0) return '0';
  const [mantissa, exponent] = value.toExponential(digits - 1).split('e') as [string, string];
  const e = Number(exponent);
  const tex = (s: string) => s.replace('.', '{,}');
  if (e >= -2 && e <= 2) return tex(Number(value.toPrecision(digits)).toFixed(Math.max(0, digits - 1 - e)));
  return String.raw`${tex(mantissa)}\times 10^{${e}}`;
}

/** Unità in LaTeX: `N·m²/C` → `\mathrm{N\cdot m^2/C}`. */
export const unit = (u: string): string =>
  String.raw`\mathrm{${u.replaceAll('·', String.raw`\cdot `).replaceAll('²', '^2').replaceAll('³', '^3').replaceAll('µ', String.raw`\mu `).replaceAll('Ω', String.raw`\Omega `)}}`;

/** Numero e unità: `40{,}0\,\mathrm{C}`. */
export const qty = (value: number, u: string, digits = 3): string => String.raw`${num(value, digits)}\,${unit(u)}`;

/** Come `qty`, con il segno anche quando è positivo. */
export const signed = (value: number, u: string, digits = 3): string => `${value > 0 ? '+' : ''}${qty(value, u, digits)}`;

/** Tre cifre significative: per i dati ricavati da altri (una forza, una tensione), così si calcola dal numero che si vede. */
export const round3 = (x: number): number => Number(x.toPrecision(3));
