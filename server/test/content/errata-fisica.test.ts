/** Gli avvisi delle lezioni di Fisica II (errata.json) contro ERRATA.md, per chi mantiene le note, e contro le note del vault. */
import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';
import { SUBJECTS } from '@so/shared';
import { loadConfig } from '../../src/config.ts';
import { loadErrata } from '../../src/study/errata.ts';
import { chapterBlocks } from '../../src/study/lessons.ts';

const subject = SUBJECTS.fisica;
const { contentDir, vaultDir } = loadConfig({});
const errata = loadErrata(path.join(contentDir, 'fisica/errata.json'), subject);
const document = fs.readFileSync(path.join(contentDir, 'fisica/ERRATA.md'), 'utf8');

/** Le voci di ERRATA.md: il titolo "## …" e la parte in cui stanno. */
const documented = document.split(/^# (?=Errori$|Precisazioni$)/m).slice(1).flatMap((part) =>
  [...part.matchAll(/^## (.+)$/gm)].map((m) => ({ voce: m[1]!, tipo: part.startsWith('Errori') ? 'errore' : 'precisazione' })));

/** Le note mettono in grassetto pezzi di frase: per cercare una citazione conta il testo. */
const flat = (text: string): string => text.replaceAll('**', '').replace(/\s+/g, ' ').toLowerCase();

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

test('ogni citazione fra «» è nella sezione della nota: corretta la nota, la voce va tolta', () => {
  const quotes = errata.flatMap(({ voce, capitolo, sezioni, nota }) => {
    if (capitolo === undefined) return [];
    const blocks = chapterBlocks(fs.readFileSync(path.join(vaultDir, subject.chapters[capitolo - 1]!.note), 'utf8'), capitolo, subject);
    // Il testo sotto un titolo senza numero appartiene alla sezione che lo precede.
    let current: string | null = null;
    const text = blocks.map((b) => { current = b.sezione ?? current; return sezioni!.includes(current ?? '') ? `${b.title}\n${b.text}` : ''; }).join('\n');
    const found = [...nota.matchAll(/«([^»]+)»/g)].map((m) => m[1]!);
    expect(found.length, `${voce}: nessuna citazione`).toBeGreaterThan(0);
    return found.filter((q) => !flat(text).includes(flat(q))).map((q) => `${voce}: ${q}`);
  });
  expect(quotes).toEqual([]);
});
