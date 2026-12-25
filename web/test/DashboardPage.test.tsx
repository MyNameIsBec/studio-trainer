import { cleanup, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, expect, test, vi } from 'vitest';
import type { ProgressSummary } from '@so/shared';
import { App } from '../src/App.tsx';
import { DashboardPage, TodayBrief } from '../src/pages/DashboardPage.tsx';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.pushState(null, '', '/');
});

const KINDS = ['script', 'program', 'monitor', 'theory', 'numeric'] as const;
const todayItem = (chapter: number, extra: Partial<ProgressSummary['today'][number]> = {}) => ({
  chapter, title: `Capitolo ${chapter}`, priority: 0.5, reason: 'Mai esercitato', link: `/studia/${chapter}`,
  noteLink: `obsidian://open?vault=AppuntiObsidian&file=n${chapter}`, due: 0, recentAttempts: 0, recentPassed: 0, ...extra,
});
const summary = (p: { rows?: Record<number, [number, number]>; today?: ProgressSummary['today']; mostFailed?: ProgressSummary['mostFailed']; extraDue?: ProgressSummary['extraDue']; due?: Record<number, number> } = {}): ProgressSummary => {
  const rows = p.rows ?? {};
  return {
    byChapter: Array.from({ length: 13 }, (_, i) => {
      const [passed, attempts] = rows[i + 1] ?? [0, 0];
      return { chapter: i + 1, title: `Titolo ${i + 1}`, attempts, passed, passRate: attempts ? passed / attempts : null, due: p.due?.[i + 1] ?? 0 };
    }),
    byKind: KINDS.map((kind) => ({ kind, attempts: kind === 'theory' ? Object.values(rows).reduce((n, [, a]) => n + a, 0) : 0, passed: 0 })),
    mostFailed: p.mostFailed ?? [],
    today: p.today ?? [],
    extraDue: p.extraDue ?? [],
  };
};
// Sulla home c'è il piano di studio: qui non risponde, e resta «Cosa ripassare oggi».
const serve = (body: ProgressSummary) =>
  vi.stubGlobal('fetch', vi.fn((url: string) => Promise.resolve(
    url === '/api/plan' ? new Response('', { status: 404 }) : new Response(JSON.stringify(body)))));
const hrefs = (c: Element) => [...c.querySelectorAll('a')].map((a) => a.getAttribute('href'));

test('DashboardPage mostra percentuali e link "cosa ripassare oggi"', async () => {
  serve(summary({
    rows: { 12: [1, 3], 7: [30, 40] },
    today: [todayItem(7, { reason: 'Superato: 50% · 4 domande da ripassare', due: 4 }), todayItem(1, { reason: 'Da studiare', link: '/studia/1/1.1' })],
  }));
  const { container } = render(<DashboardPage />);
  expect(await screen.findByText(/33%/)).toBeTruthy();
  expect(container.textContent).toContain('1 su 3');
  expect(container.textContent).toContain('75%');
  expect(container.textContent).toContain('30 su 40');
  expect(hrefs(container)).toEqual(expect.arrayContaining(['/studia/7', '/studia/1/1.1', '/teoria/capitolo/7?ripasso=1', 'obsidian://open?vault=AppuntiObsidian&file=n7']));
  // il ripasso si propone solo se ci sono domande da ripassare
  expect(screen.getAllByRole('link', { name: /Ripassa/ })).toHaveLength(1);
  // pochi tentativi: segnalati solo dove sono pochi
  expect(screen.getAllByText('pochi tentativi')).toHaveLength(1);
  // i capitoli senza tentativi lo dicono a parole
  expect(screen.getAllByText('non ancora provato')).toHaveLength(11);
  expect(container.textContent).not.toMatch(/(?<!\d)0%/);
});

test('per capitolo: «Ripassa» solo dove ci sono domande scadute', async () => {
  serve(summary({ rows: { 2: [1, 2], 3: [2, 2] }, due: { 2: 4 } }));
  render(<DashboardPage />);
  const link = await screen.findByRole('link', { name: 'Ripassa le domande del capitolo 2' });
  expect(link.getAttribute('href')).toBe('/teoria/capitolo/2?ripasso=1');
  expect(screen.getAllByRole('link', { name: /Ripassa/ })).toHaveLength(1);
});

test('più sbagliati: titoli italiani e link all’esercizio', async () => {
  const row = (kind: 'script' | 'program' | 'monitor' | 'numeric', exerciseId: string, title = exerciseId) =>
    ({ kind, exerciseId, title, fails: 2, attempts: 3, recovered: exerciseId === 'p01' });
  serve(summary({
    rows: { 12: [0, 9] },
    mostFailed: [row('program', 'p01', 'Pipeline'), row('numeric', 'paging:SECOND_CHANCE'), row('numeric', 'banker:multi-request'), row('numeric', 'scheduling')],
  }));
  const { container } = render(<DashboardPage />);
  expect((await screen.findByRole('link', { name: 'Pipeline' })).getAttribute('href')).toBe('/c/p01');
  expect(screen.getByRole('link', { name: 'Sostituzione delle pagine: Seconda chance' }).getAttribute('href')).toBe('/numerici/paging');
  expect(screen.getByRole('link', { name: 'Algoritmo del banchiere: più risorse, con una richiesta' }).getAttribute('href')).toBe('/numerici/banker');
  expect(screen.getByRole('link', { name: 'Scheduling della CPU' }).getAttribute('href')).toBe('/numerici/scheduling');
  expect(container.textContent).toContain('2 su 3');
  expect(screen.getAllByText('poi superato')).toHaveLength(1);
});

test('barre: mai 100% con un fallimento, mai 0% con un superato', async () => {
  serve(summary({ rows: { 1: [199, 200], 2: [1, 300] } }));
  const { container } = render(<DashboardPage />);
  await screen.findByText(/199 su 200/);
  expect(container.textContent).toContain('99% · 199 su 200');
  expect(container.textContent).toContain('1% · 1 su 300');
});

test('solo risposte extra: non dice che non ci sono tentativi', async () => {
  const s = summary({ today: [todayItem(1)] });
  s.byKind[3]!.attempts = 3;
  serve(s);
  render(<DashboardPage />);
  await screen.findByRole('heading', { name: 'Per capitolo' });
  expect(screen.queryByText(/Non hai ancora fatto tentativi/)).toBeNull();
});

test('senza «tutto a posto» dice che cosa manca', async () => {
  serve(summary({ rows: { 1: [1, 1], 2: [5, 5] }, today: [todayItem(1)] }));
  const { container } = render(<DashboardPage />);
  expect(await screen.findByText(/almeno 5 tentativi per capitolo.*ne mancano in 12 capitoli/)).toBeTruthy();
  expect(container.textContent).not.toMatch(/Niente in sospeso/);
});

test('domande extra dovute: link al ripasso dell’insieme, e niente «tutto a posto»', async () => {
  serve(summary({ rows: Object.fromEntries(Array.from({ length: 13 }, (_, i) => [i + 1, [5, 5]])), extraDue: [{ key: 'extra', title: 'Oltre', due: 3 }] }));
  window.history.pushState(null, '', '/so');
  for (const page of [<DashboardPage />, <App />]) {
    const { container, unmount } = render(page);
    const link = await screen.findByRole('link', { name: /Ripassa/ });
    expect(link.getAttribute('href')).toBe('/teoria/extra/extra?ripasso=1');
    expect(container.textContent).toContain('3 domande da ripassare');
    expect(container.textContent).not.toMatch(/Niente in sospeso/);
    unmount();
  }
});

test('primo giorno: un invito e da dove cominciare, niente barre a zero né tabelle vuote', async () => {
  serve(summary({ today: [todayItem(1, { reason: 'Da studiare', link: '/studia/1/1.1' })] }));
  const { container } = render(<DashboardPage />);
  expect(await screen.findByText(/Non hai ancora fatto tentativi/)).toBeTruthy();
  expect(container.querySelector('table')).toBeNull();
  expect(container.querySelector('.dash-bar')).toBeNull();
  expect(container.textContent).not.toContain('%');
  expect(hrefs(container)).toEqual(expect.arrayContaining(['/studia/1/1.1', '/studia', '/teoria', '/script']));
});

test('niente da ripassare: lo dice, e senza fallimenti non c’è tabella', async () => {
  serve(summary({ rows: Object.fromEntries(Array.from({ length: 13 }, (_, i) => [i + 1, [6, 6]])) }));
  const { container } = render(<DashboardPage />);
  expect(await screen.findByText(/Niente in sospeso/)).toBeTruthy();
  expect(screen.getByText(/Nessun esercizio fallito/)).toBeTruthy();
  expect(container.querySelector('table')).toBeNull();
});

test('in «Cosa ripassare oggi» ogni percentuale ha i suoi conteggi, su dashboard e home', async () => {
  serve(summary({
    today: [
      todayItem(10, { reason: 'Superato: 0%', recentAttempts: 1, recentPassed: 0 }),
      todayItem(9, { reason: 'Superato: 75%', recentAttempts: 20, recentPassed: 15 }),
      todayItem(1),
    ],
  }));
  window.history.pushState(null, '', '/so');
  for (const page of [<DashboardPage />, <App />]) {
    const { container, unmount } = render(page);
    await screen.findByRole('heading', { name: 'Cosa ripassare oggi' });
    const rows = [...container.querySelectorAll('.dash-today li')].map((li) => li.textContent);
    expect(rows[0]).toContain('0 su 1 superati, pochi tentativi');
    expect(rows[1]).toContain('15 su 20 superati');
    expect(rows[1]).not.toContain('pochi');
    expect(rows[2]).not.toContain(' su ');
    unmount();
  }
});

test('errore del server: messaggio', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
  render(<DashboardPage />);
  expect((await screen.findByRole('alert')).textContent).toMatch(/server non risponde/);
});

test('sulla home: al massimo 3 righe sopra «Allenati», e il link alla dashboard', async () => {
  serve(summary({ today: [todayItem(1), todayItem(2), todayItem(3)] }));
  window.history.pushState(null, '', '/so');
  const { container } = render(<App />);
  const h = await screen.findByRole('heading', { name: 'Cosa ripassare oggi' });
  const train = screen.getByRole('heading', { name: 'Allenati' });
  expect(h.compareDocumentPosition(train) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(container.querySelectorAll('.dash-today li')).toHaveLength(3);
  expect(hrefs(container)).toContain('/dashboard');
  expect(screen.getByText(/progressi dell’app Sistemi Operativi stanno in quell’altra app/)).toBeTruthy();
});

test('sulla home, se il riepilogo non arriva non compare nulla', async () => {
  const fetch = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
  vi.stubGlobal('fetch', fetch);
  const { container } = render(<TodayBrief />);
  await waitFor(() => expect(fetch).toHaveBeenCalled());
  await new Promise((r) => setTimeout(r, 0));
  expect(container.innerHTML).toBe('');
});

test('rotta /dashboard', async () => {
  serve(summary());
  window.history.pushState(null, '', '/dashboard');
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Come stai andando' })).toBeTruthy();
});
