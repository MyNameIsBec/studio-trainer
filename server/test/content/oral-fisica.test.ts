/** Le domande d'orale di Fisica II (content/fisica/orale) contro le note del vault. */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { parseStudyRef, SUBJECTS } from '@so/shared';
import { loadConfig } from '../../src/config.ts';
import { loadOralBank } from '../../src/oral/bank.ts';
import { chapterBlocks } from '../../src/study/lessons.ts';
import { speakingMinutes } from './speaking.ts';

const subject = SUBJECTS.fisica;
const { contentDir, vaultDir } = loadConfig({});
const questions = loadOralBank(path.join(contentDir, 'fisica/orale'), subject).list();
const sections = new Set(subject.chapters.flatMap(({ n, note }) =>
  chapterBlocks(fs.readFileSync(path.join(vaultDir, note), 'utf8'), n, subject).flatMap((b) => b.sezione ?? [])));

test('fra 45 e 70 domande, almeno 3 per capitolo e più sulle idee centrali', () => {
  expect(questions.length).toBeGreaterThanOrEqual(45);
  expect(questions.length).toBeLessThanOrEqual(70);
  const count = (n: number) => questions.filter((q) => q.chapter === n).length;
  for (const { n } of subject.chapters) expect(count(n), `capitolo ${n}`).toBeGreaterThanOrEqual(3);
  for (const n of [2, 3, 7, 8]) expect(count(n), `capitolo ${n}`).toBeGreaterThan(count(1));
});

test('testi delle domande tutti diversi', () => expect(new Set(questions.map((q) => q.question)).size).toBe(questions.length));

describe.each(questions.map((q) => [q.id, q] as const))('%s', (_, q) => {
  test('le sezioni da studiare esistono e non si ripetono', () => {
    expect(q.study.filter((s) => !sections.has(parseStudyRef(s)!.sezione))).toEqual([]);
    expect(new Set(q.study).size).toBe(q.study.length);
  });

  test('la risposta modello si dice nel tempo indicato', () => {
    const minutes = speakingMinutes(q.answer.join(' '));
    expect(minutes).toBeLessThanOrEqual(q.minutes);
    expect(minutes).toBeGreaterThan(Math.max(1, q.minutes - 1.4));
  });

  test('l’esercizio svolto citato c’è', () => {
    if (!q.worked) return;
    expect(q.outside).toBe('manca');
    const note = fs.readFileSync(path.join(vaultDir, `Fisica II/${q.worked.note}.md`), 'utf8');
    expect(note).toMatch(new RegExp(`^## ${q.worked.section} `, 'm'));
  });
});

test('gli argomenti che le lezioni non hanno ci sono e sono segnati', () => {
  expect(questions.filter((q) => q.outside).map((q) => q.id).sort()).toEqual(
    ['o03-sfera-isolante', 'o06-fili-paralleli', 'o07-disco-di-faraday', 'o08-onda-piana', 'o08-poynting', 'o08-pressione', 'o08-rlc', 'o08-trasformatore']);
  // Smorzamento e trasformatore mancano anche dagli esercizi.
  expect(questions.filter((q) => q.outside && !q.worked).map((q) => q.id)).toEqual(['o08-rlc', 'o08-trasformatore']);
  expect(questions.find((q) => q.id === 'o08-rlc')!.outside).toBe('accenno'); // un paragrafo, senza formule
});

/** Ciò che la domanda chiede dev'essere indispensabile: con gli altri punti indispensabili e metà del resto si passa. */
const ASKED: Record<string, RegExp[]> = {
  'o01-massa-molla': [/legge oraria/],
  'o01-attrito-viscoso': [/v\(t\) = v_L/],
  'o02-induzione-elettrostatica': [/passaggi nell'ordine giusto/],
  'o02-anello-carico': [/Arriva a \$E_z/],
  'o02-energia-idrogeno': [/energia totale è \$E = U\/2/],
  'o03-filo-carico': [/Arriva a \$E = \\lambda/],
  'o03-piano-carico': [/vicino al conduttore/],
  'o03-guscio-sferico': [/dentro il potenziale è costante/, /fuori il potenziale/],
  'o03-capacita': [/C = \\varepsilon_0 A\/d/],
  'o03-energia-condensatore': [/distribuita nel campo/],
  'o03-conduttori': [/stesso potenziale/],
  'o04-effetto-joule': [/resistività cresce con la temperatura/],
  'o04-kirchhoff': [/conservazione della carica/, /conservazione dell'energia/],
  'o05-moto-in-campo-magnetico': [/descrive l'elica/],
  'o06-biot-savart': [/nel centro\.$/],
  'o06-ampere': [/simmetria del filo/, /Ricava \$B\\cdot 2\\pi r/],
  'o06-materiali-magnetici': [/debolmente respinti/],
  'o07-faraday-lenz': [/legge di Lenz/],
  'o07-fem-di-moto': [/frena la sbarretta/],
  'o07-disco-di-faraday': [/\\frac\{1\}\{2\}B\\omega r\^2/],
  'o07-alternatore': [/Definisce il valore efficace/],
  'o07-correnti-parassite': [/uso utile/, /come si riducono/],
  'o07-corrente-di-spostamento': [/Scrive \$i_s/],
  'o08-autoinduzione': [/Arriva a \$L/],
  'o08-campo-fra-armature': [/Dentro le armature/],
  'o08-poynting': [/Scrive \$I = E/],
};
test.each(Object.entries(ASKED))('%s: ciò che la domanda chiede è indispensabile', (id, asked) => {
  const { points } = questions.find((q) => q.id === id)!;
  for (const text of asked) expect(points.filter((p) => text.test(p.text)).map((p) => p.key), String(text)).toEqual([true]);
});
