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
const summary = (p: { rows?: Record<number, [number, number]>; today?: ProgressSummary['today']; mostFailed?: ProgressSummary['mostFailed'] } = {}): ProgressSummary => {
  const rows = p.rows ?? {};
  return {
    byChapter: Array.from({ length: 13 }, (_, i) => {
      const [passed, attempts] = rows[i + 1] ?? [0, 0];
      return { chapter: i + 1, title: `Titolo ${i + 1}`, attempts, passed, passRate: attempts ? passed / attempts : null };
    }),
    byKind: KINDS.map((kind) => ({ kind, attempts: 0, passed: 0 })),
    mostFailed: p.mostFailed ?? [],
    today: p.today ?? [],
  };
};
const serve = (body: ProgressSummary) =>
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(JSON.stringify(body)))));
const hrefs = (c: Element) => [...c.querySelectorAll('a')].map((a) => a.getAttribute('href'));

test('DashboardPage mostra percentuali e link "cosa ripassare oggi"', async () => {
  serve(summary({
    rows: { 12: [1, 3], 7: [30, 40] },
    today: [todayItem(7, { reason: 'Superato il 50% degli ultimi tentativi · 4 domande da ripassare', due: 4 }), todayItem(1, { reason: 'Da studiare', link: '/studia/1/1.1' })],
  }));
  const { container } = render(<DashboardPage />);
  expect(await screen.findByText(/33%/)).toBeTruthy();
  expect(container.textContent).toContain('1 su 3');
  expect(container.textContent).toContain('75%');
  expect(container.textContent).toContain('30 su 40');
  expect(hrefs(container)).toEqual(expect.arrayContaining(['/studia/7', '/studia/1/1.1', '/teoria/capitolo/7', 'obsidian://open?vault=AppuntiObsidian&file=n7']));
  // il quiz si propone solo se ci sono domande da ripassare
  expect(hrefs(container)).not.toContain('/teoria/capitolo/1');
  // pochi tentativi: segnalati solo dove sono pochi
  expect(screen.getAllByText('pochi tentativi')).toHaveLength(1);
  // i capitoli senza tentativi lo dicono a parole
  expect(screen.getAllByText('non ancora provato')).toHaveLength(11);
  expect(container.textContent).not.toMatch(/(?<!\d)0%/);
});

test('più sbagliati: titoli italiani e link all’esercizio', async () => {
  const row = (kind: 'script' | 'program' | 'monitor' | 'numeric', exerciseId: string, title = exerciseId) =>
    ({ kind, exerciseId, title, fails: 2, attempts: 3 });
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
  serve(summary({ rows: { 1: [6, 6] } }));
  const { container } = render(<DashboardPage />);
  expect(await screen.findByText(/Niente in sospeso/)).toBeTruthy();
  expect(screen.getByText(/Nessun esercizio fallito/)).toBeTruthy();
  expect(container.querySelector('table')).toBeNull();
});

test('in «Cosa ripassare oggi» ogni percentuale ha i suoi conteggi, su dashboard e home', async () => {
  serve(summary({
    today: [
      todayItem(10, { reason: 'Superato il 0% degli ultimi tentativi', recentAttempts: 1, recentPassed: 0 }),
      todayItem(9, { reason: 'Superato il 75% degli ultimi tentativi', recentAttempts: 20, recentPassed: 15 }),
      todayItem(1),
    ],
  }));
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
  const { container } = render(<App />);
  const h = await screen.findByRole('heading', { name: 'Cosa ripassare oggi' });
  const train = screen.getByRole('heading', { name: 'Allenati' });
  expect(h.compareDocumentPosition(train) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(container.querySelectorAll('.dash-today li')).toHaveLength(3);
  expect(hrefs(container)).toContain('/dashboard');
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
