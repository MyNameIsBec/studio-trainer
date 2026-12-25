/** Il nome accessibile delle formule: un'opzione di sola formula deve dirsi, e radici, frazioni e potenze devono distinguersi. */
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { SUBJECTS, type TheoryQuestionView } from '@so/shared';
import { NoteText } from '../src/components/NoteText.tsx';
import { QuestionCard } from '../src/components/QuestionCard.tsx';
import { splitFormulas } from '../src/note-markdown.ts';
import { spokenFormula } from '../src/spoken-formula.ts';
import { SubjectProvider } from '../src/subject.ts';
import { memoryStorage } from './storage.ts';

beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

test('le opzioni di sola formula hanno un nome, uno diverso dall’altro', async () => {
  const question: TheoryQuestionView = {
    id: 'c01-q006', chapter: 1, type: 'mcq', sezione: '1.2', multiple: false, extra: false,
    stem: 'A quale distanza, con ampiezza $A$?', options: ['$A/2$', '$A/4$', '$A/\\sqrt{2}$', '$A$'],
  };
  const { container } = render(<SubjectProvider value={SUBJECTS.fisica}><QuestionCard question={question} mode="practice" presentation={null} /></SubjectProvider>);
  const names = ['A fratto 2', 'A fratto 4', 'A fratto radice di 2', 'A'];
  // Il nome c'è da subito e resta lo stesso quando arriva il disegno.
  for (const name of names) expect(screen.getByRole('radio', { name })).toBeTruthy();
  await waitFor(() => expect(container.querySelectorAll('.katex')).toHaveLength(5));
  for (const name of names) expect(screen.getByRole('radio', { name })).toBeTruthy();
  expect(screen.getByRole('group', { name: 'A quale distanza, con ampiezza A?' })).toBeTruthy();
});

test('nelle lezioni resta il MathML di KaTeX, che gli screen reader sanno esplorare', async () => {
  const { container } = render(<NoteText text={'Con $\\frac{a}{b}$ e\n\n$$\\sqrt{2}$$'} cover={false} />);
  await waitFor(() => expect(container.querySelectorAll('.katex')).toHaveLength(2));
  for (const math of container.querySelectorAll('math')) expect(math.closest('[aria-hidden], [aria-label]')).toBeNull();
  expect(container.querySelectorAll('math')).toHaveLength(2);
});

test.each([
  ['\\frac{1}{2}EA', 'frazione 1 fratto 2, fine frazione E A'],
  ['\\frac{\\sqrt{3}}{2}EA', 'frazione radice di 3 fratto 2, fine frazione E A'],
  ['A/\\sqrt{2}', 'A fratto radice di 2'],
  ['\\sqrt{2gh}', 'radice di 2 g h, fine radice'],
  ['3kq^2/l', '3 k q al quadrato fratto l'],
  ['8{,}0\\times10^{-19}\\,\\mathrm{C}', '8,0 per 10 alla meno 19 C'],
  ['v_\\parallel', 'v pedice parallelo'],
  ['30^\\circ', '30 gradi'],
  ['\\vec E', 'vettore E'],
  ['10\\,\\Omega', '10 ohm'],
  ['P(\\Omega)', 'P (omega maiuscola)'],
  ['e^{-t/\\tau}C', 'e alla meno t fratto tau, fine esponente C'],
  ['v_{x+1}y', 'v pedice x più 1, fine pedice y'],
  ['V_{max}', 'V pedice max'],
  ['\\mathcal{E}/R', 'f.e.m. E fratto R'],
  ['\\dfrac{a}{b}', 'frazione a fratto b, fine frazione'],
  ['3\\,\\mathrm{N\\cdot m}', '3 N per m'],
  ['1\\,\\mathrm{N/(A\\cdot m)}', '1 N/(A per m)'],
  ['9\\,\\mathrm{N\\cdot m^2/C^2}', '9 N per m al quadrato/C al quadrato'],
  ['\\mathrm{W/m^2}', 'W/m al quadrato'],
  ['\\comandoignoto{x}', '\\comandoignoto{x}'],
])('%s si legge «%s»', (tex, spoken) => expect(spokenFormula(tex)).toBe(spoken));

test('in tutta la banca di Fisica: nessun comando LaTeX da leggere, e le opzioni di una domanda restano diverse', () => {
  const dir = path.join(import.meta.dirname, '../../content/fisica/theory');
  for (const file of fs.readdirSync(dir)) {
    const { questions } = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as { questions: { id: string; stem: string; options: string[] }[] };
    for (const q of questions) {
      const read = (text: string) => splitFormulas(text).map((p, i) => (i % 2 === 1 ? spokenFormula(p) : p)).join('');
      for (const text of [q.stem, ...q.options]) expect(read(text), q.id).not.toMatch(/[\\{}^_$]|undefined/);
      expect(new Set(q.options.map((o) => read(o).toLowerCase())).size, q.id).toBe(q.options.length);
    }
  }
});

test('nei punti da spuntare dell’orale non resta nessun comando LaTeX da leggere', () => {
  const dir = path.join(import.meta.dirname, '../../content/fisica/orale');
  for (const file of fs.readdirSync(dir)) {
    const { questions } = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as { questions: { id: string; points: { text: string }[] }[] };
    for (const q of questions) for (const { text } of q.points) {
      for (const [, tex] of text.matchAll(/\$([^$]+)\$/g)) expect(spokenFormula(tex!), `${q.id}: ${tex}`).not.toMatch(/[\\{}^_$]|undefined/);
    }
  }
});
