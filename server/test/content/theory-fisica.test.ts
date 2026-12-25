/** Le domande di Fisica II (content/fisica/theory) contro le note del vault. */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { optionOrder, SUBJECTS } from '@so/shared';
import { loadConfig } from '../../src/config.ts';
import { chapterBlocks } from '../../src/study/lessons.ts';
import { loadTheoryBank, theoryFileSchema } from '../../src/theory/bank.ts';

const subject = SUBJECTS.fisica;
const { contentDir, vaultDir } = loadConfig({});
const theoryDir = path.join(contentDir, 'fisica/theory');
const bank = loadTheoryBank(theoryDir, subject);
const questions = subject.chapters.flatMap(({ n }) => bank.byChapter(n));

/** Sezioni di soli esercizi svolti. */
const NO_THEORY = ['3.7'];

/** Quanto è lungo un testo a vista: senza i comandi e i segni del LaTeX che non si vedono. */
const visibleLength = (text: string): number =>
  text.replace(/\\(?:mathrm|vec|hat|mathcal)(?![a-z])/g, '').replace(/\\[,;! ]/g, '').replace(/\\(?:frac|sqrt)/g, '/').replace(/\\[a-zA-Z]+/g, 'x')
    .replace(/[\s${}^_]/g, '').length;

describe.each(subject.chapters)('capitolo $n', ({ n, title, note }) => {
  const file = theoryFileSchema(subject).parse(JSON.parse(fs.readFileSync(path.join(theoryDir, `cap${String(n).padStart(2, '0')}.json`), 'utf8')));
  const sections = chapterBlocks(fs.readFileSync(path.join(vaultDir, note), 'utf8'), n, subject).flatMap((b) => b.sezione ?? []);

  test('titolo e nota sono quelli del profilo', () => expect(file).toMatchObject({ chapter: n, title, note }));

  test('ogni sezione di teoria ha almeno 2 domande, e nessuna domanda sta altrove', () => {
    const theory = sections.filter((s) => !NO_THEORY.includes(s));
    expect(theory.filter((s) => file.questions.filter((q) => q.sezione === s).length < 2)).toEqual([]);
    expect(file.questions.filter((q) => !theory.includes(q.sezione)).map((q) => `${q.id}: ${q.sezione}`)).toEqual([]);
  });
});

test('id e testi unici; scelta multipla con una sola risposta giusta', () => {
  expect(new Set(questions.map((q) => q.id)).size).toBe(questions.length);
  expect(new Set(questions.map((q) => q.stem)).size).toBe(questions.length);
  expect(questions.filter((q) => q.type !== 'mcq' || q.correct.length !== 1).map((q) => q.id)).toEqual([]);
});

test('nessun carattere di controllo: "\\tau" scritto con una sola barra nel JSON diventerebbe una tabulazione', () => {
  expect(questions.filter((q) => [q.stem, q.spiegazione, ...q.options].some((t) => /[\u0000-\u001f]/.test(t))).map((q) => q.id)).toEqual([]);
});

test('la posizione della risposta giusta non si impara: è bilanciata nei file, e l’app mescola ogni domanda', () => {
  for (const i of [0, 1, 2, 3]) {
    const share = questions.filter((q) => q.correct[0] === i).length / questions.length;
    expect(share, `posizione ${i}`).toBeGreaterThan(0.2);
    expect(share, `posizione ${i}`).toBeLessThan(0.3);
  }
  for (const q of questions) {
    const places = Array.from({ length: 50 }, (_, presentation) => optionOrder(q, presentation).indexOf(q.correct[0]!));
    expect(new Set(places).size, q.id).toBe(4);
  }
  // Una spiegazione che nomina il posto di un'opzione non varrebbe più dopo il mescolamento.
  const placed = /\b(?:prim|second|terz|quart|ultim)[aoei]\s+(?:due\s+|tre\s+)?(?:opzion|rispost|alternativ)|\b(?:opzione|risposta|alternativa)\s+\(?[A-D]\b/i;
  expect(questions.filter((q) => placed.test(`${q.stem}\n${q.spiegazione}`)).map((q) => q.id)).toEqual([]);
});

test('la risposta giusta non si riconosce dalla lunghezza', () => {
  const lengths = questions.map((q) => {
    const all = q.options.map(visibleLength);
    return { id: q.id, right: all[q.correct[0]!]!, wrong: all.filter((_, i) => i !== q.correct[0]) };
  });
  // A caso sarebbe un quarto delle volte.
  expect(lengths.filter((l) => l.right > Math.max(...l.wrong)).length / lengths.length).toBeLessThan(0.3);
  expect(lengths.filter((l) => l.right < Math.min(...l.wrong)).length / lengths.length).toBeLessThan(0.3);
  // Le risposte di pochi caratteri (formule, numeri) hanno un margine fisso.
  expect(lengths.filter((l) => l.right > 1.25 * Math.max(...l.wrong) + 3 || l.right < 0.7 * Math.min(...l.wrong) - 3)).toEqual([]);
});
