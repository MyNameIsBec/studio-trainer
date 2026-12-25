/** Ogni testo degli esercizi di calcolo, come lo mostra la pagina: nessuna formula resta non riconosciuta o non disegnabile. */
import katex from 'katex';
import { describe, expect, test } from 'vitest';
import { FISICA } from '../../server/src/calc/fisica/index.ts';
import { loadStatistica } from '../../server/src/calc/statistica/index.ts';
import { loadConfig } from '../../server/src/config.ts';
import { parseNote, type NoteToken } from '../src/note-markdown.ts';

/** Le formule del testo; il resto non deve contenere `$` o comandi LaTeX rimasti fuori. */
function formulas(tokens: NoteToken[], text: string): { tex: string; display: boolean }[] {
  return tokens.flatMap((t) => {
    if (t.type === 'formula' || t.type === 'formulaBlock') return [{ tex: (t as unknown as { tex: string }).tex, display: t.type === 'formulaBlock' }];
    if (t.type === 'list') return (t as unknown as { items: { tokens: NoteToken[] }[] }).items.flatMap((i) => formulas(i.tokens, text));
    if (t.type === 'table') {
      const { header, rows } = t as unknown as { header: { tokens: NoteToken[] }[]; rows: { tokens: NoteToken[] }[][] };
      return [header, ...rows].flat().flatMap((cell) => formulas(cell.tokens, text));
    }
    // il codice R si mostra com'è
    if (t.type === 'code' || t.type === 'codespan') return [];
    if ('tokens' in t && t.tokens) return formulas(t.tokens, text);
    expect(t.raw, `formula non riconosciuta in: ${text}`).not.toMatch(/[$\\]/);
    return [];
  });
}

describe.each([...FISICA, ...loadStatistica(loadConfig({}).contentDir)].map((e) => [e.id, e] as const))('%s', (_id, e) => {
  test('le formule si leggono e si disegnano', () => {
    const texts = [0, 1, 2, 3, 4, 5].flatMap((seed) => {
      const i = e.instance(seed);
      return [i.text, ...i.steps, ...i.parts.flatMap((p) => [p.label, ...[...(p.wrong ?? []), ...(p.caution ?? [])].map((w) => w.message)])];
    });
    const law = [...(e.law ? [e.law.question, ...e.law.options, ...e.law.why] : []), ...(e.richiamo ? [e.richiamo] : [])];
    for (const text of new Set([...texts, ...law])) {
      for (const { tex, display } of formulas(parseNote(text), text))
        expect(() => katex.renderToString(tex, { displayMode: display, throwOnError: true, strict: 'ignore' }), text).not.toThrow();
    }
  });
});
