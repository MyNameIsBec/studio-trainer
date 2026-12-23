import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, expect, test, vi } from 'vitest';
import type { PlanItem, ProgressSummary, StudyPlan } from '@so/shared';
import { TodayPlan } from '../src/components/TodayPlan.tsx';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const ITEMS: PlanItem[] = [
  { type: 'theory', chapter: 10, review: true, count: 12, ids: [], minutes: 12, reason: 'ripasso: 20 domande scadute' },
  { type: 'theory', chapter: 8, set: 'extra', review: false, count: 4, ids: [], minutes: 4, reason: 'argomenti d’esame fuori dal PDF' },
  { type: 'lesson', chapter: 3, sezione: 'lab.3', title: 'fork()', minutes: 2, reason: 'serve per «Pipe»' },
  { type: 'lesson', chapter: 12, sezione: 'approfondimenti', title: 'Approfondimenti', minutes: 6, reason: 'serve per «Media»' },
  { type: 'code', kind: 'program', exerciseId: 'f06', title: 'Pipe', minutes: 25, reason: 'nuovo, uscito: Prova', exam: 'Prova' },
  { type: 'numeric', module: 'banker', title: 'Algoritmo del banchiere', minutes: 15, reason: 'non ancora provato' },
  { type: 'simulation', mode: 'finale', minutes: 120, reason: 'mancano 9 giorni' },
];
const plan = (p: Partial<StudyPlan> = {}): StudyPlan => ({
  settings: { examDate: '2027-01-21', mode: 'finale', minutesPerDay: 90 }, daysLeft: 29, day: '2026-12-23', notices: [], reread: [], items: ITEMS, doneMinutes: 0,
  readiness: [{ area: 'script', done: 3, total: 25 }, { area: 'monitor', done: 0, total: 0 }, { area: 'theory', done: 10, total: 400 }], ...p,
});
const summary: ProgressSummary = {
  byChapter: [], byKind: [], mostFailed: [], extraDue: [],
  today: [{ chapter: 2, title: 'Hardware', priority: 1, reason: 'Da studiare', link: '/studia/2', noteLink: 'obsidian://x', due: 0, recentAttempts: 0, recentPassed: 0 }],
};
const serve = (first: StudyPlan, afterSave: StudyPlan = first) => {
  const calls: { url: string; method: string; body?: unknown }[] = [];
  let current = first;
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
    calls.push({ url, method: init?.method ?? 'GET', ...(init?.body ? { body: JSON.parse(init.body as string) } : {}) });
    if (url === '/api/settings') current = afterSave;
    return Promise.resolve(new Response(JSON.stringify(url === '/api/plan' ? current : url === '/api/settings' ? current.settings : summary)));
  }));
  return calls;
};
const hrefs = (c: Element) => [...c.querySelectorAll('a')].map((a) => a.getAttribute('href'));

test('elenco di oggi con motivo, minuti e link diretti', async () => {
  serve(plan());
  const { container } = render(<TodayPlan />);
  expect(await screen.findByText('Mancano 29 giorni all’esame')).toBeTruthy();
  expect(hrefs(container)).toEqual(expect.arrayContaining([
    '/teoria/capitolo/10?ripasso=1&n=12', '/teoria/extra/extra?nuove=1&n=4', '/studia/3/lab.3', '/c/f06', '/numerici/banker', '/simulazione',
  ]));
  expect(container.textContent).toContain('ripasso: 20 domande scadute');
  expect(container.textContent).toContain('25 min');
  expect(screen.getByRole('link', { name: 'Lezione: Approfondimenti del capitolo 12' })).toBeTruthy();
  expect(screen.getByRole('link', { name: /Comincia/ }).getAttribute('href')).toBe('/teoria/capitolo/10?ripasso=1&n=12');
  // barre di preparazione; un'area senza contenuti lo dice
  expect(screen.getByRole('progressbar', { name: /Script/ }).getAttribute('value')).toBe('3');
  expect(container.textContent).toContain('3 su 25');
  expect(container.textContent).toContain('ancora nessun esercizio');
  // con la data il riepilogo generico non si mostra
  expect(screen.queryByText('Cosa ripassare oggi')).toBeNull();
});

test('senza data: invita a metterla e lascia «Cosa ripassare oggi»', async () => {
  const calls = serve(plan({ settings: { examDate: null, mode: 'finale', minutesPerDay: 90 }, daysLeft: null }), plan({ daysLeft: 12 }));
  const { container } = render(<TodayPlan />);
  expect(await screen.findByText('Cosa ripassare oggi')).toBeTruthy();
  const date = screen.getByLabelText('Data dell’esame') as HTMLInputElement;
  expect(date.value).toBe('');
  expect(hrefs(container)).not.toContain('/c/f06');
  fireEvent.input(date, { target: { value: '2027-01-04' } });
  fireEvent.change(screen.getByLabelText('Prova'), { target: { value: 'completo' } });
  fireEvent.input(screen.getByLabelText('Minuti al giorno'), { target: { value: '45' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salva' }));
  expect(await screen.findByText('Mancano 12 giorni all’esame')).toBeTruthy();
  expect(calls.find((c) => c.url === '/api/settings')).toEqual({ url: '/api/settings', method: 'PUT', body: { examDate: '2027-01-04', mode: 'completo', minutesPerDay: 45 } });
});

test.each([
  [1, 'L’esame è domani'], [0, 'L’esame è oggi'],
])('a %i giorni: «%s»', async (daysLeft, text) => {
  serve(plan({ daysLeft }));
  render(<TodayPlan />);
  expect(await screen.findByText(text)).toBeTruthy();
  expect(screen.getByText('Solo ripasso: oggi niente di nuovo.')).toBeTruthy();
});

test('data passata: avviso e modulo aperto', async () => {
  serve(plan({ daysLeft: -3 }));
  const { container } = render(<TodayPlan />);
  expect((await screen.findByRole('alert')).textContent).toMatch(/aggiorna la data/i);
  expect(container.querySelector('details')!.open).toBe(true);
});

test('giornata finita, e giornata senza niente da fare', async () => {
  serve(plan({ items: [], doneMinutes: 95 }));
  render(<TodayPlan />);
  expect(await screen.findByText(/Per oggi hai finito/)).toBeTruthy();
  cleanup();
  serve(plan({ items: [] }));
  render(<TodayPlan />);
  expect(await screen.findByText(/Oggi non c’è niente in scadenza/)).toBeTruthy();
});

test('errore del salvataggio mostrato; se il piano non arriva resta il riepilogo', async () => {
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => Promise.resolve(
    init?.method === 'PUT' ? new Response(JSON.stringify({ error: 'impostazioni non valide' }), { status: 400 })
      : new Response(JSON.stringify(plan())))));
  render(<TodayPlan />);
  await screen.findByText('Mancano 29 giorni all’esame');
  fireEvent.submit(screen.getByRole('button', { name: 'Salva' }).closest('form')!);
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('impostazioni non valide'));
  cleanup();
  vi.stubGlobal('fetch', vi.fn((url: string) => Promise.resolve(url === '/api/plan' ? new Response('', { status: 404 }) : new Response(JSON.stringify(summary)))));
  render(<TodayPlan />);
  expect(await screen.findByText('Cosa ripassare oggi')).toBeTruthy();
});

test('voci fatte segnate come fatte: restano in elenco, e «Comincia» porta alla prima da fare', async () => {
  serve(plan({ items: [{ ...ITEMS[0]!, done: true }, ITEMS[4]!], doneMinutes: 12 }));
  const { container } = render(<TodayPlan />);
  await screen.findByText('Mancano 29 giorni all’esame');
  expect(container.querySelectorAll('.plan-items > li.done')).toHaveLength(1);
  expect(container.querySelector('li.done')!.textContent).toContain('Fatto');
  expect(screen.getByRole('link', { name: /Comincia|Continua/ }).getAttribute('href')).toBe('/c/f06');
  expect(container.textContent).toContain('circa 25 minuti');
});

test('tutto fatto: lo dice, con l’elenco sotto', async () => {
  serve(plan({ items: [{ ...ITEMS[0]!, done: true }], doneMinutes: 40 }));
  const { container } = render(<TodayPlan />);
  expect(await screen.findByText(/Per oggi hai finito: circa 40 minuti/)).toBeTruthy();
  expect(container.querySelectorAll('.plan-items > li')).toHaveLength(1);
  expect(screen.queryByRole('link', { name: /Comincia|Continua/ })).toBeNull();
});

test('le lezioni brevi che preparano un esercizio stanno sotto di lui, in una riga che si apre', async () => {
  const prepares = { kind: 'program' as const, exerciseId: 'f06', title: 'Pipe' };
  const lesson = (sezione: string, minutes: number, done = false): PlanItem => ({ type: 'lesson', chapter: 3, sezione, title: `S${sezione}`, minutes, reason: 'serve per «Pipe»', prepares, ...(done && { done }) });
  serve(plan({ items: [lesson('3.1', 2, true), lesson('3.2', 3), lesson('3.3', 4), ITEMS[4]!] }));
  const { container } = render(<TodayPlan />);
  await screen.findByText('Mancano 29 giorni all’esame');
  expect(container.querySelectorAll('.plan-items > li')).toHaveLength(1);
  expect(container.querySelector('summary')!.textContent).toBe('Prima 3 lezioni brevi: 9 min (1 fatta)');
  expect(container.querySelectorAll('.plan-lessons li')).toHaveLength(3);
  expect(screen.getByRole('link', { name: /Comincia|Continua/ }).getAttribute('href')).toBe('/studia/3/3.2');
});

test('avvisi sotto il conto alla rovescia, e argomenti da rileggere quando non c’è niente', async () => {
  serve(plan({ items: [], daysLeft: 1, notices: ['La simulazione non viene proposta.'], reread: [{ label: 'Deadlock', link: '/studia/10/10.1?passo=leggi' }] }));
  const { container } = render(<TodayPlan />);
  expect(await screen.findByText('La simulazione non viene proposta.')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Deadlock' }).getAttribute('href')).toBe('/studia/10/10.1?passo=leggi');
  expect(container.textContent).toContain('rileggi gli argomenti d’esame');
});

test('passata la mezzanotte il piano si ricarica', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date('2026-12-23T22:59:00Z'));
  const calls = serve(plan());
  render(<TodayPlan />);
  await screen.findByText('Mancano 29 giorni all’esame');
  await vi.advanceTimersByTimeAsync(30_000);
  expect(calls.filter((c) => c.url === '/api/plan')).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(90_000);
  expect(calls.filter((c) => c.url === '/api/plan').length).toBeGreaterThan(1);
  vi.useRealTimers();
});

test('lezioni per un esercizio che oggi non entra: una riga sola anche loro', async () => {
  const prepares = { kind: 'program' as const, exerciseId: 'f07', title: 'Due figli' };
  const lesson = (sezione: string): PlanItem => ({ type: 'lesson', chapter: 3, sezione, title: `S${sezione}`, minutes: 2, reason: 'serve per «Due figli»', prepares });
  serve(plan({ items: [lesson('lab.3'), lesson('lab.4'), ITEMS[5]!] }));
  const { container } = render(<TodayPlan />);
  await screen.findByText('Mancano 29 giorni all’esame');
  expect(container.querySelectorAll('.plan-items > li')).toHaveLength(2);
  expect(container.querySelector('.plan-items > li')!.textContent).toContain('Per prepararti a «Due figli»');
  expect(container.querySelector('summary')!.textContent).toBe('2 lezioni brevi: 4 min');
  expect(screen.getByRole('link', { name: /Comincia/ }).getAttribute('href')).toBe('/studia/3/lab.3');
});

test('un esercizio fallito oggi resta aperto, ma «Continua» porta alla prima voce non ancora provata', async () => {
  const failed: PlanItem = { ...ITEMS[4]!, tried: true, reason: 'oggi non è ancora passato, riprovalo' };
  serve(plan({ items: [failed, ITEMS[5]!] }));
  const { container } = render(<TodayPlan />);
  expect((await screen.findByRole('link', { name: /Continua/ })).getAttribute('href')).toBe('/numerici/banker');
  expect(container.textContent).toContain('oggi non è ancora passato, riprovalo');
  cleanup();
  serve(plan({ items: [failed, { ...ITEMS[5]!, done: true }] }));
  render(<TodayPlan />);
  expect((await screen.findByRole('link', { name: /Continua/ })).getAttribute('href')).toBe('/c/f06');
});

test('argomenti con lo stesso link da rileggere: nessuna chiave doppia', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const reread = [{ label: 'Lamport', link: '/studia/9/9.2?passo=leggi' }, { label: 'Peterson', link: '/studia/9/9.2?passo=leggi' }];
  const calls = serve(plan({ items: [], daysLeft: 1, reread }), plan({ items: [], daysLeft: 1, reread: [...reread].reverse() }));
  const { container } = render(<TodayPlan />);
  await screen.findByText('Lamport');
  fireEvent.submit(screen.getByRole('button', { name: 'Salva' }).closest('form')!);
  await waitFor(() => expect([...container.querySelectorAll('.plan-reread a')].map((a) => a.textContent)).toEqual(['Peterson', 'Lamport']));
  expect(calls.length).toBeGreaterThan(1);
  error.mockRestore();
});

test('il tempo di ciò che si è già provato non si conta due volte', async () => {
  serve(plan({ items: [{ ...ITEMS[4]!, tried: true }, ITEMS[5]!], doneMinutes: 25 }));
  const { container } = render(<TodayPlan />);
  await screen.findByText('Mancano 29 giorni all’esame');
  expect(container.textContent).toContain('circa 15 minuti, dopo i 25 già fatti');
});

test('resta solo ciò che oggi non è passato: non «0 minuti»', async () => {
  serve(plan({ items: [{ ...ITEMS[4]!, tried: true }, { ...ITEMS[5]!, done: true }], doneMinutes: 40 }));
  const { container } = render(<TodayPlan />);
  expect((await screen.findByRole('link', { name: /Continua/ })).getAttribute('href')).toBe('/c/f06');
  expect(container.textContent).not.toContain('circa 0 minuti');
  expect(container.textContent).toContain('Resta da riprovare ciò che oggi non è passato (40 minuti già fatti).');
});
