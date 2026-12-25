/** Le 28 tracce vere degli esercizi in R nella loro pagina: le formule si disegnano, in Sistemi Operativi `$1` resta shell. */
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { SUBJECTS, type CodeExerciseView, type SubjectId } from '@so/shared';

vi.mock('../src/components/CodeEditor', () => ({ CodeEditor: () => <textarea aria-label="Codice" /> }));

import { CodeExercisePage } from '../src/pages/CodeExercisePage.tsx';
import { SubjectProvider } from '../src/subject.ts';
import { memoryStorage } from './storage.ts';

const DIR = path.join(import.meta.dirname, '../../content/statistica/r');
const ids = fs.readdirSync(DIR).filter((d) => fs.existsSync(path.join(DIR, d, 'trace.md'))).sort();
/** Dollari veri, non formule. */
const MONEY: Record<string, string> = { '2026-02-19-e1': 'in $1000)' };

let view: CodeExerciseView;
beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(view), { headers: { 'content-type': 'application/json' } })));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function show(subject: SubjectId, shown: Partial<CodeExerciseView>): Promise<HTMLElement> {
  view = {
    id: 'x', kind: 'r', title: 'Titolo', chapter: 1, family: 'f', trace: '', originalTrace: '', starter: '', language: 'r', fileName: 'script.R',
    source: { note: 'n', section: 's', link: 'obsidian://x' }, hintCount: 0, ...shown,
  };
  render(<SubjectProvider value={SUBJECTS[subject]}><CodeExercisePage kind={view.kind} id={view.id} /></SubjectProvider>);
  await screen.findByText('Traccia originale');
  return document.querySelector('article')!;
}

test('le tracce sono 28', () => expect(ids).toHaveLength(28));

test.each(ids)('%s: nessuna formula grezza, né nella traccia né in «Traccia originale»', async (id) => {
  const { originalTrace } = JSON.parse(fs.readFileSync(path.join(DIR, id, 'exercise.json'), 'utf8')) as { originalTrace: string };
  const trace = fs.readFileSync(path.join(DIR, id, 'trace.md'), 'utf8');
  const page = await show('statistica', { id, trace, originalTrace });
  await waitFor(() => expect(page.querySelectorAll('.formula-pending')).toHaveLength(0));
  expect([...page.querySelectorAll('.formula-source, [data-unknown]')].map((e) => e.textContent)).toEqual([]);
  const prose = page.cloneNode(true) as HTMLElement;
  prose.querySelectorAll('.formula, code, pre').forEach((e) => e.remove());
  const money = MONEY[id];
  if (money) expect(prose.textContent).toContain(money);
  expect((money ? prose.textContent!.replace(money, '') : prose.textContent!).match(/.{0,20}[$\\].{0,20}/g)).toBeNull();
  // Il titolo della pagina resta l'unico h1.
  expect(page.querySelectorAll('h1')).toHaveLength(1);
});

test('la barra di una probabilità condizionata non perde lo spazio sottile', async () => {
  const trace = fs.readFileSync(path.join(DIR, '2026-04-10-e2', 'trace.md'), 'utf8');
  const page = await show('statistica', { trace });
  await waitFor(() => expect(page.querySelectorAll('.formula').length).toBeGreaterThan(0));
  expect(page.textContent).not.toContain('B,|,A');
});

test('Sistemi Operativi: `$1` e `$2` nella traccia di uno script non diventano una formula', async () => {
  const page = await show('so', { kind: 'script', language: 'bash', trace: 'Stampa $1 e poi x$HOME, y$HOME.', originalTrace: 'Usa a$b e c$d.' });
  expect(page.querySelectorAll('.formula, .formula-pending')).toHaveLength(0);
  expect(page.textContent).toContain('Stampa $1 e poi x$HOME, y$HOME.');
  expect(page.textContent).toContain('Usa a$b e c$d.');
});
