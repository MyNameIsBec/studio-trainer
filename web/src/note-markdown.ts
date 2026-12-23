/** Markdown delle note del vault: HTML disattivato, formule `$…$` e wikilink `[[nota|testo]]`. */
import { Marked, type Token, type Tokens } from 'marked';
import { CHAPTERS, lessonPath, obsidianLink } from '@so/shared';

// Istanza propria: su quella globale `$1` nelle tracce degli esercizi diventerebbe una formula.
const notes = new Marked({
  gfm: true,
  tokenizer: { html: () => undefined, tag: () => undefined },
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
        // Come in Obsidian: niente spazi accanto ai `$` e nessuna cifra dopo, così "$5 o $6" resta testo.
        const m = /^\$(?![\s$])((?:\\.|[^\\$\n])+?)(?<!\s)\$(?!\d)/.exec(src);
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
export function wikilinkHref(target: string, label: string): string {
  const [file = ''] = target.split('#');
  const chapter = CHAPTERS.find((c) => c.note === `${file}.md` || c.note.endsWith(`/${file}.md`));
  if (!chapter) return obsidianLink(target);
  const section = /\d+(?:\.\d+)+/.exec(`${target.slice(file.length)} ${label}`)?.[0];
  return section?.startsWith(`${chapter.n}.`) ? lessonPath(chapter.n, section, true) : `/studia/${chapter.n}`;
}

export const isSafeHref = (href: string): boolean => /^(https?:|obsidian:|mailto:|\/|#)/i.test(href);

/** Parole in grassetto solo per enfasi: coprirle toglierebbe senso alla frase senza far ricordare nulla. */
const EMPHASIS = new Set(['non', 'e', 'o', 'solo', 'tutti', 'tutte', 'prima', 'dopo', 'quando', 'dove', 'quale', 'quali', 'sua', 'altro', 'altri', 'più', 'una', 'uno', 'un', 'se']);

/** Oltre questa lunghezza il grassetto è una frase intera: coperta, non resterebbe nulla da cui ricordarla. */
const MAX_TERM = 60;

const contains = (tokens: NoteToken[], types: string[]): boolean =>
  tokens.some((t) => types.includes(t.type) || ('tokens' in t && t.tokens !== undefined && contains(t.tokens, types)));

function isKeyTerm(strong: Tokens.Strong): boolean {
  const text = strong.text.trim();
  // "(a)", "(b)"… numerano una figura.
  return text.length <= MAX_TERM && !/^\(\w\)$/.test(text) && !text.endsWith(':') && !EMPHASIS.has(text.toLowerCase()) && !contains(strong.tokens, ['codespan', 'formula']);
}

/** I grassetti da coprire: solo nel testo, mai in titoli, tabelle, link, codice e formule. */
export function keyTerms(tokens: NoteToken[]): Set<NoteToken> {
  const found = new Set<NoteToken>();
  const visit = (list: NoteToken[]): void => {
    for (const t of list) {
      if (t.type === 'heading' || t.type === 'table' || t.type === 'link') continue;
      // Un paragrafo tutto in grassetto fa da titolo.
      if (t.type === 'paragraph' && t.tokens?.length === 1 && t.tokens[0]!.type === 'strong') continue;
      if (t.type === 'strong') {
        if (isKeyTerm(t as Tokens.Strong)) found.add(t);
      } else if (t.type === 'list') (t as Tokens.List).items.forEach((item) => visit(item.tokens));
      else if ('tokens' in t && t.tokens) visit(t.tokens);
    }
  };
  visit(tokens);
  return found;
}
