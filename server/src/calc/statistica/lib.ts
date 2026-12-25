/** Attrezzi per gli esercizi di Statistica: varianti dal JSON, errori tipici, numeri in LaTeX e righe di R. Vedi README.md. */
import { variantIndex, type CalcExercise, type CalcInstance, type CalcPart, type WrongValue } from '@so/shared';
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
  /** Unità o nomi che si possono scrivere dopo il numero. */
  names?: string[];
}

/** Codice R e parti di cui dà il valore: lib aggiunge il risultato come commento. */
export type RLine = [code: string, ...parts: string[]];

export interface Presentation { text: string; fields: Field[]; steps: string[]; r: RLine[] }

export interface StatExercise<D> extends Omit<CalcExercise, 'instance' | 'variants'> {
  present(variant: Variant<D>, value: (part: string) => number): Presentation;
}

/** Un errore più vicino di così non si distingue da una risposta giusta: si accetta, con un avviso. */
const DISTINCT = 2;
const DOUBT = 'Con questi dati un errore porta quasi allo stesso numero; se è il tuo caso, correggilo.';

function part(field: Field, { v, tol, intero }: Expected, errors: Record<string, number>): CalcPart {
  const wrong: WrongValue[] = [];
  const caution: WrongValue[] = [];
  for (const [name, value] of Object.entries(errors)) {
    const message = field.errors?.[name];
    if (message === undefined) throw new Error(`parte «${field.id}»: manca il messaggio per l'errore «${name}»`);
    if (intero || Math.abs(value - v) > DISTINCT * tol!) wrong.push({ value, message });
    else caution.push({ value, message: `${DOUBT} ${message}` });
  }
  return {
    id: field.id, label: field.label, value: v, unit: '', ...(intero ? { integer: true } : { tol: tol! / Math.abs(v) }),
    ...(field.names ? { alsoUnits: field.names } : {}), wrong, ...(caution.length > 0 ? { caution } : {}),
  };
}

/** Come lo scrive R, con cinque cifre. */
const forR = ({ v, intero }: Expected): string => (intero && v < 2 ? (v === 1 ? 'TRUE' : 'FALSE') : String(Number(v.toPrecision(5))));

function instance<D>(exercise: StatExercise<D>, variant: Variant<D>): CalcInstance {
  const value = (id: string): number => {
    const found = variant.attesi[id];
    if (!found) throw new Error(`${exercise.id}: manca il valore «${id}»`);
    return found.v;
  };
  const { text, fields, steps, r } = exercise.present(variant, value);
  if (fields.map((f) => f.id).sort().join() !== Object.keys(variant.attesi).sort().join())
    throw new Error(`${exercise.id}: le parti non sono quelle dei valori attesi`);
  const code = r.map(([line, ...parts]) => (parts.length > 0 ? `${line}   # ${parts.map((p) => forR(variant.attesi[p]!)).join(' ')}` : line));
  const origin = variant.origine ? `\n\n*Dati dell'appello del ${variant.origine}.*` : '';
  return {
    text: ownLines(text) + origin,
    parts: fields.map((f) => part(f, variant.attesi[f.id]!, variant.errori?.[f.id] ?? {})),
    steps: [...steps.map(ownLines), `In R:\n\n\`\`\`r\n${code.join('\n')}\n\`\`\``],
  };
}

/** L'esercizio con le sue varianti. Si presentano tutte subito: un file sbagliato si scopre all'avvio. */
export function fromVariants<D>(exercise: StatExercise<D>, variants: Variant<D>[]): CalcExercise {
  if (variants.length === 0) throw new Error(`${exercise.id}: nessuna variante`);
  const instances = variants.map((v) => instance(exercise, v));
  const { present: _, ...rest } = exercise;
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
export const PROBABILITIES = 'Scrivi le probabilità con almeno tre decimali (0,034) o in percentuale (3,4%).';

export const tex = String.raw;
export const exam = (date: string, n: 2 | 4) => ({ note: `Esami Svolti/Esame ${date} 2026 - Svolto`, section: `Esercizio ${n}` });
