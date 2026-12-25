/** Le domande delle lezioni di Statistica (content/statistica/theory/capNN.json) contro le note del vault. */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { SUBJECTS } from '@so/shared';
import { loadConfig } from '../../src/config.ts';
import { buildSteps } from '../../src/study/lessons.ts';
import { loadTheoryBank, theoryFileSchema } from '../../src/theory/bank.ts';

const subject = SUBJECTS.statistica;
const { contentDir, vaultDir } = loadConfig({});
const theoryDir = path.join(contentDir, 'statistica/theory');
// Caricare la banca controlla anche che gli id siano unici fra lezioni ed esercizi.
const bank = loadTheoryBank(theoryDir, subject);
const questions = subject.chapters.flatMap(({ n }) => bank.byChapter(n));
const texts = (q: { stem: string; options: string[]; spiegazione: string }): string[] => [q.stem, ...q.options, q.spiegazione];

/** Il testo senza blocchi di codice né `codice`. */
const prose = (text: string): string => text.replace(/```[\s\S]*?```|`[^`]+`/g, '');
const visibleLength = (text: string): number => text.replace(/[\s`]/g, '').length;

describe.each(subject.chapters)('capitolo $n', ({ n, title, note }) => {
  const file = theoryFileSchema(subject).parse(JSON.parse(fs.readFileSync(path.join(theoryDir, `cap${String(n).padStart(2, '0')}.json`), 'utf8')));
  // Le sezioni che l'app mostra: la 3.7 (esclusa dal profilo) non c'è.
  const sections = buildSteps(fs.readFileSync(path.join(vaultDir, note), 'utf8'), n, undefined, subject).flatMap((s) => s.sezioni);

  test('titolo e nota sono quelli del profilo', () => expect(file).toMatchObject({ chapter: n, title, note }));

  test('ogni sezione mostrata ha almeno 2 domande, e nessuna domanda sta altrove', () => {
    expect(sections.filter((s) => file.questions.filter((q) => q.sezione === s).length < 2)).toEqual([]);
    expect(file.questions.filter((q) => !sections.includes(q.sezione)).map((q) => `${q.id}: ${q.sezione}`)).toEqual([]);
  });

  test('domande della lezione: scelta multipla, una sola risposta giusta, argomento del capitolo', () => {
    const topic = subject.topics.find((t) => t.chapter === n)!.id;
    expect(file.questions.filter((q) => q.type !== 'mcq' || q.correct.length !== 1 || q.topic !== topic || q.exercise !== undefined).map((q) => q.id)).toEqual([]);
  });
});

test('testi unici', () => expect(new Set(questions.map((q) => q.stem)).size).toBe(questions.length));

test('niente massima verosimiglianza', () => {
  expect(questions.filter((q) => texts(q).some((t) => /verosimiglianza|likelihood|\bMLE\b/i.test(t))).map((q) => q.id)).toEqual([]);
});

// `dati$x + dati$y` fuori dal codice diventerebbe la formula «x + dati»; gli asterischi si vedrebbero così come sono.
test('fuori dal codice né `$`, né grassetti, né apici inversi spaiati', () => {
  expect(questions.filter((q) => texts(q).some((t) => /[$`]|\*\*/.test(prose(t)))).map((q) => q.id)).toEqual([]);
});

test('nessun carattere di controllo oltre all’a capo', () => {
  expect(questions.filter((q) => texts(q).some((t) => /[\u0000-\u0009\u000b-\u001f]/.test(t))).map((q) => q.id)).toEqual([]);
});

test('la posizione della risposta giusta è bilanciata', () => {
  for (const i of [0, 1, 2, 3]) {
    const share = questions.filter((q) => q.correct[0] === i).length / questions.length;
    expect(share, `posizione ${i}`).toBeGreaterThan(0.2);
    expect(share, `posizione ${i}`).toBeLessThan(0.3);
  }
});

// «Nell'ultima manca la radice», «la terza istruzione»: dopo il mescolamento indicano un'altra opzione.
const placed = [
  /\b(?:prim|second|terz|quart|ultim)[aoei]\s+(?:due\s+|tre\s+)?(?:opzion|rispost|alternativ|istruzion|formul|comand)/i,
  /\b(?:opzione|risposta|alternativa)\s+\(?[A-D]\b/i,
  // «L'ultimo divide…»: senza un nome proprio della domanda («l'ultimo valore», «l'ultimo appello»).
  /(?:\bl|\bnell|\bdell|\ball|\bcon l)['’]ultim[ao](?!\s+(?:valore|cella|riga|colonna|classe|appello|osservazione|numero|parte|passo|termine)\b|\.)/i,
  /\bnella\s+(?:second|terz|quart)a(?=\s+(?:si|manca|c'è|il|lo|la|n)\b|\s*[,;:.])/i,
];
const cites = (text: string): boolean => placed.some((re) => re.test(text));

test('nessun testo cita le opzioni per posizione, nemmeno nelle domande degli esercizi', () => {
  const cited = fs.readdirSync(theoryDir).filter((f) => f.endsWith('.json')).flatMap((f) =>
    theoryFileSchema(subject).parse(JSON.parse(fs.readFileSync(path.join(theoryDir, f), 'utf8'))).questions
      .filter((q) => cites(`${q.stem}\n${q.spiegazione}`)).map((q) => q.id));
  expect(cited).toEqual([]);
  for (const ok of ["l'ultimo valore deve essere 1", 'la prima cella', 'Nella prima statistica', 'la terza domanda', 'il 7 è l’ultimo.']) expect(cites(ok), ok).toBe(false);
});

test('la risposta giusta non si riconosce dalla lunghezza', () => {
  const lengths = questions.map((q) => {
    const all = q.options.map(visibleLength);
    return { id: q.id, right: all[q.correct[0]!]!, wrong: all.filter((_, i) => i !== q.correct[0]) };
  });
  // A caso sarebbe un quarto delle volte.
  expect(lengths.filter((l) => l.right > Math.max(...l.wrong)).length / lengths.length).toBeLessThan(0.3);
  expect(lengths.filter((l) => l.right < Math.min(...l.wrong)).length / lengths.length).toBeLessThan(0.3);
  expect(lengths.filter((l) => l.right > 1.25 * Math.max(...l.wrong) + 3 || l.right < 0.7 * Math.min(...l.wrong) - 3)).toEqual([]);
});
