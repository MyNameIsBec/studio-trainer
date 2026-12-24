/** Le tabelle delle note vere di Statistica e Fisica II, come si disegnano nella lezione. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cleanup, render } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { SUBJECTS } from '@so/shared';
import { buildSteps } from '../../server/src/study/lessons.ts';
import { NoteText } from '../src/components/NoteText.tsx';
import { memoryStorage } from './storage.ts';

const VAULT = process.env.SO_VAULT_DIR ?? path.join(os.homedir(), 'Documents/AppuntiObsidian');
const NOTES = [SUBJECTS.statistica, SUBJECTS.fisica].flatMap((subject) => subject.chapters.map((chapter) => ({ subject, chapter, name: `${subject.id} ${chapter.n}` })));

beforeEach(() => { vi.stubGlobal('localStorage', memoryStorage()); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

/** Le righe di tabella del Markdown (anche nelle citazioni), fuori dai blocchi di codice, senza quella dei trattini. */
function tableLines(markdown: string): string[] {
  let fenced = false;
  return markdown.split('\n').map((line) => line.replace(/^\s*(>\s?)+/, '')).filter((line) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    return !fenced && /^\s*\|/.test(line) && !/^[\s|:-]+$/.test(line);
  });
}
/** Solo lettere e cifre: la punteggiatura del Markdown sparisce quando si disegna. */
const words = (text: string): string => text.replace(/[^\p{L}\p{N}]/gu, '');

test.each(NOTES)('$name: ogni riga ha le celle dell’intestazione e tutto il suo testo', ({ subject, chapter }) => {
  const note = fs.readFileSync(path.join(VAULT, chapter.note), 'utf8');
  for (const step of buildSteps(note, chapter.n, undefined, subject)) {
    // Appena disegnate le formule sono ancora il loro sorgente: il testo si può confrontare.
    const { container, unmount } = render(<NoteText text={step.markdown} cover={false} />);
    const rows = [...container.querySelectorAll('table')].flatMap((table) => {
      const columns = table.querySelectorAll('th').length;
      return [...table.querySelectorAll('tr')].map((row) => {
        expect(row.children.length, `${step.sezione}: ${row.textContent}`).toBe(columns);
        return words(row.textContent!);
      });
    });
    expect(rows, step.sezione).toEqual(tableLines(step.markdown).map(words));
    unmount();
  }
});
