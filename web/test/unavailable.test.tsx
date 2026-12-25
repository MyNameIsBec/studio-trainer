/** Una materia con l'archivio guasto: la home e ogni sua pagina dicono quale file, le altre restano come sono. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { SubjectId, SubjectOverview, TodayView } from '@so/shared';

vi.mock('../src/components/CodeEditor', () => ({ CodeEditor: () => <textarea aria-label="Codice" /> }));

import { App } from '../src/App.tsx';
import { memoryStorage } from './storage.ts';

const FILE = '/home/x/data/statistica/progress.sqlite';
const why = (label: string) => `I progressi di ${label} non si leggono: ${FILE} è danneggiato. Spostalo altrove e riavvia: le altre materie non sono toccate.`;
const NO_TODAY = '«Oggi» non è disponibile: i minuti e l’elenco del giorno stanno fra i progressi di Statistica, che non si leggono.';
const today: TodayView = { day: '2026-12-25', minutesPerDay: 120, rule: null, subjects: [{ id: 'statistica', examDate: null, daysLeft: null, doneMinutes: 0, notices: [], reread: [], items: [] }] };

let broken: SubjectId;
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });
const overview = (id: SubjectId): SubjectOverview => ({
  id, examDate: null, steps: { done: 0, total: broken === id ? 0 : 3 }, resume: null, started: false, questions: broken !== id, exercises: broken !== id, missing: [],
  ...(broken === id && { unavailable: why(id === 'fisica' ? 'Fisica II' : 'Statistica') }),
});
beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('sessionStorage', memoryStorage());
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === '/api/subjects') return json((['so', 'statistica', 'fisica'] as const).map(overview));
    if (url === '/api/today') return broken === 'statistica' ? json({ error: NO_TODAY }, 503) : json(today);
    if (url.startsWith(`/api/${broken}/`)) return json({ error: why('Statistica') }, 503);
    throw new Error(`indirizzo inatteso: ${url}`);
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); window.history.pushState(null, '', '/'); });
const open = (url: string) => { cleanup(); window.history.pushState(null, '', url); render(<App />); };

test('home con Statistica guasta: lo dice lì, «Oggi» spiega perché manca, le altre materie ci sono', async () => {
  broken = 'statistica';
  open('/');
  const section = (await screen.findByRole('heading', { name: 'Statistica' })).closest('section')!;
  await waitFor(() => expect(within(section).getByRole('alert').textContent).toMatch(/^Non disponibile\..*progress\.sqlite.*riavvia/));
  expect(await screen.findByText(NO_TODAY)).toBeTruthy();
  expect(screen.getAllByRole('alert')).toHaveLength(1);
  expect(screen.getAllByRole('progressbar')).toHaveLength(2);
});

test('home con Fisica guasta: «Oggi» resta, con una materia sola', async () => {
  broken = 'fisica';
  open('/');
  expect(await screen.findByText(/120 minuti al giorno per Statistica\. Sistemi Operativi non è compreso/)).toBeTruthy();
  await waitFor(() => expect(within(screen.getByRole('heading', { name: 'Fisica II' }).closest('section')!).getByRole('alert')).toBeTruthy());
});

const PAGES: [SubjectId, string[]][] = [
  ['statistica', ['', '/studia', '/studia/1', '/studia/1/1.1', '/teoria', '/teoria/capitolo/1', '/dashboard', '/r', '/r/2026-01-22-e1', '/prove', '/prove/x', '/calcolo', '/calcolo/x']],
  ['fisica', ['', '/studia', '/teoria', '/dashboard', '/calcolo', '/orale', '/orale/prova', '/orale/x']],
];
test.each(PAGES.flatMap(([id, paths]) => paths.map((p) => [id, `/${id}${p}`] as const)))('%s guasta: %s dice quale file e che cosa fare', async (id, url) => {
  broken = id;
  open(url);
  await waitFor(() => expect(document.querySelector('main')!.textContent).toMatch(/Non disponibile\..*riavvia/));
  expect(screen.getByRole('alert').textContent).toContain(FILE);
  expect(document.querySelectorAll('main a, main button')).toHaveLength(0);
});

test('rimesso a posto l’archivio e riavviata l’app, basta cambiare pagina', async () => {
  broken = 'statistica';
  open('/statistica/teoria');
  await screen.findByText('Non disponibile.');
  broken = 'fisica';
  fireEvent.click(screen.getByRole('link', { name: 'Statistica' }));
  expect(await screen.findByRole('link', { name: 'Vai al percorso' })).toBeTruthy();
  expect(screen.queryByText('Non disponibile.')).toBeNull();
});
