/** Gli avvisi delle lezioni di Fisica II (errata.json) contro ERRATA.md, per chi mantiene le note, e contro le note del vault. */
import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';
import { SUBJECTS } from '@so/shared';
import { loadConfig } from '../../src/config.ts';
import { loadErrata, missingQuotes, stillInNote } from '../../src/study/errata.ts';
import { buildSteps } from '../../src/study/lessons.ts';

const subject = SUBJECTS.fisica;
const { contentDir, vaultDir } = loadConfig({});
const errata = loadErrata(path.join(contentDir, 'fisica/errata.json'), subject);
const document = fs.readFileSync(path.join(contentDir, 'fisica/ERRATA.md'), 'utf8');

/** Le voci di ERRATA.md: il titolo "## …" e la parte in cui stanno. */
const documented = document.split(/^# (?=Errori$|Precisazioni$)/m).slice(1).flatMap((part) =>
  [...part.matchAll(/^## (.+)$/gm)].map((m) => ({ voce: m[1]!, tipo: part.startsWith('Errori') ? 'errore' : 'precisazione' })));

test('errata.json e ERRATA.md hanno le stesse voci, dello stesso tipo e nello stesso ordine', () => {
  expect(documented.length).toBeGreaterThan(0);
  expect(errata.map(({ voce, tipo }) => ({ voce, tipo }))).toEqual(documented);
});

test('capitolo e sezioni sono quelli del titolo; le voci su esercizi e guida non ne hanno', () => {
  for (const { voce, capitolo, sezioni } of errata) {
    const m = /^(\d\d) - .+? § (\d+)(?: e § (\d+))?/.exec(voce);
    const chapter = m ? Number(m[1]) : undefined;
    expect({ capitolo, sezioni }, voce).toEqual({ capitolo: chapter, sezioni: m ? [m[2], m[3]].filter(Boolean).map((s) => `${chapter}.${s}`) : undefined });
  }
});

// Le note sono di chi studia: correggerle è lo scopo dell'avviso, quindi qui si avverte soltanto. Il confronto si prova in study/errata.test.ts.
test('citazioni che non sono più nelle note: si avverte, senza fallire', () => {
  const lines = errata.flatMap(({ voce, capitolo, sezioni, nota }) => {
    if (capitolo === undefined) return [];
    const file = path.join(vaultDir, subject.chapters[capitolo - 1]!.note);
    if (!fs.existsSync(file)) return [];
    const text = buildSteps(fs.readFileSync(file, 'utf8'), capitolo, undefined, subject)
      .filter((s) => s.sezioni.some((x) => sezioni!.includes(x))).map((s) => `${s.title}\n${s.markdown}`).join('\n');
    const missing = missingQuotes(nota, text);
    if (missing.length === 0) return [];
    const outcome = stillInNote(nota, text) ? 'l’avviso resta, per le altre citazioni: aggiorna la voce' : 'la lezione non mostra più l’avviso: se la nota è corretta, togli la voce da errata.json e da ERRATA.md';
    return [`- ${voce}\n  non c’è più: ${missing.map((q) => `«${q}»`).join(', ')}\n  ${outcome}`];
  });
  if (lines.length > 0) console.warn(`Note di Fisica II cambiate rispetto a errata.json:\n${lines.join('\n')}`);
});
