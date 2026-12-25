/** Gli avvisi delle lezioni di Statistica (errata.json) contro ERRATA.md, per chi mantiene le note, e contro le note del vault. */
import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';
import { SUBJECTS } from '@so/shared';
import { loadConfig } from '../../src/config.ts';
import { loadErrata, missingQuotes, stillInNote } from '../../src/study/errata.ts';
import { loadStatistica } from '../../src/calc/statistica/index.ts';
import { buildSteps } from '../../src/study/lessons.ts';

const subject = SUBJECTS.statistica;
const { contentDir, vaultDir } = loadConfig({});
const errata = loadErrata(path.join(contentDir, 'statistica/errata.json'), subject);
const document = fs.readFileSync(path.join(contentDir, 'statistica/ERRATA.md'), 'utf8');

/** La nota di un capitolo, fra quelle nominate nella prima colonna: le altre (esami svolti, Dossier) non sono lezioni. */
const chapterOf = (notes: string) => subject.chapters.find((c) => notes.split('; ').includes(c.title));

/** Le righe di ERRATA.md su note di teoria: `voce` è «Nota, punto». */
const documented = document.split(/^## (?=Errori$|Precisazioni$)/m).slice(1).flatMap((part) =>
  part.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| Nota |')).flatMap((line) => {
    const [notes, point] = line.slice(2).split(' | ') as [string, string];
    const chapter = chapterOf(notes);
    return chapter ? [{ voce: `${notes}, ${point}`, tipo: part.startsWith('Errori') ? 'errore' : 'precisazione', capitolo: chapter.n, point }] : [];
  }));

test('errata.json ha le voci di ERRATA.md sulle note di teoria, dello stesso tipo e nello stesso ordine', () => {
  expect(documented.length).toBeGreaterThan(0);
  expect(errata.map(({ voce, tipo, capitolo }) => ({ voce, tipo, capitolo }))).toEqual(documented.map(({ point: _, ...rest }) => rest));
});

test('le sezioni sono quelle nominate nel punto; niente massima verosimiglianza', () => {
  errata.forEach(({ voce, capitolo, sezioni }, i) => {
    // dopo un punto e virgola comincia il posto nell'altra nota
    const named = [...documented[i]!.point.split(';')[0]!.matchAll(/§(\d+)/g)].map((m) => `${capitolo}.${m[1]}`);
    expect(sezioni, voce).toEqual(named);
    expect(sezioni, voce).not.toContain('3.7');
  });
});

test('ogni voce cita la nota, così l’avviso sparisce quando la nota viene corretta', () => {
  for (const { voce, nota } of errata) expect(nota, voce).toMatch(/«[^»]+»/);
});

// Le note sono di chi studia: correggerle è lo scopo dell'avviso, quindi qui si avverte soltanto. Il confronto si prova in study/errata.test.ts.
test('citazioni che non sono più nelle note: si avverte, senza fallire', () => {
  const lines = errata.flatMap(({ voce, capitolo, sezioni, nota }) => {
    const file = path.join(vaultDir, subject.chapters[capitolo! - 1]!.note);
    if (!fs.existsSync(file)) return [];
    const text = buildSteps(fs.readFileSync(file, 'utf8'), capitolo!, undefined, subject)
      .filter((s) => s.sezioni.some((x) => sezioni!.includes(x))).map((s) => `${s.title}\n${s.markdown}`).join('\n');
    const missing = missingQuotes(nota, text);
    if (missing.length === 0) return [];
    const outcome = stillInNote(nota, text) ? 'l’avviso resta, per le altre citazioni: aggiorna la voce' : 'la lezione non mostra più l’avviso: se la nota è corretta, togli la voce da errata.json e da ERRATA.md';
    return [`- ${voce}\n  non c’è più: ${missing.map((q) => `«${q}»`).join(', ')}\n  ${outcome}`];
  });
  if (lines.length > 0) console.warn(`Note di Statistica cambiate rispetto a errata.json:\n${lines.join('\n')}`);
});

test('gli avvisi accanto agli esercizi citano ciò che cita la lezione: spariscono insieme', () => {
  const warned = loadStatistica(contentDir).filter((e) => e.studyWarning);
  expect(warned.map((e) => e.id)).toEqual(['intervallo-media-sigma-ignota', 'test-media-sigma-ignota']);
  for (const { id, study, studyQuote } of warned) {
    const lesson = errata.filter((v) => v.sezioni!.includes(study[0]!)).map((v) => v.nota).join(' ');
    expect(studyQuote, id).toMatch(/«[^»]+»/);
    for (const [quote] of studyQuote!.matchAll(/«[^»]+»/g)) expect(lesson, id).toContain(quote);
  }
});
