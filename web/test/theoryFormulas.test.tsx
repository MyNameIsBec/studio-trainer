/** Ogni testo delle domande di Fisica, diviso come lo divide la pagina: nessuna formula resta non riconosciuta o non disegnabile. */
import fs from 'node:fs';
import path from 'node:path';
import katex from 'katex';
import { expect, test } from 'vitest';
import { splitFormulas } from '../src/note-markdown.ts';

interface Q { id: string; stem: string; options: string[]; spiegazione: string }
const dir = path.join(import.meta.dirname, '../../content/fisica/theory');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));

function expectDrawable(id: string, text: string): void {
  splitFormulas(text).forEach((piece, i) => {
    if (i % 2 === 0) expect(piece, `${id}: formula non riconosciuta`).not.toMatch(/[$\\^_`]/);
    else expect(() => katex.renderToString(piece, { throwOnError: true, strict: 'error' }), `${id}: ${piece}`).not.toThrow();
  });
}

test.each(files)('%s', (file) => {
  const { questions } = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as { questions: Q[] };
  expect(questions.length).toBeGreaterThan(0);
  for (const q of questions) for (const text of [q.stem, ...q.options, q.spiegazione]) expectDrawable(q.id, text);
});

test.each(['fisica', 'statistica'])('errata.json di %s: gli avvisi delle lezioni', (subject) => {
  const { voci } = JSON.parse(fs.readFileSync(path.join(dir, '../..', subject, 'errata.json'), 'utf8')) as { voci: { voce: string; nota: string; giusto: string }[] };
  expect(voci.length).toBeGreaterThan(0);
  // il codice fra apici inversi non è una formula
  for (const { voce, nota, giusto } of voci) for (const text of [nota, giusto]) {
    const plain = text.replace(/`[^`]+`/g, '');
    expectDrawable(voce, plain);
    expect(plain, `${voce}: il riquadro non disegna il grassetto`).not.toContain('**');
  }
});
