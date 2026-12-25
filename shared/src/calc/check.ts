/** Correzione di una risposta: tolleranza, arrotondamenti, unità, errori riconosciuti. */
import { parseQuantity } from './parse.ts';
import { DEFAULT_TOL, type CalcPart } from './types.ts';
import { isPure, plainExponents, readUnit, sameDimension, sameUnit, toUnit, type Unit } from './units.ts';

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
  if (part.integer) return 0;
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

/** Toglie dalla fine un nome ammesso che non è un'unità nota: «63,7 GB» → «63,7». */
function withoutName(part: CalcPart, text: string): string {
  const plain = plainExponents(text.trim());
  for (const name of (part.alsoUnits ?? []).filter((u) => readUnit(u).length === 0).map(plainExponents)) {
    const number = plain.slice(0, -name.length);
    if (plain.toLowerCase().endsWith(name.toLowerCase()) && /\d\s*$/.test(number)) return number;
  }
  return text;
}

/** Una lettura della risposta: il numero come scritto e la sua unità. */
interface Reading { raw: number; unit: Unit; decimals?: number }

export function checkPart(part: CalcPart, text: string): PartCheck {
  if (text.trim() === '') return { state: 'sbagliata', message: 'Nessuna risposta.' };
  const quantity = parseQuantity(withoutName(part, text), part.example && `per esempio ${part.example}`);
  if ('error' in quantity) return { state: 'da-riscrivere', message: quantity.error };

  const target = unitOf(part);
  const pure = isPure(target);
  let units: Unit[];
  if (quantity.unit === '') {
    if (!pure && quantity.value !== 0) return { state: 'da-riscrivere', message: 'Manca l\'unità di misura.' };
    // «35» per un valore in %, oppure «0,35»: valgono tutti e due. Lo zero è zero in ogni unità.
    units = pure ? [target, ...readUnit('')] : [target];
  } else {
    const read = readUnit(quantity.unit);
    const also = (part.alsoUnits ?? []).flatMap(readUnit);
    units = read.some((u) => also.some((a) => sameUnit(u, a))) ? [target] : read.filter((u) => sameDimension(u, target));
    if (units.length === 0 && read.some((u) => also.some((x) => sameDimension(u, x)))) {
      // «55,3 giri/s» dove si contano i giri in un minuto: mai giusta, ma il numero può dire quale errore c'è dietro
      const tolerance = toleranceOf(part);
      return {
        state: 'sbagliata',
        message: close(quantity.value, part.value, tolerance)
          ? `Il numero va bene, l'unità «${quantity.unit}» no.`
          : explain(part, [quantity.value], tolerance),
      };
    }
    if (units.length === 0) {
      return {
        state: 'sbagliata',
        message: part.stated ? `Qui l'unità è «${part.stated}», non «${quantity.unit}».` : pure
          ? `Qui il risultato è un numero puro: «${quantity.unit}» non ci va.`
          : `L'unità «${quantity.unit}» misura un'altra grandezza: ricontrolla la formula, o le unità che hai semplificato.`,
      };
    }
  }

  const raws = [{ raw: quantity.value, decimals: quantity.decimals }, ...(quantity.thousands === undefined ? [] : [{ raw: quantity.thousands, decimals: 0 }])];
  const readings: Reading[] = units.flatMap((unit) => raws.map((r) => ({ ...r, unit })));
  const tolerance = toleranceOf(part);
  const right = readings.filter(({ raw, unit }) =>
    close(toUnit(raw, unit, target), part.value, tolerance) || (!part.integer && isRounding(raw, toUnit(part.value, target, unit))));
  if (right.length > 0) return { state: 'giusta', message: accepted(part, right, target) };
  return { state: 'sbagliata', message: explain(part, readings.map(({ raw, unit }) => toUnit(raw, unit, target)), tolerance) };
}

/** Vero se la risposta è il valore giusto arrotondato alle cifre scritte, che sono almeno tre, o arrivano al terzo decimale. */
function isRounded({ raw, unit, decimals }: Reading, value: number, target: Unit): boolean {
  if (decimals === undefined) return false;
  const exact = toUnit(value, target, unit);
  // posto dell'ultima cifra nell'unità della domanda: «29,9%» arriva al terzo decimale
  const place = decimals - Math.log10(Math.abs(toUnit(1, unit, target) - toUnit(0, unit, target)));
  const significant = raw === 0 ? 0 : Math.floor(Math.log10(Math.abs(raw)) + 1e-9) + 1 + decimals;
  return close(raw, exact, 0.5 * 10 ** -decimals) && (significant >= 3 || place >= 3 - 1e-9);
}

/** L'avviso compare solo se ogni lettura accettata è più vicina all'errore che al valore giusto, e non è quello giusto arrotondato. */
function accepted(part: CalcPart, right: Reading[], target: Unit): string {
  const values = right.map(({ raw, unit }) => toUnit(raw, unit, target));
  const rounded = right.some((r) => isRounded(r, part.value, target));
  const doubt = part.caution?.find((c) => (c.always || !rounded) && values.every((x) => Math.abs(x - c.value) < Math.abs(x - part.value)));
  return doubt ? `Accettato. ${doubt.accepted ?? doubt.message}` : 'Giusto.';
}

const OPPOSITE = 'Il modulo è giusto, il segno no: ricontrolla il verso.';

function explain(part: CalcPart, values: number[], tolerance: number): string {
  const tol = part.tol ?? DEFAULT_TOL;
  const listed = [...(part.wrong ?? []), ...(part.caution ?? []).filter((c) => !part.wrong?.some((w) => w.value === c.value))];
  // il segno opposto è un errore tipico di ogni grandezza con segno: vale anche se l'esercizio non lo elenca
  const signListed = part.value === 0 || listed.some((w) => close(w.value, -part.value, tolerance * 1e-3));
  const wrong = signListed ? listed : [...listed, { value: -part.value, message: OPPOSITE }];
  const causes = wrong
    .flatMap((w) => values.map((x) => {
      // zero è solo zero, o il residuo di un conto: un valore piccolo viene da un altro errore
      const allowed = part.integer ? 0 : w.within ?? (w.value === 0 ? ZERO_RESIDUE * Math.abs(part.value) : tol * Math.abs(w.value));
      return { message: w.message, near: close(x, w.value, allowed), distance: allowed === 0 ? 0 : Math.abs(x - w.value) / allowed };
    }))
    .filter((c) => c.near)
    .sort((a, b) => a.distance - b.distance);
  // più errori possono portare qui, e non si sa quale sia: si nominano tutti, il più vicino per primo
  const messages = [...new Set(causes.map((c) => c.message))];
  if (messages.length > 1) return `Questo valore può venire da errori diversi. ${messages.join(' Oppure: ')}`;
  if (messages.length === 1) return messages[0]!;
  if (part.value === 0) return 'Non è questo il valore.';
  for (const x of values) {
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
  if (part.integer) return String(part.value);
  const digits = Math.max(3, Math.ceil(-Math.log10(part.tol ?? DEFAULT_TOL)) + 1);
  const number = formatNumber(part.value, digits);
  return part.unit === '' ? number : `${number} ${part.unit}`;
}
