/** Il calcolo dentro l'app: menu, pagine, tappa, ritorno alla tappa e progressi. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { CalcCheck, CalcView, LessonView, ProgressSummary, SubjectOverview } from '@so/shared';
import { App } from '../src/App.tsx';
import { memoryStorage } from './storage.ts';

const overview = (id: SubjectOverview['id'], calc: boolean): SubjectOverview =>
  ({ id, calc, examDate: null, steps: { done: 0, total: 0 }, resume: null, started: false, questions: false, exercises: calc, missing: [] });
const view: CalcView = { id: 'energia', title: 'Energia in un condensatore', chapter: 3, study: ['3.5'], seed: 0, text: 'Dati', parts: [{ id: 'f', label: 'Quota', needsUnit: false }] };
const corrected: CalcCheck = { status: 'corretta', passed: true, parts: [{ id: 'f', ok: true, message: 'Giusto.', expected: '2' }], steps: ['passo'], source: { note: 'N', section: 'E' } };
const lesson: LessonView = {
  chapter: 3, sezione: '3.5', sezioni: ['3.5'], title: 'Energia', minutes: 3, link: 'obsidian://x', status: 'fatta', markdown: 'Testo', pretest: null, check: [],
  practice: [{ id: 'energia', kind: 'calc', title: 'Energia in un condensatore', chapter: 3, passed: true, after: null }],
  prev: null, next: '3.6', optional: false, nextOptional: false,
};
const summary: ProgressSummary = {
  byChapter: [], byKind: [{ kind: 'numeric', attempts: 1, passed: 0 }], today: [], extraDue: [],
  mostFailed: [{ kind: 'numeric', exerciseId: 'calc:energia', title: 'Energia in un condensatore', fails: 1, attempts: 1, recovered: false }],
};

let urls: string[];
/** Il finto server ricorda i tentativi registrati, come quello vero: da lì viene «già superato». */
let recorded: boolean[];
/** Quante volte `/api/subjects` deve ancora fallire. */
let failures: number;
beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('sessionStorage', memoryStorage());
  urls = [];
  recorded = [];
  failures = 0;
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    urls.push(url);
    const json = (x: unknown) => new Response(JSON.stringify(x));
    if (url === '/api/subjects') {
      if (failures-- > 0) throw new TypeError('Failed to fetch');
      return json([overview('so', false), overview('statistica', false), overview('fisica', true)]);
    }
    if (init?.method === 'POST') {
      if (!url.endsWith('/check')) return json({ status: 'fatta' });
      const body = JSON.parse(init.body as string) as { answers: { f: string }; record: boolean };
      const passed = body.answers.f === '2';
      if (body.record) recorded.push(passed);
      return json({ ...corrected, passed, parts: [{ id: 'f', ok: passed, message: passed ? 'Giusto.' : 'No.', expected: '2' }] });
    }
    if (url === '/api/fisica/calc') return json([{ id: 'energia', title: view.title, chapter: 3, study: ['3.5'], passed: true }, { id: 'lavoro', title: 'Un lavoro', chapter: 3, study: ['3.5'] }]);
    if (url.startsWith('/api/fisica/calc/energia?')) return json({ ...view, seed: Number(new URL(url, 'http://x').searchParams.get('seed')) });
    if (url === '/api/fisica/study/3/3.5') return json({ ...lesson, practice: [{ ...lesson.practice[0]!, passed: recorded.includes(true) }] });
    if (url === '/api/fisica/study') return json([]);
    if (url === '/api/fisica/progress/summary') return json(summary);
    throw new Error(`indirizzo inatteso: ${url}`);
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); window.history.pushState(null, '', '/'); });

const open = (url: string) => { cleanup(); window.history.pushState(null, '', url); render(<App />); };
const menu = () => within(screen.getByRole('navigation')).getAllByRole('link').map((a) => `${a.textContent} ${a.getAttribute('href')}`);
const href = (name: string | RegExp) => screen.getByRole('link', { name }).getAttribute('href');
const here = () => window.location.pathname + window.location.search;

test('menu: «Esercizi» solo dove ci sono', async () => {
  open('/fisica/studia');
  await waitFor(() => expect(menu()).toEqual(['Studia /fisica/studia', 'Teoria /fisica/teoria', 'Esercizi /fisica/calcolo', 'Dashboard /fisica/dashboard']));
  open('/statistica');
  await screen.findByRole('link', { name: 'Vai al percorso' });
  await waitFor(() => expect(urls.filter((u) => u === '/api/subjects').length).toBeGreaterThan(1));
  expect(menu().join()).not.toContain('Esercizi');
  expect(screen.queryByRole('link', { name: 'Esercizi di calcolo' })).toBeNull();
});

test('pagina della materia: il collegamento agli esercizi di calcolo', async () => {
  open('/fisica');
  expect((await screen.findByRole('link', { name: 'Esercizi di calcolo' })).getAttribute('href')).toBe('/fisica/calcolo');
});

test('elenco con i titoli dei capitoli del profilo, ed esercizio', async () => {
  open('/fisica/calcolo');
  expect((await screen.findByRole('link', { name: view.title })).getAttribute('href')).toBe('/fisica/calcolo/energia');
  const row = (name: string) => screen.getByRole('link', { name }).closest('li')!.textContent;
  expect(row(view.title)).toContain('✓ superato');
  expect(row('Un lavoro')).toBe('Un lavoro');
  expect(screen.getByRole('heading', { level: 2 }).textContent).toMatch(/^Capitolo 3\. \S+/);
  open('/fisica/calcolo/energia');
  await screen.findByRole('heading', { name: view.title });
  expect(screen.queryByRole('link', { name: /Torna alla tappa/ })).toBeNull();
});

test('dalla tappa all’esercizio e ritorno', async () => {
  recorded = [true];
  open('/fisica/studia/3/3.5?passo=pratica');
  await screen.findByText('Tappa completata');
  expect(screen.getByText('già superato')).toBeTruthy();
  expect(href('Rifai ora')).toBe('/fisica/calcolo/energia?tappa=3%2F3.5');

  fireEvent.click(screen.getByRole('link', { name: 'Rifai ora' }));
  await screen.findByRole('heading', { name: view.title });
  // La tappa resta nell'indirizzo anche quando la pagina lo riscrive: ricaricando il ritorno c'è ancora.
  await waitFor(() => expect(here()).toBe('/fisica/calcolo/energia?seed=0&tappa=3%2F3.5'));
  expect(href(/Torna alla tappa/)).toBe('/fisica/studia/3/3.5?passo=pratica');
  // Anche i collegamenti alla teoria, e tutti gli altri, restano nella materia.
  expect(href('§3.5')).toBe('/fisica/studia/3/3.5?passo=leggi');
  const internal = [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href')!).filter((h) => h !== '/');
  expect(internal.filter((h) => !/^\/fisica(\/|$)/.test(h))).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'Nuovi dati' }));
  await waitFor(() => expect(here()).toMatch(/^\/fisica\/calcolo\/energia\?seed=[1-9]\d*&tappa=3%2F3\.5$/));
  expect(href(/Torna alla tappa/)).toBe('/fisica/studia/3/3.5?passo=pratica');
});

test('tappa scritta male nell’indirizzo: nessun ritorno', async () => {
  open('/fisica/calcolo/energia?tappa=boh');
  await screen.findByRole('heading', { name: view.title });
  expect(screen.queryByRole('link', { name: /Torna alla tappa/ })).toBeNull();
});

test('Dashboard: il calcolo fra i più sbagliati, con titolo e link della materia', async () => {
  open('/fisica/dashboard');
  await screen.findByText('Più sbagliati');
  expect(href(view.title)).toBe('/fisica/calcolo/energia');
});

const toExercise = async (name: string) => {
  fireEvent.click(await screen.findByRole('link', { name }));
  await screen.findByRole('textbox', { name: 'Quota' });
};
const give = async (value: string, expected: RegExp) => {
  fireEvent.input(screen.getByRole('textbox', { name: 'Quota' }), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Correggi' }));
  await screen.findByText(expected);
};
const backToStep = async () => {
  fireEvent.click(screen.getByRole('link', { name: /Torna alla tappa/ }));
  await screen.findByText('Tappa completata');
};

test('sbagliato, corretto, Nuovi dati, giusto: solo allora nella tappa è superato', async () => {
  open('/fisica/studia/3/3.5?passo=pratica');
  await toExercise('Fai ora');
  await give('7', /0 risultati giusti su 1/);
  await give('2', /Ora è giusto, ma conta la prima risposta/);
  await backToStep();
  expect(screen.queryByText('già superato')).toBeNull();

  // I dati di prima sono corretti: se ne hanno di nuovi.
  await toExercise('Fai ora');
  await waitFor(() => expect(here()).toMatch(/seed=[1-9]/));
  await give('2', /Tutto giusto/);
  await backToStep();
  expect(screen.getByText('già superato')).toBeTruthy();
});

test('uscita verso la teoria e rientro dalla tappa: stessi dati e stesse risposte', async () => {
  open('/fisica/studia/3/3.5?passo=pratica');
  await toExercise('Fai ora');
  fireEvent.click(screen.getByRole('button', { name: 'Nuovi dati' }));
  await waitFor(() => expect(here()).toMatch(/seed=[1-9]/));
  const address = here();
  fireEvent.input(await screen.findByRole('textbox', { name: 'Quota' }), { target: { value: '1,5' } });
  fireEvent.click(screen.getByRole('link', { name: '§3.5' }));
  await screen.findByText('Testo');
  open('/fisica/studia/3/3.5?passo=pratica');
  await toExercise('Fai ora');
  expect(here()).toBe(address);
  expect((screen.getByRole('textbox', { name: 'Quota' }) as HTMLInputElement).value).toBe('1,5');
});

test('menu: se l’elenco delle materie non arriva, si riprova al cambio di pagina', async () => {
  failures = 1;
  open('/fisica/studia');
  await waitFor(() => expect(urls).toContain('/api/subjects'));
  expect(menu().join()).not.toContain('Esercizi');
  fireEvent.click(screen.getByRole('link', { name: 'Dashboard' }));
  await waitFor(() => expect(menu().join()).toContain('Esercizi'));
});

test('tappa di un capitolo che non c’è: nessun ritorno', async () => {
  open('/fisica/calcolo/energia?tappa=99%2F99.1');
  await screen.findByRole('heading', { name: view.title });
  expect(screen.queryByRole('link', { name: /Torna alla tappa/ })).toBeNull();
});
