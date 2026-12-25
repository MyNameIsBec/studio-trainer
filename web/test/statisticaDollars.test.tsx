/**
 * In Statistica `$` è sia formula sia R: `dati$x + dati$y` fuori dal codice diventerebbe la formula «x + dati».
 * Nella banca il `$` sta quindi solo fra backtick, salvo le formule volute, elencate qui una per una.
 */
import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';
import { splitFormulas } from '../src/note-markdown.ts';

interface Q { id: string; stem: string; options: string[]; spiegazione: string }

/** Id della domanda → formule volute, senza i `$`. */
const WANTED: Record<string, string[]> = {};

/** I `$` fuori dal codice che non fanno parte di una formula voluta: il pezzo di testo in cui stanno. */
function strayDollars(text: string, wanted: string[] = []): string[] {
  return text.split(/```[\s\S]*?```|``.+?``|`[^`]+`/)
    .flatMap((prose) => splitFormulas(prose).filter((piece, i) => (i % 2 === 1 ? !wanted.includes(piece) : piece.includes('$'))));
}

test('il controllo vede il `$` di R fuori dal codice, e lascia stare codice e formule volute', () => {
  expect(strayDollars('La somma dati$x + dati$y')).toEqual(['x + dati']);
  expect(strayDollars('La colonna dati$x')).toEqual(['La colonna dati$x']);
  expect(strayDollars('Con `dati$x + dati$y`, o ``d$`a b` ``, o\n```r\nd$x\nd$y\n```')).toEqual([]);
  expect(strayDollars('La media $\\mu$ di `d$x`', ['\\mu'])).toEqual([]);
});

// La banca arriva con un altro ramo: finché non c'è, non c'è nulla da controllare.
const dir = path.join(import.meta.dirname, '../../content/statistica/theory');
const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')) : [];

test.skipIf(files.length === 0)('banca di Statistica: nessun `$` fuori dal codice, salvo le formule volute', () => {
  const found = files.flatMap((file) => (JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as { questions: Q[] }).questions)
    .flatMap((q) => [q.stem, ...q.options, q.spiegazione].flatMap((text) => strayDollars(text, WANTED[q.id])).map((piece) => `${q.id}: ${piece}`));
  expect(found).toEqual([]);
});
