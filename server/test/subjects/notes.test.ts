/** Le note vere di Statistica e Fisica II, divise in tappe. */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { parseStudyRef, SUBJECTS } from '@so/shared';
import { splitNote } from '../../../scripts/theory-sections.ts';
import { loadConfig } from '../../src/config.ts';
import { buildSteps, chapterBlocks, plain } from '../../src/study/lessons.ts';

const VAULT = loadConfig({}).vaultDir;
const NOTES = [SUBJECTS.statistica, SUBJECTS.fisica].flatMap((subject) => subject.chapters.map((chapter) => ({ subject, chapter, name: `${subject.id} ${chapter.n}` })));

test('numerazione del capitolo: "## 5. Titolo" è la sezione 3.5, tutto il resto è testo', () => {
  const md = ['# Titolo', 'riferimento', '---', '## 5. ANOVA', 'x', '### Il modello', 'y', '### 8.3 Weibull', 'z', '#### 1.2.3 Passo', '```r', '## 6. commento', '```',
    '## 6. Altra', 'w', '## Riepilogo', 'fine'].join('\n');
  const blocks = splitNote(md, 3);
  expect(blocks.map((b) => [b.sezione, b.title])).toEqual([[null, ''], [null, 'Titolo'], ['3.5', 'ANOVA'], ['3.6', 'Altra'], [null, 'Riepilogo']]);
  expect(blocks[2]!.text).toBe(['x', '### Il modello', 'y', '### 8.3 Weibull', 'z', '#### 1.2.3 Passo', '```r', '## 6. commento', '```'].join('\n'));
  // Senza capitolo la stessa nota resta com'era per Sistemi Operativi.
  expect(splitNote(md).map((b) => b.sezione)).toEqual([null, null, null, '8.3', '1.2.3', null, null]);
});

describe.each(NOTES)('$name', ({ subject, chapter }) => {
  const note = fs.readFileSync(path.join(VAULT, chapter.note), 'utf8');
  const steps = buildSteps(note, chapter.n, undefined, subject);
  const all = splitNote(note, chapter.n);

  test('più di una tappa, una sezione per tappa, riferimenti leggibili', () => {
    expect(steps.length).toBeGreaterThan(1);
    const covered = steps.flatMap((s) => s.sezioni);
    expect(new Set(covered).size).toBe(covered.length);
    expect(covered).toEqual(chapterBlocks(note, chapter.n, subject).flatMap((b) => b.sezione ?? []));
    // I titoli si leggono anche dove le formule non si disegnano.
    for (const s of steps) expect(s.title).not.toMatch(/[$\\`]/);
    for (const sezione of covered) expect(parseStudyRef(sezione)).toEqual({ chapter: chapter.n, sezione });
  });

  test('nessun testo perso e niente due volte, tranne le sezioni escluse', () => {
    const excluded = new Set(all.filter((b) => chapter.exclude?.includes(b.title)).flatMap((b) => [b.title, ...b.text.split('\n')]).map((l) => l.trim()));
    const body = note.slice(note.indexOf('\n---\n') + 5).split('\n').map((l) => l.trim()).filter((l) => l !== '');
    const text = steps.map((s) => `${s.title}\n${s.markdown}`).join('\n');
    const lost = body.map((l) => l.replace(/^#+\s+(\d+\.\s+)?/, '')).filter((l) => !text.includes(plain(l)) && !text.includes(l) && !excluded.has(l));
    expect(lost).toEqual([]);
    const long = (lines: string[]) => lines.map((l) => l.trim()).filter((l) => l.length > 80);
    expect(long(steps.flatMap((s) => s.markdown.split('\n')))).toEqual(long(body).filter((l) => !excluded.has(l)));
  });

  test('ogni esclusione del profilo trova la sua sezione, e nelle tappe non c’è', () => {
    for (const title of chapter.exclude ?? []) {
      expect(all.filter((b) => b.title === title), title).toHaveLength(1);
      expect(steps.some((s) => s.title.includes(title) || s.markdown.includes(`# ${title}`)), title).toBe(false);
    }
  });
});

test('Statistica: niente massima verosimiglianza, e la numerazione della nota non cambia', () => {
  const { chapters } = SUBJECTS.statistica;
  for (const { n, note } of chapters) {
    const steps = buildSteps(fs.readFileSync(path.join(VAULT, note), 'utf8'), n, undefined, SUBJECTS.statistica);
    expect(steps.filter((s) => /verosimiglianza|\bMLE\b/i.test(`${s.title}\n${s.markdown}`)).map((s) => s.sezione), note).toEqual([]);
    if (n !== 3) continue;
    const covered = steps.flatMap((s) => s.sezioni);
    expect(covered).toContain('3.6');
    expect(covered).toContain('3.8');
    expect(covered).not.toContain('3.7');
  }
});
