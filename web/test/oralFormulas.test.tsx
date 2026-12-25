/** Ogni testo delle domande d'orale, letto come lo legge la pagina: nessuna formula resta non riconosciuta o non disegnabile. */
import fs from 'node:fs';
import path from 'node:path';
import katex from 'katex';
import { expect, test } from 'vitest';
import type { OralQuestion } from '@so/shared';
import { parseNote, type NoteToken } from '../src/note-markdown.ts';

const dir = path.join(import.meta.dirname, '../../content/fisica/orale');

function check(tokens: NoteToken[], where: string): void {
  for (const t of tokens) {
    if (t.type === 'formula' || t.type === 'formulaBlock') {
      expect(() => katex.renderToString((t as unknown as { tex: string }).tex, { throwOnError: true, strict: 'error' }), `${where}: ${t.raw}`).not.toThrow();
    } else if (t.type === 'list') (t as unknown as { items: { tokens: NoteToken[] }[] }).items.forEach((i) => check(i.tokens, where));
    else if ('tokens' in t && t.tokens) check(t.tokens, where);
    else if ('text' in t) expect(t.text, `${where}: formula non riconosciuta`).not.toMatch(/[$\\^_`*]/);
  }
}

const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
test('un file per capitolo', () => expect(files).toHaveLength(8));
test.each(files)('%s', (file) => {
  const { questions } = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as { questions: OralQuestion[] };
  for (const q of questions) {
    // La domanda si mostra come testo semplice.
    expect(q.question, q.id).not.toMatch(/[$\\^_`*]/);
    for (const text of [...q.points.map((p) => p.text), ...q.answer, ...q.followUps.flatMap((f) => [f.question, f.answer]), q.mistake, q.noteError ?? '']) {
      check(parseNote(text), q.id);
      // Una formula in mezzo a una riga non può andare a capo: quelle lunghe stanno da sole.
      for (const [, tex] of text.replace(/\$\$[^$]+\$\$/g, '').matchAll(/\$([^$]+)\$/g)) expect(tex!.replace(/\\[a-zA-Z]+|[{}^_\s]/g, 'x').length, `${q.id}: ${tex}`).toBeLessThan(75);
    }
    for (const p of q.answer.filter((a) => a.includes('$$'))) expect(p, `${q.id}: una formula in evidenza è un paragrafo a sé`).toMatch(/^\$\$[^$]+\$\$$/);
  }
});
