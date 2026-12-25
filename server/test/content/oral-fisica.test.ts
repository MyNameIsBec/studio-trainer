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

test('fra 45 e 60 domande, almeno 3 per capitolo e più sulle idee centrali', () => {
  expect(questions.length).toBeGreaterThanOrEqual(45);
  expect(questions.length).toBeLessThanOrEqual(60);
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
    ['o06-fili-paralleli', 'o07-disco-di-faraday', 'o08-onda-piana', 'o08-poynting', 'o08-pressione', 'o08-rlc']);
  // Solo lo smorzamento manca anche dagli esercizi.
  expect(questions.filter((q) => q.outside && !q.worked).map((q) => q.id)).toEqual(['o08-rlc']);
  expect(questions.find((q) => q.id === 'o08-rlc')!.outside).toBe('accenno'); // un paragrafo, senza formule
});
