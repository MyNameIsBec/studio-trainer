/** Markdown delle note del vault: HTML disattivato, formule `$…$` e wikilink `[[nota|testo]]`. */
import { Marked, Tokenizer, type Token, type Tokens } from 'marked';
import { lessonPath, obsidianLink, SUBJECTS, type SubjectProfile } from '@so/shared';

/** Le celle di una riga di tabella, contate come fa marked: "\|" non separa. */
const cellCount = (row: string): number => row.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '').split(/(?<!\\)\|/).length;

/** Dove una `|` può essere testo: prima nel codice (`x|y`), poi nelle formule ($P(T > |t|)$). */
const BAR_SPANS = [/(?<!`)(`+)(?!`).*?[^`]\1(?!`)/g, /\$(?![\s$])(?:\\.|[^\\$`])+?(?<!\s)\$(?!\d)/g];

/** Una riga con più celle dell'intestazione ne perderebbe il testo: si proteggono le `|` di un codice o di una formula per volta, finché le celle tornano. */
function fitRow(row: string, columns: number): string {
  let excess = cellCount(row) - columns;
  for (const spans of BAR_SPANS) {
    if (excess <= 0) break;
    row = row.replace(spans, (span) => {
      const bars = span.match(/(?<!\\)\|/g)?.length ?? 0;
      if (bars > excess) return span;
      excess -= bars;
      return span.replace(/(?<!\\)\|/g, '\\|');
    });
  }
  return row;
}

/** Una formula nel testo. Come in Obsidian: niente spazi accanto ai `$` e nessuna cifra dopo, così "$5 o $6" resta testo. */
const INLINE_FORMULA = /\$(?![\s$])((?:\\.|[^\\$\n])+?)(?<!\s)\$(?!\d)/;
const FORMULA_AT_START = new RegExp(`^${INLINE_FORMULA.source}`);

/** Un testo semplice diviso in pezzi: quelli di posto dispari sono formule, senza i `$`. */
export const splitFormulas = (text: string): string[] => text.split(INLINE_FORMULA);

// Istanza propria: su quella globale `$1` nelle tracce degli esercizi diventerebbe una formula.
const notes = new Marked({
  gfm: true,
  tokenizer: {
    html: () => undefined,
    tag: () => undefined,
    table(src) {
      const table = Tokenizer.prototype.table.call(this, src);
      if (!table) return undefined;
      const fitted = table.raw.split('\n').map((row, i) => (i < 2 ? row : fitRow(row, table.header.length))).join('\n');
      return fitted === table.raw ? table : { ...Tokenizer.prototype.table.call(this, fitted)!, raw: table.raw };
    },
  },
  extensions: [
    {
      name: 'formulaBlock', level: 'block',
      start: (src) => src.match(/^\$\$/m)?.index,
      tokenizer(src) {
        const m = /^\$\$([\s\S]+?)\$\$[ \t]*(?:\n+|$)/.exec(src);
        return m ? { type: 'formulaBlock', raw: m[0], tex: m[1]!.trim() } : undefined;
      },
    },
    {
      name: 'formula', level: 'inline',
      start: (src) => src.indexOf('$'),
      tokenizer(src) {
        const m = FORMULA_AT_START.exec(src);
        return m ? { type: 'formula', raw: m[0], tex: m[1]! } : undefined;
      },
    },
    {
      name: 'wikilink', level: 'inline',
      start: (src) => src.indexOf('[['),
      tokenizer(src) {
        const m = /^\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/.exec(src);
        return m ? { type: 'wikilink', raw: m[0], target: m[1]!.trim(), label: (m[2] ?? m[1]!).trim() } : undefined;
      },
    },
  ],
});

export type NoteToken = Token | Tokens.Generic;

export const parseNote = (text: string): NoteToken[] => notes.lexer(text);

/** Nota di teoria → lezione nell'app (alla sezione citata, se c'è); ogni altra nota → Obsidian. */
export function wikilinkHref(target: string, label: string, { chapters, lab, numbering, prefix }: SubjectProfile = SUBJECTS.so): string {
  const [file = ''] = target.split('#');
  if (lab && `${file}.md` === lab.note) return lessonPath(lab.chapter, 'lab.1', false, prefix);
  const chapter = chapters.find((c) => c.note === `${file}.md` || c.note.endsWith(`/${file}.md`));
  if (!chapter) return obsidianLink(target);
  const anchor = target.slice(file.length);
  // "[[nota#5. Titolo]]" in una nota che numera da 1 è la sezione 3.5 del capitolo 3.
  const own = numbering === 'capitolo' ? /^#(\d+)\.\s/.exec(anchor)?.[1] : undefined;
  const section = numbering === 'capitolo' ? own && `${chapter.n}.${own}` : /\d+(?:\.\d+)+/.exec(`${anchor} ${label}`)?.[0];
  return section?.startsWith(`${chapter.n}.`) ? lessonPath(chapter.n, section, true, prefix) : `${prefix}/studia/${chapter.n}`;
}

export const isSafeHref = (href: string): boolean => /^(https?:|obsidian:|mailto:|\/|#)/i.test(href);

/** Parole in grassetto solo per enfasi: coprirle toglierebbe senso alla frase senza far ricordare nulla. */
const EMPHASIS = new Set(['non', 'e', 'o', 'solo', 'tutti', 'tutte', 'prima', 'dopo', 'quando', 'dove', 'quale', 'quali', 'sua', 'altro', 'altri', 'più', 'una', 'uno', 'un', 'se', 'fuori', 'dentro', 'sempre', 'mai', 'raramente', 'funziona', 'limite']);

/** Valori, non termini: numeri, intervalli e letterali del codice. */
const LITERAL = /^(?:-?\d+(?:\s*(?:e|o|-|–)\s*\d+)?|true|false|null|void)$/i;

/** Oltre questa lunghezza il grassetto è una frase intera: coperta, non resterebbe nulla da cui ricordarla. */
const MAX_TERM = 60;

const contains = (tokens: NoteToken[], types: string[]): boolean =>
  tokens.some((t) => types.includes(t.type) || ('tokens' in t && t.tokens !== undefined && contains(t.tokens, types)));

function isKeyTerm(strong: Tokens.Strong): boolean {
  const text = strong.text.trim();
  // Una o due lettere non si indovinano, a meno che siano una sigla ("PC", "V").
  if (text.length <= 2 && !/^\p{Lu}+$/u.test(text)) return false;
  // "(a)", "(b)"… numerano una figura; chi finisce con un segno è un titoletto ("Dimensione del quanto.").
  return text.length <= MAX_TERM && !/^\(\w\)$/.test(text) && !/[.:?!]$/.test(text) && !LITERAL.test(text) && !EMPHASIS.has(text.toLowerCase()) && !contains(strong.tokens, ['codespan', 'formula']);
}

/** Fine di una frase: punto seguito da una maiuscola, non quello di "es." o di "3.5". */
const SENTENCE_END = /(?<!\b(?:es|ecc|cfr|v|pag|cap))[.!?][)»"”]*\s+(?=[(«"“]*\p{Lu})/gu;
/** Dopo un'etichetta, ovunque: "**Zombie**: …", "**Attesa** (wait): …"; in testa a una voce anche "**0** → …" e "**Orfano** - …". */
const LABEL = /^\s*(?:\([^)]*\)\s*)?:/;
const ITEM_LABEL = /^\s*(?:\([^)]*\)\s*)?[-–—→](?=\s)/;
/** "l'**attesa attiva**: …", "in **deadlock**: …": retto da un articolo o da una preposizione è un termine, non un'etichetta. */
const GOVERNED = /(?:(?<!\p{L})(?:il|lo|la|un|uno|una|in|di)\s+|(?<!\p{L})(?:l|un)['’])$/iu;

/** "… è detto", "si dice che è in una", "si definiscono": subito dopo c'è il nome della cosa ("detto anche" dà solo un sinonimo). */
const NAMED = /(?:\bdett[oaie](?! anche)|\bchiamat[oaie]|\bsi (?:dic(?:e|ono)|chiama(?:no)?|definisc(?:e|ono)|parla))\b[^,;:]{0,30}$/iu;
/** ", il **quanto**." o ": **deadlock** (…)": il nome chiude la frase che lo descrive. */
const APPOSITION = /(?::\s+|,\s+(?:cioè )?(?:il |lo |la |l['’]|i |gli |le ))$/u;
/** "**scheduler** è il componente che…": comincia la definizione. */
const DEFINITION = /^\s*(?:\([^)]*\)\s*)?(?:è|sono) (?:un[oa]? |un['’]|il |lo |la |l['’]|i |gli |le )/u;

/** Quanto un grassetto sembra il termine definito dalla frase: conta il segno più forte, a parità vince il primo. */
function definedness(before: string, after: string): number {
  if (NAMED.test(before)) return 3;
  if (DEFINITION.test(after)) return 2;
  return APPOSITION.test(before) && /^\s*(?:\([^)]*\)\s*)?(?:[.;]|$)/.test(after) ? 1 : 0;
}

/** I termini di un paragrafo o di una voce: al più uno per frase, quello che la frase definisce o il primo; con più buchi la frase perde senso. */
function termsOfBlock(tokens: NoteToken[], inItem: boolean): NoteToken[] {
  let text = '';
  const bold: { token: NoteToken; start: number; end: number }[] = [];
  const read = (list: NoteToken[], coverable: boolean): void => {
    for (const t of list) {
      const start = text.length;
      // Codice e formule possono aprire una frase, e la loro punteggiatura non ne chiude una.
      if (t.type === 'codespan' || t.type === 'formula') text += 'X';
      else if ('tokens' in t && t.tokens) read(t.tokens, coverable && t.type !== 'link' && t.type !== 'strong');
      else text += 'text' in t ? String(t.text) : t.type === 'wikilink' ? 'X' : ' ';
      if (coverable && t.type === 'strong') bold.push({ token: t, start, end: text.length });
    }
  };
  read(tokens, true);
  const ends = [...text.matchAll(SENTENCE_END)].map((m) => m.index + 1);
  const best = new Map<number, { token: NoteToken; score: number }>();
  for (const { token, start, end } of bold) {
    const after = text.slice(end);
    const sentence = ends.filter((e) => e <= start).length;
    const before = text.slice(sentence === 0 ? 0 : ends[sentence - 1], start);
    const label = (LABEL.test(after) && !GOVERNED.test(before)) || (inItem && text.slice(0, start).trim() === '' && ITEM_LABEL.test(after));
    if (label || !isKeyTerm(token as Tokens.Strong)) continue;
    const score = definedness(before, after);
    if (score > (best.get(sentence)?.score ?? -1)) best.set(sentence, { token, score });
  }
  return [...best.values()].map((b) => b.token);
}

/** I grassetti da coprire, in ordine: solo nel testo, mai in titoli, tabelle, link, codice e formule. */
export function keyTerms(tokens: NoteToken[]): Set<NoteToken> {
  const found = new Set<NoteToken>();
  const visit = (list: NoteToken[], inItem = false): void => {
    for (const t of list) {
      if (t.type === 'list') (t as Tokens.List).items.forEach((item) => visit(item.tokens, true));
      else if (t.type === 'blockquote') visit(t.tokens ?? []);
      else if ((t.type === 'paragraph' || t.type === 'text') && t.tokens) {
        // Un paragrafo tutto in grassetto fa da titolo.
        if (t.type === 'paragraph' && t.tokens.length === 1 && t.tokens[0]!.type === 'strong') continue;
        termsOfBlock(t.tokens, inItem).forEach((term) => found.add(term));
      }
    }
  };
  visit(tokens);
  return found;
}
