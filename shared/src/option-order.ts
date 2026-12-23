/**
 * Ordine in cui mostrare le opzioni di una domanda, perché non se ne impari il posto. Si mescola solo ciò che si
 * vede: risposte, correzione e salvataggi usano sempre gli indici originali.
 */
import { mulberry32, shuffle } from './rng.ts';

const NOUN = '(?:opzion[ei]|rispost[ae]|alternativ[ae]|affermazion[ei])';
const ORDINAL = '(?:prim|second|terz|quart|ultim)[aoei]';

/** Un'opzione che parla delle altre, o del loro posto («Tutte le precedenti», «La prima e la terza»). */
const REFERS_TO_OTHERS = [
  new RegExp(`\\b(?:tutt[ei]|nessun[ao]|entramb[ei])\\b.{0,20}\\b(?:precedenti|opzioni|risposte|alternative|affermazioni)\\b`, 'i'),
  /^(?:tutte|nessuna|entrambe) (?:le |delle |di )?(?:altre|queste|quelle|precedenti)(?=$|[.,;]| sono\b)/i,
  new RegExp(`\\b${ORDINAL} e (?:la |il |le |l['’])?${ORDINAL}\\b`, 'i'),
  new RegExp(`\\b${NOUN} (?:precedent|successiv|seguent|sopra\\b|di sopra\\b)`, 'i'),
  new RegExp(`\\b${NOUN} (?:\\([a-dA-D]\\)|[A-D](?![\\p{L}'’]))`, 'u'),
  /\bsia la \(?[a-d]\)? che\b/i,
  /\ble (?:prime|ultime) (?:due|tre)(?=$|[.,;])/i,
];

/** FNV-1a a 32 bit. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/**
 * Indici originali nell'ordine di visualizzazione. Stessa domanda e stessa presentazione: stesso ordine.
 * `presentation` `null`: l'ordine del file. I vero/falso, e le domande con un'opzione che parla delle altre, restano fermi.
 */
export function optionOrder(
  question: { id: string; type: 'mcq' | 'tf'; options: readonly string[] }, presentation: number | string | null,
): number[] {
  const indices = question.options.map((_, i) => i);
  if (presentation === null || question.type === 'tf' || question.options.some((o) => REFERS_TO_OTHERS.some((re) => re.test(o)))) return indices;
  return shuffle(mulberry32(hash(`${question.id}|${presentation}`)), indices);
}
