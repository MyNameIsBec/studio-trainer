import { expect, test } from 'vitest';
import { CHAPTERS, chapterTitle, obsidianLink } from '../src/index.ts';

test('13 capitoli con i titoli delle note', () => {
  expect(CHAPTERS).toHaveLength(13);
  expect(CHAPTERS[6]).toEqual({
    n: 7,
    title: 'Gestione della Memoria Virtuale',
    note: 'Sistemi Operativi/Teoria/07 - Gestione della Memoria Virtuale.md',
  });
  expect(chapterTitle(12)).toBe('Linux Scripting');
});

test('obsidianLink codifica il percorso senza .md', () => {
  expect(obsidianLink('Sistemi Operativi/Teoria/07 - Gestione della Memoria Virtuale.md')).toBe(
    'obsidian://open?vault=AppuntiObsidian&file=Sistemi%20Operativi%2FTeoria%2F07%20-%20Gestione%20della%20Memoria%20Virtuale',
  );
});

test('chapterTitle rifiuta capitoli inesistenti', () => {
  expect(() => chapterTitle(14)).toThrow(RangeError);
});
