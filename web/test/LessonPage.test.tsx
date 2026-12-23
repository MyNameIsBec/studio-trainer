import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { ChapterPath, ExerciseSummary, LessonView, PathStep, TheoryQuestionView } from '@so/shared';
import { App } from '../src/App.tsx';
import { LessonPage } from '../src/pages/LessonPage.tsx';
import { StudyIndexPage } from '../src/pages/StudyIndexPage.tsx';
import { memoryStorage } from './storage.ts';

const q = (id: string): TheoryQuestionView => ({
  id, chapter: 7, type: 'mcq', sezione: '7.5.3', stem: `Domanda ${id}`, options: ['uno', 'due', 'tre', 'quattro'], multiple: false, extra: false,
});
const exercise = (id: string, passed = false): ExerciseSummary & { passed: boolean } => ({ id, kind: 'script', title: `Esercizio ${id}`, chapter: 12, family: 'bash', passed });
const RIGHT = 1;

let view: LessonView;
let calls: { url: string; body: Record<string, unknown> | null }[];
const json = (b: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(b), { status }));
const posts = (part: string) => calls.filter((c) => c.body && c.url.includes(part)).map((c) => c.body);

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  view = {
    chapter: 7, sezione: '7.5.3', sezioni: ['7.5', '7.5.3'], title: 'Strategia · Belady', minutes: 3, link: 'obsidian://x', status: 'da-fare',
    markdown: '## 7.5 Strategia\n\nIntro.\n\n### 7.5.3 Belady\n\nCon **FIFO** i fault crescono.',
    pretest: q('q1'), check: [q('q1'), q('q2')], practice: [exercise('a'), exercise('b', true)], prev: '7.4', next: '7.6',
  };
  calls = [];
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null;
    calls.push({ url, body });
    if (url.endsWith('/pretest')) return json({ correct: (body!.selected as number[])[0] === RIGHT });
    if (url.endsWith('/status')) return json({ status: body!.status });
    if (url.endsWith('/api/theory/answer')) {
      return json({
        questionId: body!.questionId, correct: (body!.selected as number[])[0] === RIGHT, correctIndices: [RIGHT],
        spiegazione: `Perché ${String(body!.questionId)}.`, sezione: '7.5.3', link: 'obsidian://x', box: 1,
      });
    }
    return json(view);
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const button = (name: string | RegExp) => screen.findByRole('button', { name });
const answer = async (option: string) => {
  fireEvent.click(await screen.findByRole('radio', { name: new RegExp(option) }));
  fireEvent.click(await button('Conferma'));
};
const open = (read = false) => render(<LessonPage chapter="7" sezione="7.5.3" read={read} />);
const toCheck = async () => { open(true); fireEvent.click(await button('Passa alla verifica')); };

test('prova prima: l’errore è normale, la risposta giusta non si vede, nulla va in Leitner', async () => {
  const { container } = open();
  expect(await screen.findByRole('heading', { name: 'Strategia · Belady' })).toBeTruthy();
  expect(container.textContent).not.toContain('fault crescono');
  await answer('tre');
  expect(await screen.findByText(/Cercala nel testo/)).toBeTruthy();
  expect(container.textContent).not.toMatch(/risposta corretta/);
  expect(posts('/pretest')).toEqual([{ questionId: 'q1', selected: [2] }]);
  expect(posts('/answer')).toEqual([]);
  const next = await button('Leggi il testo');
  await waitFor(() => expect(document.activeElement).toBe(next));
  fireEvent.click(next);
  expect(await screen.findByText(/i fault crescono/)).toBeTruthy();
  // la domanda resta in vista mentre si legge
  expect(screen.getByText(/Mentre leggi, cerca/).parentElement!.textContent).toContain('Domanda q1');
});

test('percorso intero: verifica con lo stesso invio del quiz, poi tappa fatta ed esercizi', async () => {
  open();
  fireEvent.click(await button('Salta e leggi'));
  fireEvent.click(await button('Passa alla verifica'));
  expect(await screen.findByText('Domanda 1 di 2')).toBeTruthy();
  await answer('due');
  expect(posts('/status')).toEqual([{ status: 'iniziata' }]);
  fireEvent.click(await button('Avanti'));
  await answer('due');
  expect(await screen.findByText('Perché q2.')).toBeTruthy();
  expect(posts('/answer')).toEqual([{ questionId: 'q1', selected: [1] }, { questionId: 'q2', selected: [1] }]);
  // salvata alla risposta, non al clic dopo: chi chiude qui non perde la tappa
  await waitFor(() => expect(posts('/status').at(-1)).toEqual({ status: 'fatta' }));
  fireEvent.click(await button('Concludi'));
  expect(await screen.findByText(/2 su 2 alla prima/)).toBeTruthy();
  const now = screen.getByRole('link', { name: 'Fai ora' });
  expect(now.getAttribute('href')).toBe('/script/a');
  await waitFor(() => expect(document.activeElement).toBe(now)); // Invio fa l'esercizio, non lo salta
  expect(screen.getByRole('link', { name: /Più tardi/ }).getAttribute('href')).toBe('/studia/7/7.6');
  expect(screen.getByText('già superato')).toBeTruthy();
});

test('"Rifai la tappa" ricarica le domande e riparte dalla prova iniziale', async () => {
  view = { ...view, check: [q('q1')], practice: [] };
  await toCheck();
  await answer('due');
  fireEvent.click(await button('Concludi'));
  view = { ...view, pretest: q('q3'), check: [q('q3')], status: 'fatta' };
  fireEvent.click(await button('Rifai la tappa'));
  expect(await screen.findByText('Domanda q3')).toBeTruthy();
  expect(await button('Salta e leggi')).toBeTruthy();
  expect(screen.getByText(/già fatta/)).toBeTruthy();
});

test('errore: la domanda torna una volta sola in fondo, senza un nuovo tentativo', async () => {
  await toCheck();
  await answer('tre');
  expect(await screen.findByText('Perché q1.')).toBeTruthy();
  fireEvent.click(await button('Avanti'));
  await answer('due');
  expect(posts('/status').some((s) => s!.status === 'fatta')).toBe(false);
  fireEvent.click(await button('Avanti'));
  expect(await screen.findByText(/Di nuovo: l’avevi sbagliata/)).toBeTruthy();
  await answer('quattro'); // sbagliata ancora: non torna una terza volta
  expect(await screen.findByText('Risposta sbagliata')).toBeTruthy();
  fireEvent.click(await button('Concludi'));
  expect(await screen.findByText(/1 su 2 alla prima/)).toBeTruthy();
  expect(posts('/answer')).toHaveLength(2);
  expect(posts('/status').at(-1)).toEqual({ status: 'fatta' });
});

test('"Rileggi il passaggio" apre il testo in chiaro e torna alla stessa domanda', async () => {
  await toCheck();
  await answer('tre');
  fireEvent.click(await button('Rileggi il passaggio'));
  expect(await button('Torna alla verifica')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Termine coperto/ })).toBeNull();
  await waitFor(() => expect(document.activeElement?.textContent).toBe('7.5.3 Belady'));
  fireEvent.click(await button('Torna alla verifica'));
  expect(await screen.findByText('Perché q1.')).toBeTruthy();
  expect(screen.getByText('Domanda 1 di 3')).toBeTruthy();
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Avanti' })));
  expect(screen.queryByRole('link', { name: /Ripassa/ })).toBeNull(); // porterebbe via dalla verifica
});

test('tastiera: frecce e Invio avanzano, ma non dai campi e non per ripetizione', async () => {
  open(true);
  await waitFor(() => expect(document.activeElement?.textContent).toBe('7.5.3 Belady'));
  fireEvent.keyDown(document.body, { key: 'ArrowRight', repeat: true });
  fireEvent.keyDown(document.body, { key: 'ArrowRight', ctrlKey: true });
  fireEvent.keyDown(screen.getByRole('checkbox'), { key: 'Enter' });
  fireEvent.keyDown(screen.getByRole('button', { name: /Termine coperto/ }), { key: 'Enter' });
  expect(screen.queryByText('Domanda 1 di 2')).toBeNull();
  fireEvent.keyDown(document.body, { key: 'ArrowRight' });
  const first = await screen.findByRole('radio', { name: 'uno' });
  await waitFor(() => expect(document.activeElement).toBe(first));
  fireEvent.keyDown(first, { key: 'ArrowRight' }); // qui la freccia sceglie l'opzione
  expect(screen.getByText('Domanda 1 di 2')).toBeTruthy();
  fireEvent.keyDown(document.body, { key: 'ArrowLeft' }); // avanzato per sbaglio: si torna al testo
  await button('Passa alla verifica');
  fireEvent.keyDown(document.body, { key: 'Enter' });
  await answer('due');
  const next = await button('Avanti');
  await waitFor(() => expect(document.activeElement).toBe(next));
  fireEvent.keyDown(next, { key: 'ArrowRight' });
  expect(await screen.findByText('Domanda 2 di 2')).toBeTruthy();
});

test('sezione senza domande né esercizi: si legge e la tappa è fatta', async () => {
  view = { ...view, pretest: null, check: [], practice: [], next: null };
  open();
  fireEvent.click(await button('Ho finito di leggere'));
  expect(await screen.findByText('Tappa completata')).toBeTruthy();
  expect(posts('/status').at(-1)).toEqual({ status: 'fatta' });
  expect(screen.queryByText('Metti in pratica')).toBeNull();
  expect(screen.getByRole('link', { name: /percorso del capitolo 7/ }).getAttribute('href')).toBe('/studia/7');
});

test('aperta per rileggere un passaggio: niente prova iniziale e non diventa "iniziata"', async () => {
  open(true);
  await button('Passa alla verifica');
  expect(screen.queryByText('Domanda q1')).toBeNull();
  expect(posts('/status')).toEqual([]);
});

test('vault assente o sezione rinominata: il messaggio del server e una via d’uscita', async () => {
  vi.stubGlobal('fetch', vi.fn(() => json({ error: 'Cartella delle note non trovata: /x' }, 503)));
  open();
  expect((await screen.findByRole('alert')).textContent).toContain('Cartella delle note non trovata: /x');
  expect(screen.getByRole('link', { name: /percorso/ }).getAttribute('href')).toBe('/studia');
});

test('stato non salvato: lo si dice e si può riprovare', async () => {
  view = { ...view, pretest: null, check: [], practice: [] };
  open(true);
  const ok = fetch as ReturnType<typeof vi.fn>;
  await button('Ho finito di leggere');
  vi.stubGlobal('fetch', vi.fn(() => json({}, 500)));
  fireEvent.click(await button('Ho finito di leggere'));
  expect((await screen.findByRole('alert')).textContent).toContain('non salvata');
  vi.stubGlobal('fetch', ok);
  fireEvent.click(await button('Riprova a salvare'));
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  expect(posts('/status')).toEqual([{ status: 'fatta' }]);
});

const step = (sezione: string, status: PathStep['status'], at?: string): PathStep =>
  ({ sezione, sezioni: [sezione], title: `Titolo ${sezione}`, minutes: 3, status, questions: 2, practice: 1, ...(at && { at }) });
const paths: ChapterPath[] = [
  { chapter: 6, title: 'Organizzazione', steps: [step('6.1', 'fatta', '2026-01-01'), step('approfondimenti', 'da-fare')] },
  { chapter: 7, title: 'Gestione', steps: [step('7.1', 'fatta', '2026-01-02'), step('7.2', 'iniziata', '2026-01-03'), step('7.3', 'da-fare')] },
  { chapter: 8, title: 'Linux', steps: [], problem: 'Nota non leggibile: «08»' },
];

test('percorso: avanzamento per capitolo, si riprende da dove si era', async () => {
  vi.stubGlobal('fetch', vi.fn(() => json(paths)));
  render(<StudyIndexPage />);
  const resume = await screen.findByRole('link', { name: /Riprendi da dove eri.*7\.2 Titolo 7\.2/ });
  expect(resume.getAttribute('href')).toBe('/studia/7/7.2');
  await waitFor(() => expect(document.activeElement).toBe(resume));
  const groups = screen.getAllByRole('group') as HTMLDetailsElement[];
  expect(groups.map((g) => g.open)).toEqual([false, true]);
  // gli approfondimenti sono facoltativi: il capitolo 6 è completo
  expect(groups[0]!.textContent).toContain('1 di 1');
  expect(groups[1]!.textContent).toContain('1 di 3');
  expect(within(groups[1]!).getByRole('link', { name: /Titolo 7\.3/ }).getAttribute('href')).toBe('/studia/7/7.3');
  expect(screen.getByText(/Nota non leggibile/)).toBeTruthy();
});

test('rotte: la home propone Studia per prima, /studia e la lezione si aprono', async () => {
  vi.stubGlobal('fetch', vi.fn((url: string) => json(url.endsWith('/api/study') ? paths : view)));
  window.history.pushState(null, '', '/');
  const home = render(<App />);
  expect(within(screen.getByRole('main')).getAllByRole('link')[0]!.getAttribute('href')).toBe('/studia');
  expect(within(screen.getByRole('navigation')).getAllByRole('link')[0]!.textContent).toBe('Studia');
  home.unmount();
  window.history.pushState(null, '', '/studia/7');
  const one = render(<App />);
  expect(await screen.findByText(/Titolo 7\.3/)).toBeTruthy();
  expect(screen.queryByText(/Organizzazione/)).toBeNull();
  one.unmount();
  window.history.pushState(null, '', '/studia/7/7.5.3?passo=leggi');
  render(<App />);
  expect(await button('Passa alla verifica')).toBeTruthy();
  window.history.pushState(null, '', '/');
});
