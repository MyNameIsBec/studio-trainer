/** Ogni testo delle domande di Fisica, diviso come lo divide la pagina: nessuna formula resta non riconosciuta o non disegnabile. */
import fs from 'node:fs';
import path from 'node:path';
import katex from 'katex';
import { expect, test } from 'vitest';
import { splitFormulas } from '../src/note-markdown.ts';

interface Q { id: string; stem: string; options: string[]; spiegazione: string }
const dir = path.join(import.meta.dirname, '../../content/fisica/theory');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));

test.each(files)('%s', (file) => {
  const { questions } = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as { questions: Q[] };
  expect(questions.length).toBeGreaterThan(0);
  for (const q of questions) {
    for (const text of [q.stem, ...q.options, q.spiegazione]) {
      splitFormulas(text).forEach((piece, i) => {
        if (i % 2 === 0) expect(piece, `${q.id}: formula non riconosciuta`).not.toMatch(/[$\\^_`]/);
        else expect(() => katex.renderToString(piece, { throwOnError: true, strict: 'error' }), `${q.id}: ${piece}`).not.toThrow();
      });
    }
  }
});
