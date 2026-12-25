/** Dal testo dello studente a numero e unità. */
import { plainExponents, readUnit } from './units.ts';

/**
 * `thousands`: l'altra lettura di «1.200», che in italiano può essere milleduecento.
 * `decimals`: posto dell'ultima cifra scritta: 3 per «0,300», −1 per «1,42·10^3». Manca se il numero non è scritto in cifre (frazioni).
 */
export interface Quantity { value: number; unit: string; thousands?: number; decimals?: number }

const EXAMPLE = 'per esempio 6,64·10^6 N/C, oppure 6,64e6 N/C';

const TIMES = '[·⋅∙•×xX*]';
const EXPONENT = String.raw`(?:\^|\*\*)\s*[({]?\s*([+-]?\s*\d+)\s*[)}]?`;
/** «·10^6», «×10**6», « 10^6», e «·10-6» di chi copia un apice. */
const POWER = new RegExp(String.raw`^(?:(?:\s*${TIMES}\s*|\s+)10\s*${EXPONENT}|\s*${TIMES}\s*10([+-]\d+))`);
const BARE_POWER = new RegExp(String.raw`^10\s*${EXPONENT}`);
/** «6,64.10^6»: il punto prima di «10^» è una moltiplicazione. */
const DOT_POWER = /^(\d[\d.,]*)\.10(?=\s*(?:\^|\*\*))/;
/** Il verso detto a parole, dopo o al posto dell'unità. */
const DIRECTION = /(?:^|[\s(,])(?:verso|destra|sinistra|(?:in |l['’])?(?:alto|basso)|su|giù|uscente|entrante|attrattiva|repulsiva)(?=$|[\s).,])/iu;
const DIGITS = /^(?:\d{1,3}(?:[ \u00a0\u2009\u202f'’]\d{3})+(?!\d)(?:[.,]\d+)?|\d[\d.,]*|[.,]\d+)/;

/** Le cifre di un numero scritto all'italiana o all'inglese; `null` se i separatori non hanno senso. */
function readDigits(raw: string): { value: number; thousands?: number } | null {
  const s = raw.replace(/[ \u00a0\u2009\u202f'’]/g, '');
  const separators = s.replace(/\d/g, '');
  const grouped = (sep: string) => new RegExp(String.raw`^\d{1,3}(?:[${sep}]\d{3})+$`);
  if (separators.length <= 1) {
    const value = Number(s.replace(',', '.'));
    return /^[1-9]\d{0,2}\.\d{3}$/.test(s) ? { value, thousands: Number(s.replace('.', '')) } : { value };
  }
  const last = separators.at(-1)!;
  const first = separators[0]!;
  if (last === first) return grouped(first).test(s) ? { value: Number(s.replaceAll(first, '')) } : null;
  // due segni diversi: l'ultimo è quello dei decimali
  const cut = s.lastIndexOf(last);
  const whole = s.slice(0, cut);
  return grouped(first).test(whole) ? { value: Number(`${whole.replaceAll(first, '')}.${s.slice(cut + 1)}`) } : null;
}

const int = (s: string): number => Number(s.replace(/\s/g, ''));

/** Cifre dopo la virgola; un separatore ripetuto divide le migliaia. */
function decimalsOf(raw: string): number {
  const last = Math.max(raw.lastIndexOf(','), raw.lastIndexOf('.'));
  return last < 0 || raw.indexOf(raw[last]!) !== last ? 0 : raw.slice(last + 1).replace(/\D/g, '').length;
}

/** `example`: come scrivere la risposta, nei messaggi. */
export function parseQuantity(text: string, example = EXAMPLE): Quantity | { error: string } {
  const unreadable = { error: `Non riesco a leggere il numero: scrivilo ${example}.` };
  let s = plainExponents(text.trim()).replace(/[−–—]/g, '-');
  // «E = 3,6·10^6 N/C»: conta ciò che segue l'uguale; «(-46,7) N»: le parentesi non contano
  s = s.replace(/^.*[=≈≃~∼]/s, '').trim().replace(/^\(\s*([+-]?\s*[\d.,]+)\s*\)/, '$1');
  if (s === '') return { error: 'Manca il risultato.' };

  const sign = /^([+-])\s*/.exec(s);
  if (sign) s = s.slice(sign[0].length);
  const factor = sign?.[1] === '-' ? -1 : 1;
  s = s.replace(DOT_POWER, '$1·10');

  let quantity: { value: number; thousands?: number };
  let decimals: number | undefined;
  const bare = BARE_POWER.exec(s);
  if (bare) {
    quantity = { value: Number(`1e${int(bare[1]!)}`) };
    s = s.slice(bare[0].length);
  } else {
    const digits = DIGITS.exec(s);
    // un punto o una virgola in fondo è punteggiatura
    const raw = digits?.[0].replace(/[.,]$/, '') ?? '';
    const read = raw === '' ? null : readDigits(raw);
    if (!read) return unreadable;
    quantity = read;
    decimals = decimalsOf(raw);
    s = s.slice(raw.length).replace(/^[.,](?=\s|$)/, '');
    const ratio = /^\s*\/\s*(\d+(?:[.,]\d+)?)/.exec(s);
    const power = /^\s*[eE]([+-]?\d+)/.exec(s) ?? POWER.exec(s);
    if (ratio) {
      const by = Number(ratio[1]!.replace(',', '.'));
      if (by === 0) return unreadable;
      quantity = { value: read.value / by };
      decimals = undefined;
      s = s.slice(ratio[0].length);
    } else if (power) {
      const e = int((power[1] ?? power[2])!);
      // passando dal testo il risultato è lo stesso numero di «6.64e6»
      const scaled = (x: number): number => Number(`${x}e${e}`);
      quantity = { value: scaled(read.value), ...(read.thousands === undefined ? {} : { thousands: scaled(read.thousands) }) };
      decimals -= e;
      s = s.slice(power[0].length);
    }
  }
  if (!Number.isFinite(quantity.value)) return unreadable;

  // «6,64·10^6·N/C»: il segno di prodotto prima dell'unità non conta
  const unit = s.trim().replace(/[.,;]$/, '').replace(/^[·⋅∙•×*]\s*(?=[\p{L}°]|1\s*\/\s*\p{L})/u, '').trim();
  // «347 1/s»: l'uno fa parte dell'unità
  if (/^[·⋅∙•×xX*^\d]/.test(unit) && !/^1\s*\/\s*[\p{L}(]/u.test(unit)) return unreadable;
  if (readUnit(unit).length === 0 && DIRECTION.test(unit))
    return { error: 'Scrivi solo numero e unità: il verso, se è chiesto, si dà con il segno (quello positivo è scritto nella domanda).' };
  if (readUnit(unit).length === 0) return { error: `Non riconosco l'unità «${unit}»: scrivi il risultato ${example}.` };
  return {
    value: factor * quantity.value, unit, ...(decimals === undefined ? {} : { decimals }),
    ...(quantity.thousands === undefined ? {} : { thousands: factor * quantity.thousands }),
  };
}
