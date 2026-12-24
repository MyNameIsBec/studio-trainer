import { expect, test } from 'vitest';
import { apiPrefix, CHAPTERS, EXAM_TOPICS, LAB_NOTE, lessonPath, parseStudyRef, SUBJECTS, subjectOfPath } from '../src/index.ts';

test('tre materie: prefissi, pagine iniziali e indirizzi del server', () => {
  expect(Object.values(SUBJECTS).map((s) => [s.id, s.label, s.prefix, s.home, apiPrefix(s)])).toEqual([
    ['so', 'Sistemi Operativi', '', '/so', '/api'],
    ['statistica', 'Statistica', '/statistica', '/statistica', '/api/statistica'],
    ['fisica', 'Fisica II', '/fisica', '/fisica', '/api/fisica'],
  ]);
});

test('Sistemi Operativi è il profilo di sempre; il laboratorio è solo suo', () => {
  expect(SUBJECTS.so.chapters).toBe(CHAPTERS);
  expect(SUBJECTS.so.topics).toBe(EXAM_TOPICS);
  expect(SUBJECTS.so.lab).toEqual({ chapter: 3, note: LAB_NOTE });
  expect(SUBJECTS.statistica.lab ?? SUBJECTS.fisica.lab).toBeUndefined();
});

test.each(Object.values(SUBJECTS))('$id: capitoli numerati da 1, argomenti di capitoli che esistono', ({ chapters, topics }) => {
  expect(chapters.map((c) => c.n)).toEqual(chapters.map((_, i) => i + 1));
  for (const t of topics) expect(chapters.some((c) => c.n === t.chapter), t.id).toBe(true);
});

test('capitoli di Statistica: la nota sulla massima verosimiglianza non c’è', () => {
  expect(SUBJECTS.statistica.chapters.map((c) => c.title)).toEqual([
    'Statistica Descrittiva con R', 'Probabilità e Teorema di Bayes', 'Intervalli di Confidenza e Test di Ipotesi',
    'Regressione Lineare con R', 'ANOVA con R',
  ]);
  expect(SUBJECTS.fisica.chapters).toHaveLength(8);
});

test('la materia di un indirizzo si legge dal primo pezzo intero', () => {
  for (const [path, id] of [['/statistica', 'statistica'], ['/statistica/studia/3', 'statistica'], ['/fisica/teoria', 'fisica'],
    ['/studia/3', 'so'], ['/so', 'so'], ['/', 'so'], ['/statisticamente', 'so']]) expect(subjectOfPath(path!).id, path).toBe(id);
});

test('sezioni "3.5" nei riferimenti e indirizzi con il prefisso', () => {
  expect(parseStudyRef('3.5')).toEqual({ chapter: 3, sezione: '3.5' });
  expect(lessonPath(3, '3.5', true, '/statistica')).toBe('/statistica/studia/3/3.5?passo=leggi');
  expect(lessonPath(3, '3.5')).toBe('/studia/3/3.5');
});
