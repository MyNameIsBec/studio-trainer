/** content/<materia>/errata.json: gli errori delle note, da mostrare nelle lezioni. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { SUBJECTS } from '@so/shared';
import { openStore } from '../../src/store/db.ts';
import { createLessons } from '../../src/study/lessons.ts';
import { loadTheoryBank } from '../../src/theory/bank.ts';
import { loadErrata, missingQuotes, stillInNote } from '../../src/study/errata.ts';

let dir: string;
beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'so-errata-')); });
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const entry = { voce: '03 § 6', tipo: 'errore', capitolo: 3, sezioni: ['3.6'], nota: 'è respinto', giusto: 'è risucchiato' };
const load = (...voci: object[]) => {
  const file = path.join(dir, 'errata.json');
  fs.writeFileSync(file, JSON.stringify({ voci }));
  return loadErrata(file, SUBJECTS.fisica);
};

test('senza file nessuna voce', () => expect(loadErrata(path.join(dir, 'manca.json'), SUBJECTS.fisica)).toEqual([]));

test('una voce di una lezione, e una che non lo è (un esame svolto): senza capitolo e sezioni', () => {
  const { capitolo: _, sezioni: __, ...exam } = { ...entry, voce: 'Esame 22 Gennaio, esercizio 4' };
  expect(load(entry, exam)).toEqual([entry, exam]);
});

test.each([
  ['tipo sconosciuto', { ...entry, tipo: 'svista' }],
  ['capitolo fuori dal programma', { ...entry, capitolo: 9, sezioni: ['9.1'] }],
  ['sezione di un altro capitolo', { ...entry, sezioni: ['3.6', '4.1'] }],
  ['capitolo senza sezioni', { ...entry, sezioni: undefined }],
  ['sezioni senza capitolo', { ...entry, capitolo: undefined }],
  ['testo vuoto', { ...entry, giusto: '' }],
  ['campo in più', { ...entry, altro: 1 }],
])('rifiutata: %s', (_, wrong) => expect(() => load(wrong)).toThrow(/errata\.json/));

test('rifiutata: la stessa voce due volte; un file che non è JSON', () => {
  expect(() => load(entry, entry)).toThrow(/03 § 6/);
  const file = path.join(dir, 'errata.json');
  fs.writeFileSync(file, '{ rotto');
  expect(() => loadErrata(file, SUBJECTS.fisica)).toThrow(/errata\.json/);
});

const NOTE = 'Il dielettrico è **respinto**\nverso l’esterno. In $t = 0^+$ il campo $\\vec{B}$ vale $v_L\\left(1 - e^{-t/\\tau}\\right)$, con $L\\,di/dt$ e $3\\,\\text{V}$.';

test.each([
  ['uguale', 'verso l’esterno'],
  ['grassetto e a capo', 'il dielettrico è respinto verso'],
  ['apostrofo diritto e maiuscole', "Respinto verso l'esterno"],
  ['spazi nelle formule', 'In $t=0^+$ il campo'],
  ['graffe e spaziature del TeX', 'il campo $\\vec B$ vale $v_L(1-e^{-t/\\tau})$, con $L di/dt$ e $3\\,\\mathrm{V}$'],
])('citazione ancora nella nota: %s', (_, quote) => {
  expect(missingQuotes(`La nota scrive «${quote}».`, NOTE)).toEqual([]);
  expect(stillInNote(`La nota scrive «${quote}».`, NOTE)).toBe(true);
});

test('una voce vale finché resta almeno una citazione; senza citazioni vale sempre', () => {
  expect(stillInNote('scrive «è risucchiato»', NOTE)).toBe(false);
  expect(stillInNote('scrive «è attratto» e «verso l’interno»', NOTE)).toBe(false);
  expect(stillInNote('scrive «è attratto» e «verso l’esterno»', NOTE)).toBe(true);
  expect(missingQuotes('scrive «è attratto» e «verso l’esterno»', NOTE)).toEqual(['è attratto']);
  expect(stillInNote('non dice quando vale', NOTE)).toBe(true);
  // Cambiata solo la formula: non è più la stessa frase.
  expect(stillInNote('scrive «In $t = 0^-$ il campo»', NOTE)).toBe(false);
});

test('nella lezione: corretta la nota l’avviso sparisce, senza riavviare; una citazione in un’altra sezione non lo tiene in vita', () => {
  const file = path.join(dir, SUBJECTS.fisica.chapters[2]!.note);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const filler = Array.from({ length: 60 }, (_, i) => `parola${i}`).join(' ');
  const write = (six: string, at: number) => {
    fs.writeFileSync(file, `# Titolo\n\n---\n\n## 5. Condensatori\n\n${filler} è respinto.\n\n## 6. Dielettrici\n\n${filler}\n\n${six}\n`);
    fs.utimesSync(file, at, at);
  };
  const store = openStore(':memory:');
  const voci = load({ ...entry, nota: 'il dielettrico «è respinto»' }, { ...entry, voce: 'b', tipo: 'precisazione', nota: 'non dice quando' });
  const lessons = createLessons({ vaultDir: dir, bank: loadTheoryBank('', SUBJECTS.fisica), store, subject: SUBJECTS.fisica, errata: voci });
  const shown = () => lessons.lesson(3, '3.6').errata?.map((e) => e.nota);
  write('Il dielettrico è **respinto** sempre.', 1000);
  expect(shown()).toEqual(['il dielettrico «è respinto»', 'non dice quando']);
  write('Il dielettrico è risucchiato sempre.', 2000);
  expect(shown()).toEqual(['non dice quando']);
  store.close();
});
