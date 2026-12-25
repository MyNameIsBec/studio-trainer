/** Le formule nelle domande: si disegnano nelle materie che ne hanno; in Sistemi Operativi `$` resta shell. */
import { cleanup, render, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { SUBJECTS, type SubjectProfile, type TheoryQuestionView } from '@so/shared';
import { QuestionCard, RichText } from '../src/components/QuestionCard.tsx';
import { splitFormulas } from '../src/note-markdown.ts';
import { SubjectProvider } from '../src/subject.ts';
import { memoryStorage } from './storage.ts';

beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const show = (subject: SubjectProfile, text: string) => render(<SubjectProvider value={subject}><RichText text={text} /></SubjectProvider>).container;

test('splitFormulas: i pezzi dispari sono formule; prezzi e `$` spaiati restano testo', () => {
  expect(splitFormulas('Se $r$ raddoppia, $F = k/r^2$.')).toEqual(['Se ', 'r', ' raddoppia, ', 'F = k/r^2', '.']);
  expect(splitFormulas('costa $5 o $6')).toEqual(['costa $5 o $6']);
  expect(splitFormulas('un $ solo')).toEqual(['un $ solo']);
});

test('in Fisica testo, opzioni e spiegazione disegnano le formule', async () => {
  const question: TheoryQuestionView = {
    id: 'c02-q001', chapter: 2, type: 'mcq', sezione: '2.2', multiple: false, extra: false,
    stem: 'La distanza $r$ raddoppia: la forza', options: ['diventa $F/4$', 'diventa $F/2$', 'resta uguale', 'diventa $2F$'],
  };
  const result = { questionId: question.id, correct: true, correctIndices: [0], spiegazione: 'Perché $F\\propto 1/r^2$.', sezione: '2.2', link: 'obsidian://x', box: 1 };
  const { container } = render(<SubjectProvider value={SUBJECTS.fisica}><QuestionCard question={question} mode="practice" selected={[0]} result={result} /></SubjectProvider>);
  await waitFor(() => expect(container.querySelectorAll('.katex')).toHaveLength(5));
  for (const part of ['.stem', '.option-body', '.explanation']) expect(container.querySelector(`${part} .katex`), part).not.toBeNull();
  expect(container.querySelector('.formula-source, .formula-pending')).toBeNull();
});

test('il codice resta codice, e in Sistemi Operativi `$` non apre formule', () => {
  expect(show(SUBJECTS.so, 'Con `$1 $2` si leggono $1 e $NF$ del record').textContent).toBe('Con $1 $2 si leggono $1 e $NF$ del record');
  expect(document.querySelector('.formula-pending, .formula')).toBeNull();
  cleanup();
  expect(show(SUBJECTS.statistica, 'La somma `d$x + d$y` delle colonne').querySelector('.formula-pending, .formula')).toBeNull();
});
