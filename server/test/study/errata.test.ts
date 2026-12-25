/** content/<materia>/errata.json: gli errori delle note, da mostrare nelle lezioni. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { SUBJECTS } from '@so/shared';
import { loadErrata } from '../../src/study/errata.ts';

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
