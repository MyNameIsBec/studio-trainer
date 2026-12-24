/** Gli esercizi in R: menu, elenco per appello, pagina con Esegui, Correggi, grafici, commento e domande, ritorno alla tappa. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { CodeExerciseView, ExerciseSummary, GradeReport, RRunView, SubjectOverview, TheoryQuestionView } from '@so/shared';

// Come l'editor vero, riferisce la selezione: qui quella fatta nella textarea.
vi.mock('../src/components/CodeEditor', () => ({
  CodeEditor: (p: { value: string; readOnly?: boolean; label?: string; onChange(v: string): void; onSelection?(s: { text: string; linesAbove: number } | null): void }) => (
    <textarea
      aria-label={p.readOnly ? 'Soluzione' : p.label} value={p.value} readOnly={p.readOnly}
      onInput={(e) => p.onChange((e.target as HTMLTextAreaElement).value)}
      onSelect={(e) => {
        const t = e.target as HTMLTextAreaElement;
        const text = t.value.slice(t.selectionStart, t.selectionEnd);
        p.onSelection?.(text.trim() ? { text, linesAbove: t.value.slice(0, t.selectionStart).split('\n').length - 1 } : null);
      }}
    />
  ),
}));

import { App } from '../src/App.tsx';
import { memoryStorage } from './storage.ts';

const ID = '2026-07-06-e1';
const view: CodeExerciseView = {
  id: ID, kind: 'r', title: 'Terremoti', chapter: 1, family: 'descrittiva', exam: 'Appello del 6 luglio 2026', study: ['1.13'],
  studyLinks: [{ chapter: 1, sezione: '1.13', title: 'Variabili' }], trace: 'Studia i terremoti.', originalTrace: 'Traccia del docente',
  starter: 'data(quakes)\nd <- quakes\n', language: 'r', fileName: 'script.R', hintCount: 3,
  source: { note: 'Esame - Svolto', section: 'Esercizio 1', link: 'obsidian://x' },
};
const item = (id: string, title: string, exam: string, passed: boolean): ExerciseSummary =>
  ({ id, kind: 'r', title, chapter: 1, family: 'x', exam, passed });
const list = [
  item('2026-01-22-e1', 'Gennaio uno', 'Appello del 22 gennaio 2026', true),
  item('2026-01-22-e3', 'Gennaio tre', 'Appello del 22 gennaio 2026', false),
  item(ID, 'Terremoti', 'Appello del 6 luglio 2026', false),
];
const png = 'data:image/png;base64,AAAA';
const graded: GradeReport = {
  exerciseId: ID, kind: 'r', outcome: 'fail', durationMs: 900, warnings: [], notices: [], stdout: 'uscita', plots: [png, png],
  checks: [{ name: 'Medie', passed: false, severity: 'error', message: 'valori diversi' }],
};
const question: TheoryQuestionView = { id: 'c01-q900', chapter: 1, type: 'tf', sezione: '1.13', stem: 'La pendenza è positiva?', options: ['Vero', 'Falso'], multiple: false, extra: false, exercise: ID };
const overview: SubjectOverview = { id: 'statistica', r: true, examDate: null, steps: { done: 0, total: 0 }, resume: null, started: false, questions: false, exercises: true, missing: [] };

let run: RRunView;
let grade: GradeReport;
let sent: { url: string; source: string }[];
let urls: string[];
const json = (b: unknown) => new Response(JSON.stringify(b), { headers: { 'content-type': 'application/json' } });

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal('localStorage', memoryStorage());
  run = { stdout: '[1] 311.4\nWarning message:\nqualcosa\n', plots: [png], durationMs: 400 };
  grade = graded;
  sent = []; urls = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    urls.push(url);
    if (init?.method === 'POST') {
      sent.push({ url, source: (JSON.parse(init.body as string) as { source: string }).source });
      return json(url.endsWith('/run') ? run : grade);
    }
    if (url === '/api/subjects') return json([overview]);
    if (url === '/api/statistica/exercises?kind=r') return json(list);
    if (url === `/api/statistica/exercises/r/${ID}`) return json(view);
    if (url.endsWith('/solution')) return json({ code: 'medie <- 1', notes: [], errata: [], commento: 'La profondità ha **due gruppi**.' });
    if (url === `/api/statistica/theory/quiz?exercise=${ID}`) return json([question]);
    if (url === '/api/statistica/study') return json([]);
    throw new Error(`indirizzo inatteso: ${url}`);
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); window.history.pushState(null, '', '/'); });

const open = (url: string) => { cleanup(); window.history.pushState(null, '', url); render(<App />); };
const openExercise = async (query = '') => { open(`/statistica/r/${ID}${query}`); return (await screen.findByRole('textbox', { name: 'Codice R' })) as HTMLTextAreaElement; };
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const internal = () => [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href')!).filter((h) => h !== '/');
const outside = () => internal().filter((h) => !/^\/statistica(\/|$)/.test(h));

test('menu e pagina della materia: gli esercizi in R solo in Statistica', async () => {
  open('/statistica');
  expect((await screen.findByRole('link', { name: 'Esercizi in R' })).getAttribute('href')).toBe('/statistica/r');
  expect(within(screen.getByRole('navigation')).getByRole('link', { name: 'R' }).getAttribute('href')).toBe('/statistica/r');
  open('/fisica/r');
  expect(screen.getByRole('heading', { name: 'Pagina non trovata' })).toBeTruthy();
  expect(within(screen.getByRole('navigation')).queryByRole('link', { name: 'R' })).toBeNull();
});

test('elenco per appello, con il segno dei superati', async () => {
  open('/statistica/r');
  await screen.findByRole('link', { name: 'Gennaio uno' });
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Appello del 22 gennaio 2026', 'Appello del 6 luglio 2026']);
  const row = (name: string) => screen.getByRole('link', { name }).closest('li')!.textContent;
  expect(row('Gennaio uno')).toMatch(/E1.*superato/);
  expect(row('Gennaio tre')).toMatch(/E3/);
  expect(row('Gennaio tre')).not.toMatch(/superato/);
  expect(screen.getByRole('link', { name: 'Terremoti' }).getAttribute('href')).toBe(`/statistica/r/${ID}`);
  expect(outside()).toEqual([]);
});

test('Esegui mostra uscita e grafici, senza correggere; la bozza è di Statistica', async () => {
  const ta = await openExercise();
  fireEvent.input(ta, { target: { value: 'mean(d$depth)' } });
  click('Esegui');
  expect(await screen.findByText(/311\.4/)).toBeTruthy();
  expect(screen.getByRole('img', { name: 'Grafico 1 di 1' }).getAttribute('src')).toBe(png);
  expect(sent).toEqual([{ url: `/api/statistica/exercises/r/${ID}/run`, source: 'mean(d$depth)' }]);
  expect(screen.queryByText('Non superato')).toBeNull();
  expect(localStorage.getItem(`statistica:draft:r:${ID}`)).toBe('mean(d$depth)');
});

test('Esegui la selezione: solo quelle righe, con i numeri di riga dello script', async () => {
  const ta = await openExercise();
  expect((screen.getByRole('button', { name: 'Esegui la selezione' }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.input(ta, { target: { value: 'a <- 1\nb <- 2\nb\n' } });
  ta.setSelectionRange(7, 13);
  fireEvent.select(ta);
  await waitFor(() => expect((screen.getByRole('button', { name: 'Esegui la selezione' }) as HTMLButtonElement).disabled).toBe(false));
  click('Esegui la selezione');
  await waitFor(() => expect(sent.map((s) => s.source)).toEqual(['\nb <- 2']));
});

test('errore con la riga, guasto del computer, nessun output', async () => {
  await openExercise();
  // Il motore mette l'errore anche in coda all'uscita, come la console: si mostra una volta sola.
  run = { stdout: "[1] 7\noggetto 'x' non trovato\n", plots: [], durationMs: 5, error: { message: "oggetto 'x' non trovato", line: 3 } };
  click('Esegui');
  expect(await screen.findByText(/Errore alla riga 3/)).toBeTruthy();
  expect(screen.getByText('[1] 7')).toBeTruthy();
  expect(screen.getAllByText(/oggetto 'x' non trovato/)).toHaveLength(1);
  run = { stdout: '', plots: [], durationMs: 0, error: { message: 'Manca R' }, infrastructure: true };
  click('Esegui');
  expect(await screen.findByText(/non dipende dal tuo codice/)).toBeTruthy();
  expect(screen.queryByText(/Errore alla riga/)).toBeNull();
  run = { stdout: '', plots: [], durationMs: 5 };
  click('Esegui');
  expect(await screen.findByText(/Nessun output/)).toBeTruthy();
});

test('Correggi: controlli, grafici e domande di interpretazione; la nota svolta solo dopo', async () => {
  await openExercise();
  expect(screen.queryByRole('link', { name: /soluzione svolta/ })).toBeNull();
  expect(screen.queryByText(question.stem)).toBeNull();
  click('Correggi');
  expect(await screen.findByText('valori diversi')).toBeTruthy();
  expect(screen.getByRole('img', { name: 'Grafico 2 di 2' })).toBeTruthy();
  expect(await screen.findByText(question.stem)).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Domande di interpretazione' })).toBeTruthy();
  expect(screen.getByRole('link', { name: /soluzione svolta/ }).getAttribute('href')).toBe('obsidian://x');
  expect(sent).toEqual([{ url: `/api/statistica/exercises/r/${ID}/grade`, source: view.starter }]);
  expect(outside()).toEqual([]);
});

test('Correggi con un guasto: si dice che non conta, senza invito a ripassare', async () => {
  grade = { ...graded, outcome: 'error', infrastructure: true, checks: [{ name: 'esecuzione', passed: false, severity: 'error', message: 'Manca R' }], plots: [] };
  await openExercise();
  click('Correggi');
  expect(await screen.findByText(/non è stato registrato/)).toBeTruthy();
  expect(screen.queryByText(/Prima di riprovare/)).toBeNull();
});

test('commento: salvato a parte; il modello si chiede solo quando lo studente vuole', async () => {
  await openExercise();
  const box = screen.getByRole('textbox', { name: 'Il tuo commento' });
  expect(screen.getByText(/non viene corretto/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Mostra il commento modello senza scrivere' })).toBeTruthy();
  fireEvent.input(box, { target: { value: 'Due gruppi di profondità.' } });
  expect(urls.filter((u) => u.endsWith('/solution'))).toEqual([]);
  expect(screen.queryByText('due gruppi')).toBeNull();
  click('Confronta con il commento modello');
  expect(await screen.findByText('due gruppi')).toBeTruthy();
  expect(screen.queryByRole('textbox', { name: 'Soluzione' })).toBeNull();
  expect(localStorage.getItem(`statistica:draft:r:${ID}:commento`)).toBe('Due gruppi di profondità.');
  await openExercise();
  expect((screen.getByRole('textbox', { name: 'Il tuo commento' }) as HTMLTextAreaElement).value).toBe('Due gruppi di profondità.');
  expect(screen.queryByText('due gruppi')).toBeNull();
});

test('dalla tappa: ritorno alla stessa tappa', async () => {
  await openExercise('?tappa=1%2F1.13');
  expect(screen.getByRole('link', { name: /Torna alla tappa/ }).getAttribute('href')).toBe('/statistica/studia/1/1.13?passo=pratica');
  await openExercise();
  expect(screen.queryByRole('link', { name: /Torna alla tappa/ })).toBeNull();
});

test('Correggi toglie il risultato di «Esegui», che parlava del codice di prima', async () => {
  await openExercise();
  run = { stdout: '', plots: [png], durationMs: 5, error: { message: 'guasto', line: 3 } };
  click('Esegui');
  await screen.findByText(/Errore alla riga 3/);
  click('Correggi');
  await screen.findByText('valori diversi');
  expect(screen.queryByText(/Errore alla riga/)).toBeNull();
  expect(screen.queryByRole('img', { name: 'Grafico 1 di 1' })).toBeNull();
});
