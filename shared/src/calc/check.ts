/** Correzione di una risposta: tolleranza, arrotondamenti, unità, errori riconosciuti. */
import { parseQuantity } from './parse.ts';
import { DEFAULT_TOL, type CalcPart } from './types.ts';
import { isPure, readUnit, sameDimension, toUnit, type Unit } from './units.ts';

export type PartCheck =
  | { state: 'giusta' | 'sbagliata'; message: string }
  /** Non si legge, o manca l'unità: va riscritta, non è un errore. */
  | { state: 'da-riscrivere'; message: string };

function unitOf(part: CalcPart): Unit {
  const [unit, other] = readUnit(part.unit);
  if (!unit || other) throw new Error(`parte «${part.id}»: unità «${part.unit}» sconosciuta o ambigua`);
  return unit;
}

export const needsUnit = (part: CalcPart): boolean => !isPure(unitOf(part));

const close = (x: number, target: number, tolerance: number): boolean =>
  Math.abs(x - target) <= tolerance * (1 + 1e-9);

/** Intorno a zero si accetta solo il residuo di un conto (cos 90° sulla calcolatrice), non un valore piccolo. */
const ZERO_RESIDUE = 1e-6;

/** Quanto ci si può allontanare dal valore. Se è zero la scala la danno gli errori tipici; senza, vale solo lo zero. */
function toleranceOf(part: CalcPart): number {
  if (part.value === 0) return ZERO_RESIDUE * Math.max(0, ...(part.wrong ?? []).map((w) => Math.abs(w.value)));
  return (part.tol ?? DEFAULT_TOL) * Math.abs(part.value);
}

/** Vero se `x` è `target` arrotondato a tre o più cifre significative. */
function isRounding(x: number, target: number): boolean {
  if (target === 0 || x === 0) return x === target;
  for (let digits = 3; digits <= 15; digits++) {
    if (close(x, Number(target.toPrecision(digits)), Math.abs(x) * 1e-12)) return true;
  }
  return false;
}

/** Una lettura della risposta: il numero come scritto e la sua unità. */
interface Reading { raw: number; unit: Unit }

export function checkPart(part: CalcPart, text: string): PartCheck {
  if (text.trim() === '') return { state: 'sbagliata', message: 'Nessuna risposta.' };
  const quantity = parseQuantity(text);
  if ('error' in quantity) return { state: 'da-riscrivere', message: quantity.error };

  const target = unitOf(part);
  const pure = isPure(target);
  let units: Unit[];
  if (quantity.unit === '') {
    if (!pure && quantity.value !== 0) return { state: 'da-riscrivere', message: 'Manca l\'unità di misura.' };
    // «35» per un valore in %, oppure «0,35»: valgono tutti e due. Lo zero è zero in ogni unità.
    units = pure ? [target, ...readUnit('')] : [target];
  } else {
    units = readUnit(quantity.unit).filter((u) => sameDimension(u, target));
    if (units.length === 0) {
      return {
        state: 'sbagliata',
        message: pure
          ? `Qui il risultato è un numero puro: «${quantity.unit}» non ci va.`
          : `L'unità «${quantity.unit}» misura un'altra grandezza: ricontrolla la formula, o le unità che hai semplificato.`,
      };
    }
  }

  const raws = quantity.thousands === undefined ? [quantity.value] : [quantity.value, quantity.thousands];
  const readings: Reading[] = units.flatMap((unit) => raws.map((raw) => ({ raw, unit })));
  const tolerance = toleranceOf(part);
  const right = readings.some(({ raw, unit }) =>
    close(toUnit(raw, unit, target), part.value, tolerance) || isRounding(raw, toUnit(part.value, target, unit)));
  if (right) return { state: 'giusta', message: 'Giusto.' };
  return { state: 'sbagliata', message: explain(part, readings.map(({ raw, unit }) => toUnit(raw, unit, target)), tolerance) };
}

function explain(part: CalcPart, values: number[], tolerance: number): string {
  const tol = part.tol ?? DEFAULT_TOL;
  const known = (part.wrong ?? [])
    .flatMap((w) => values.map((x) => {
      const allowed = w.value === 0 ? tolerance : tol * Math.abs(w.value);
      return { w, near: close(x, w.value, allowed), distance: allowed === 0 ? 0 : Math.abs(x - w.value) / allowed };
    }))
    .filter((c) => c.near)
    .sort((a, b) => a.distance - b.distance)[0];
  if (known) return known.w.message;
  if (part.value === 0) return 'Non è questo il valore.';
  for (const x of values) {
    if (close(-x, part.value, tolerance)) return 'Il modulo è giusto, il segno no: ricontrolla il verso.';
    const power = Math.round(Math.log10(Math.abs(x / part.value)));
    if (Number.isFinite(power) && power !== 0 && close(Math.abs(x) / 10 ** power, Math.abs(part.value), tolerance)) {
      const sign = Math.sign(x) === Math.sign(part.value) ? '' : ' Anche il segno è da ricontrollare.';
      return `Le cifre sono giuste, la potenza di dieci no: ricontrolla le conversioni e i prefissi.${sign}`;
    }
  }
  return 'Non è questo il valore: ricontrolla la formula e i dati.';
}

const APEX = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/** Numero all'italiana, con `digits` cifre significative: «0,0300», «3,60·10⁶». */
export function formatNumber(value: number, digits = 3): string {
  if (value === 0) return '0';
  const [mantissa, exponent] = value.toExponential(digits - 1).split('e') as [string, string];
  const e = Number(exponent);
  const italian = (s: string) => s.replace('.', ',').replace('-', '−');
  if (e >= -2 && e < Math.max(3, digits)) return italian(Number(value.toPrecision(digits)).toFixed(Math.max(0, digits - 1 - e)));
  return `${italian(mantissa)}·10${[...String(e)].map((c) => (c === '-' ? '⁻' : APEX[Number(c)])).join('')}`;
}

/** Il valore atteso, con cifre sufficienti alla sua tolleranza. */
export function expectedText(part: CalcPart): string {
  const digits = Math.max(3, Math.ceil(-Math.log10(part.tol ?? DEFAULT_TOL)) + 1);
  const number = formatNumber(part.value, digits);
  return part.unit === '' ? number : `${number} ${part.unit}`;
}
