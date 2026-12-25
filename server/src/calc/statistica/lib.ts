/** Attrezzi per gli esercizi di Statistica: varianti dal JSON, errori tipici, numeri in LaTeX e righe di R. Vedi README.md. */
import { variantIndex, type CalcExercise, type CalcInstance, type CalcPart, type Caution, type WrongValue } from '@so/shared';
import { ownLines } from '../fisica/lib.ts';

/** Un valore atteso calcolato da R; `tol` è assoluta. */
export interface Expected { v: number; tol?: number; intero?: boolean }

/** Una riga di `content/statistica/calcolo/<id>.json`, scritta da scripts/genera-calcolo-statistica.R. */
export interface Variant<D = Record<string, unknown>> {
  contesto: string;
  /** Data dell'appello da cui vengono i dati; manca per la prima variante e per i dati estratti. */
  origine?: string;
  dati: D;
  attesi: Record<string, Expected>;
  /** Per ogni parte, i valori a cui portano gli errori tipici. */
  errori?: Record<string, Record<string, number>>;
  altri?: Record<string, unknown>;
}

export interface Field {
  id: string;
  label: string;
  /** Un messaggio per ogni errore tipico del JSON. */
  errors?: Record<string, string | undefined>;
  /** Unità o nomi che si possono scrivere dopo il numero; il primo è quello della domanda. Senza, è un numero puro. */
  names?: string[];
}

/** Codice R e parti di cui dà il valore: lib aggiunge il risultato come commento. */
export type RLine = [code: string, ...parts: string[]];

export interface Presentation { text: string; fields: Field[]; steps: string[]; r: RLine[] }

export interface StatExercise<D> extends Omit<CalcExercise, 'instance' | 'variants'> {
  present(variant: Variant<D>, value: (part: string) => number): Presentation;
  /** Che cosa non viene dall'appello, per posto della variante: si aggiunge alla frase sulla provenienza. */
  added?: Record<number, string>;
  /** La frase sulla provenienza, dove non si ricava da `source`. */
  origin?(index: number): string;
}

/**
 * «Dati dell'appello del 6 luglio 2026, Esercizio 4.»: la prima variante viene da `source`, altre dall'appello in `origine`,
 * il resto è estratto a caso sullo stesso modello.
 */
function originOf<D>({ source, added, origin }: StatExercise<D>, { origine }: Variant<D>, index: number): string {
  if (origin) return origin(index);
  const [, day, month] = /Esame 0?(\d+) (\p{L}+) 2026/u.exec(source.note) ?? [];
  const date = origine ?? `${day} ${month?.toLowerCase()} 2026`;
  if (day === undefined) throw new Error(`«${source.note}» non è un appello: serve origin()`);
  const drawn = index > 0 && origine === undefined;
  return `${drawn ? 'Esercizio sul modello' : 'Dati'} dell'appello ${/^(8|11) /.test(date) ? 'dell\'' : 'del '}${date}, ${source.section}${added?.[index] ? `; ${added[index]}` : ''}.`;
}

/** Un errore più vicino di così non si distingue da una risposta giusta: si accetta, con un avviso. */
const DISTINCT = 2;
/** Errori che portano vicino l'uno all'altro: ciascuno si riconosce fino a metà strada. */
const SPLIT = 'media_corta';
const doubt = (message: string): string => `Controlla solo di non aver fatto questo errore, che qui dà quasi lo stesso numero: ${message[0]!.toLowerCase()}${message.slice(1)}`;

function part(field: Field, { v, tol, intero }: Expected, errors: Record<string, number>): CalcPart {
  const wrong: WrongValue[] = [];
  const caution: Caution[] = [];
  const short = errors[SPLIT];
  for (const [name, value] of Object.entries(errors)) {
    const message = field.errors?.[name];
    if (message === undefined) throw new Error(`parte «${field.id}»: manca il messaggio per l'errore «${name}»`);
    const distance = Math.abs(value - v);
    const near = short === undefined ? [] : Object.values(errors).filter((x) => x !== value && (x === short || value === short)).map((x) => Math.abs(x - value) / 2);
    // il motore accetta sempre il valore giusto arrotondato a tre cifre: lì si può solo avvisare
    const rounded = Number(v.toPrecision(3)) === value;
    if (intero || (distance > tol! && !rounded)) wrong.push({ value, message, ...(near.length > 0 ? { within: Math.min(tol!, ...near) } : {}) });
    if (!intero && (rounded || distance <= DISTINCT * tol!)) caution.push({ value, message, ...(rounded && name === SPLIT ? { always: true } : { accepted: doubt(message) }) });
  }
  return {
    id: field.id, label: field.label, value: v, unit: '', ...(intero ? { integer: true } : { tol: tol! / Math.abs(v) }),
    ...(field.names ? { alsoUnits: field.names, stated: field.names[0] } : {}),
    example: intero ? '12' : field.names ? `12,34 ${field.names[0]}` : '0,034 oppure 12,34', wrong, ...(caution.length > 0 ? { caution } : {}),
  };
}

/** Come lo scrive R, con cinque cifre. */
const forR = ({ v, intero }: Expected): string => (intero && v < 2 ? (v === 1 ? 'TRUE' : 'FALSE') : String(Number(v.toPrecision(5))));

function instance<D>(exercise: StatExercise<D>, variant: Variant<D>, index: number): CalcInstance {
  const value = (id: string): number => {
    const found = variant.attesi[id];
    if (!found) throw new Error(`${exercise.id}: manca il valore «${id}»`);
    return found.v;
  };
  const { text, fields, steps, r } = exercise.present(variant, value);
  if (fields.map((f) => f.id).sort().join() !== Object.keys(variant.attesi).sort().join())
    throw new Error(`${exercise.id}: le parti non sono quelle dei valori attesi`);
  const code = r.map(([line, ...parts]) => (parts.length > 0 ? `${line}   # ${parts.map((p) => forR(variant.attesi[p]!)).join(' ')}` : line));
  return {
    text: ownLines(text),
    origin: originOf(exercise, variant, index),
    parts: fields.map((f) => part(f, variant.attesi[f.id]!, variant.errori?.[f.id] ?? {})),
    steps: [...steps.map(ownLines), `In R:\n\n\`\`\`r\n${code.join('\n')}\n\`\`\``],
  };
}

/** L'esercizio con le sue varianti. Si presentano tutte subito: un file sbagliato si scopre all'avvio. */
export function fromVariants<D>(exercise: StatExercise<D>, variants: Variant<D>[]): CalcExercise {
  if (variants.length === 0) throw new Error(`${exercise.id}: nessuna variante`);
  const instances = variants.map((v, i) => instance(exercise, v, i));
  const { present: _present, added: _added, origin: _origin, ...rest } = exercise;
  return { ...rest, variants: variants.length, instance: (seed) => instances[variantIndex(seed, variants.length)]! };
}

// ---- numeri ----

/** Un dato, com'è: «0,65». */
export const it = (x: number): string => String(x).replace('.', ',').replace('-', '−');
/** Un dato dentro `$…$`: `0{,}65`. */
export const num = (x: number): string => String(x).replace('.', '{,}');
/** Un risultato dentro `$…$`, con quattro cifre significative. */
export const ap = (x: number): string => num(Number(x.toPrecision(4)));
/** `= 0{,}59` se il numero è esatto, altrimenti `\approx 0{,}6341`. */
export const eq = (x: number): string => (Math.abs(Number(x.toPrecision(4)) - x) <= 1e-9 * Math.abs(x) ? `= ${ap(x)}` : String.raw`\approx ${ap(x)}`);
/** Un risultato con un numero fissato di decimali, dentro `$…$`. */
export const fix = (x: number, decimals: number): string => x.toFixed(decimals).replace('.', '{,}');

const percent = (p: number): string => it(Number((p * 100).toPrecision(12)));
/** «il 65%», «l'8%», «l'85%». */
export function the(p: number): string {
  const s = percent(p);
  return `${/^(8|11(?!\d))/.test(s) ? 'l\'' : /^0/.test(s) ? 'lo ' : 'il '}${s}%`;
}
export const capital = (s: string): string => s[0]!.toUpperCase() + s.slice(1);

export const ROUNDING = 'Nei passaggi tieni almeno quattro cifre significative.';
export const PROBABILITIES = `${ROUNDING} Scrivi le probabilità con almeno tre decimali (0,034) o in percentuale (3,4%).`;
/** I simboli dei quantili, per le domande che li usano; `df`: gradi di libertà. */
export const quantiles = (...kinds: ('z' | 't' | 'chi')[]): string => kinds.map((k) => ({
  z: String.raw`$z_p$ è il quantile della normale standard con probabilità $p$ a sinistra, come ${'`qnorm(p)`'} in R.`,
  t: String.raw`$t_p$ è il quantile della $t$ con probabilità $p$ a sinistra, come ${'`qt(p, gradi di libertà)`'} in R.`,
  chi: String.raw`$\chi^2_p$ è il quantile con probabilità $p$ a sinistra, come ${'`qchisq(p, n - 1)`'} in R.`,
})[k]).join(' ');

export const tex = String.raw;
export const exam = (date: string, n: 2 | 4) => ({ note: `Esami Svolti/Esame ${date} 2026 - Svolto`, section: `Esercizio ${n}` });
