/** «Oggi» in `/` e nella pagina di una materia: elenco, date e minuti, ritorno alla pagina. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { SubjectOverview, TodayItem, TodaySubject, TodayView } from '@so/shared';
import { App } from '../src/App.tsx';
import { memoryStorage } from './storage.ts';

const lesson = (chapter: number, sezione: string, over: object = {}): TodayItem => ({ type: 'lesson', chapter, sezione, title: `Titolo ${sezione}`, minutes: 3, reason: 'prossima tappa', ...over });
const statItems: TodayItem[] = [
  { type: 'theory', chapter: 2, review: true, count: 12, ids: [], minutes: 12, reason: 'domande in scadenza' },
  lesson(3, '3.1', { done: true }), lesson(3, '3.2'), lesson(3, '3.3'), lesson(4, '4.1'),
  { type: 'code', kind: 'r', exerciseId: '2026-01-22-e1', title: 'Ozono', minutes: 40, reason: 'esercizio d’esame' },
];
const fisItems: TodayItem[] = [
  { type: 'theory', chapter: 1, review: false, count: 5, ids: [], minutes: 5, reason: 'domande nuove' },
  { type: 'numeric', module: 'calc:nube', title: 'Nube', minutes: 15, reason: 'esercizio nuovo' },
  { type: 'oral', id: 'o02-gauss', title: 'Che cosa dice Gauss?', chapter: 2, review: true, minutes: 5, reason: 'ripasso' },
  { type: 'rehearsal', title: 'Prova d’orale', path: '/fisica/orale/prova', minutes: 30, reason: 'manca poco' },
];
const stat = (over: Partial<TodaySubject> = {}): TodaySubject => ({ id: 'statistica', examDate: '2027-01-20', daysLeft: 26, items: statItems, doneMinutes: 3, notices: [], reread: [], ...over });
const fis = (over: Partial<TodaySubject> = {}): TodaySubject => ({ id: 'fisica', examDate: '2027-01-25', daysLeft: 31, items: fisItems, doneMinutes: 0, notices: [], reread: [], ...over });
const view = (subjects = [stat(), fis()], over: Partial<TodayView> = {}): TodayView => ({ day: '2026-12-25', minutesPerDay: 120, rule: 'La regola.', subjects, ...over });
const overview = (id: SubjectOverview['id'], examDate: string | null): SubjectOverview =>
  ({ id, examDate, steps: { done: 1, total: 9 }, resume: null, started: true, questions: true, exercises: true, missing: [] });

let current: TodayView | null;
let overviews: SubjectOverview[];
let puts: unknown[];
let refuse: string | null;
let gets: number;
beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('localStorage', memoryStorage());
  current = view();
  overviews = [overview('so', null), overview('statistica', '2027-01-20'), overview('fisica', null)];
  puts = [];
  refuse = null;
  gets = 0;
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/today/exam') {
      if (refuse) return new Response(JSON.stringify({ error: refuse }), { status: 409 });
      puts.push(JSON.parse(init!.body as string));
      return new Response('{"ok":true}');
    }
    if (url === '/api/today/settings') {
      if (refuse) return new Response(JSON.stringify({ error: refuse }), { status: 400 });
      puts.push(JSON.parse(init!.body as string));
      return new Response('{"ok":true}');
    }
    if (url === '/api/today') {
      gets++;
      return current ? new Response(JSON.stringify(current)) : new Response('{"error":"guasto"}', { status: 500 });
    }
    return new Response(JSON.stringify(overviews));
  }));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); window.history.pushState(null, '', '/'); });

const open = (url: string) => { window.history.pushState(null, '', url); render(<App />); };
const today = async () => within(await screen.findByRole('region', { name: 'Oggi' }));
const hrefs = (el: Element) => [...el.querySelectorAll('a')].map((a) => a.getAttribute('href'));

test('in «/» le due materie, con i link giusti; Sistemi Operativi non è compreso', async () => {
  open('/');
  await today();
  const region = screen.getByRole('region', { name: 'Oggi' });
  expect(hrefs(region)).toEqual(expect.arrayContaining([
    '/statistica/teoria/capitolo/2?ripasso=1&n=12', '/statistica/studia/3/3.2', '/statistica/studia/4/4.1', '/statistica/r/2026-01-22-e1',
    '/fisica/teoria/capitolo/1?nuove=1&n=5', '/fisica/calcolo/nube', '/fisica/orale/o02-gauss', '/fisica/orale/prova',
  ]));
  expect(region.textContent).toContain('120 minuti');
  expect(region.textContent).toMatch(/Sistemi Operativi non è compreso.*altra app/);
  expect(region.textContent).toContain('La regola.');
  expect(region.textContent).toContain('Mancano 26 giorni');
  // Prima delle materie.
  expect(region.compareDocumentPosition(screen.getByRole('region', { name: 'Statistica' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test('le tappe di un capitolo stanno in una riga, che porta alla prima da fare', async () => {
  open('/');
  const region = await today();
  const row = region.getByRole('link', { name: /^3 tappe, cap\. 3/ });
  expect(row.getAttribute('href')).toBe('/statistica/studia/3/3.2');
  const li = within(row.closest('li')!);
  expect(li.getByText('1 fatta su 3')).toBeTruthy();
  expect(li.getAllByRole('link', { hidden: true }).map((a) => a.getAttribute('href'))).toEqual(['/statistica/studia/3/3.2', '/statistica/studia/3/3.1', '/statistica/studia/3/3.2', '/statistica/studia/3/3.3']);
  expect(region.getByRole('link', { name: 'Tappa §4.1: Titolo 4.1' })).toBeTruthy();
});

test('nella pagina di una materia solo la sua parte e la sua data', async () => {
  open('/fisica');
  const region = await today();
  expect(region.queryByText(/Ozono/)).toBeNull();
  expect(region.getByRole('link', { name: 'Calcolo: Nube' })).toBeTruthy();
  expect(region.getByLabelText('Esame di Fisica II')).toBeTruthy();
  expect(region.queryByLabelText('Esame di Statistica')).toBeNull();
});

test('si manda solo ciò che è cambiato; elenco e data si aggiornano', async () => {
  current = view([stat(), fis({ examDate: null, daysLeft: null })]);
  open('/');
  const region = await today();
  expect(region.getByText(/Scrivi qui sotto la data dell’esame di Fisica II/)).toBeTruthy();
  const date = region.getByLabelText('Esame di Fisica II') as HTMLInputElement;
  expect(date.closest('details')!.open).toBe(true);
  fireEvent.input(date, { target: { value: '2027-02-01' } });
  current = view([stat(), fis({ examDate: '2027-02-01', daysLeft: 38 })]);
  overviews = [overviews[0]!, overviews[1]!, overview('fisica', '2027-02-01')];
  fireEvent.click(region.getByRole('button', { name: 'Salva' }));
  await region.findByText('Mancano 38 giorni all’esame');
  expect(puts).toEqual([{ examDates: { fisica: '2027-02-01' } }]);
  await screen.findByText('Esame: 1 febbraio 2027');
  expect((await region.findByRole('status')).textContent).toMatch(/Salvato/);
  // Il modulo resta aperto dov'era: chi usa la tastiera non perde il punto.
  expect(date.isConnected && date.closest('details')!.open).toBe(true);

  fireEvent.input(region.getByLabelText('Minuti al giorno, in tutto'), { target: { value: '60' } });
  fireEvent.input(date, { target: { value: '' } });
  fireEvent.click(region.getByRole('button', { name: 'Salva' }));
  await waitFor(() => expect(puts[1]).toEqual({ minutesPerDay: 60, examDates: { fisica: null } }));
});

test('un rifiuto del server si legge e non cancella ciò che è scritto', async () => {
  refuse = 'impostazioni non valide: i minuti';
  open('/');
  const region = await today();
  const minutes = region.getByLabelText('Minuti al giorno, in tutto') as HTMLInputElement;
  fireEvent.input(minutes, { target: { value: '100' } });
  fireEvent.click(region.getByRole('button', { name: 'Salva', hidden: true }));
  expect((await region.findByText(/impostazioni non valide/)).getAttribute('role')).toBe('alert');
  expect(minutes.value).toBe('100');
});

test('esame passato, vigilia, tutto fatto, da riprovare', async () => {
  current = view([
    stat({ examDate: '2026-12-20', daysLeft: -5, items: [], doneMinutes: 0 }),
    fis({ daysLeft: 1, items: [], doneMinutes: 20, reread: [{ label: '1. Cariche', link: '/fisica/studia/1' }] }),
  ], { rule: null });
  open('/');
  let region = await today();
  expect(region.getByText(/L’esame di Statistica è passato.*aggiorna la data/)).toBeTruthy();
  expect(region.getByLabelText('Esame di Statistica').closest('details')!.open).toBe(true);
  expect(region.getByText('L’esame è domani')).toBeTruthy();
  expect(region.getByText(/Per oggi hai finito: circa 20 minuti/)).toBeTruthy();
  expect(region.getByRole('link', { name: '1. Cariche' }).getAttribute('href')).toBe('/fisica/studia/1');
  cleanup();
  current = view([stat({ items: [{ ...statItems[5]!, tried: true }, { ...statItems[0]!, done: true }] }), fis({ items: [], doneMinutes: 0 })]);
  open('/');
  region = await today();
  expect(region.getByText('Da riprovare')).toBeTruthy();
  expect(region.getByText('Fatto')).toBeTruthy();
  expect(region.getByText('Per questa materia oggi non c’è niente da fare.')).toBeTruthy();
});

test('vigilia senza niente in scadenza: capitoli da rileggere, non «niente da fare»', async () => {
  current = view([fis({ daysLeft: 1, items: [], doneMinutes: 0, reread: [{ label: '1. Cariche', link: '/fisica/studia/1' }] })], { rule: null });
  open('/');
  const region = await today();
  expect(region.getByText('Non c’è niente in scadenza: rileggi con calma i capitoli qui sotto.')).toBeTruthy();
  expect(region.getByText('Da rileggere:')).toBeTruthy();
  expect(region.queryByText(/non c’è niente da fare/)).toBeNull();
});

test('tornando alla pagina l’elenco si rilegge: scheda, «indietro», mezzanotte di Roma', async () => {
  vi.useFakeTimers({ now: new Date('2026-12-25T22:58:30Z'), toFake: ['Date', 'setInterval', 'clearInterval'] });
  open('/');
  const region = await today();
  current = view([stat({ items: statItems.map((i) => ({ ...i, done: true })) }), fis()]);
  document.dispatchEvent(new Event('visibilitychange'));
  await region.findAllByText('Fatto');
  expect(gets).toBe(2);
  window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
  await waitFor(() => expect(gets).toBe(3));
  vi.advanceTimersByTime(60_000);
  expect(gets).toBe(3);
  vi.advanceTimersByTime(60_000);
  await waitFor(() => expect(gets).toBe(4));
  // Se una rilettura fallisce resta ciò che c'era.
  current = null;
  document.dispatchEvent(new Event('visibilitychange'));
  await waitFor(() => expect(gets).toBe(5));
  expect(screen.getByRole('region', { name: 'Oggi' })).toBeTruthy();
});

test('senza il piano la pagina resta quella di prima', async () => {
  current = null;
  open('/');
  await screen.findByText('Esame: 20 gennaio 2027');
  await waitFor(() => expect(gets).toBe(1));
  expect(screen.queryByRole('region', { name: 'Oggi' })).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
});

test('«Non oggi» rimanda la prova, «Fai la prova oggi» la rimette; il pulsante non perde il fuoco', async () => {
  const exam: TodayItem = { type: 'rehearsal', title: 'Prova intera: Appello', path: '/statistica/prove', minutes: 180, reason: 'manca poco' };
  const examDay = view([stat({ items: [exam] }), fis({ items: [] })], { exam: 'today' });
  current = examDay;
  open('/');
  const region = await today();
  const button = region.getByRole('button', { name: 'Non oggi' });
  button.focus();
  current = view(undefined, { exam: 'later' });
  fireEvent.click(button);
  expect((await region.findByRole('button', { name: 'Fai la prova oggi' })) === document.activeElement).toBe(true);
  expect(region.getByText(/Hai rimandato la prova/)).toBeTruthy();
  expect(region.getByRole('link', { name: 'Calcolo: Nube' })).toBeTruthy();
  current = examDay;
  fireEvent.click(region.getByRole('button', { name: 'Fai la prova oggi' }));
  await region.findByRole('button', { name: 'Non oggi' });
  expect(puts).toEqual([{ exam: 'later', day: '2026-12-25' }, { exam: 'today', day: '2026-12-25' }]);
});

test('«Non oggi» rifiutato si legge; senza prova non c’è', async () => {
  current = view(undefined, { exam: 'today' });
  refuse = 'il giorno è cambiato';
  open('/fisica');
  const region = await today();
  current = view();
  fireEvent.click(region.getByRole('button', { name: 'Non oggi' }));
  expect((await region.findByRole('alert')).textContent).toContain('il giorno è cambiato');
  await waitFor(() => expect(region.queryByRole('button', { name: 'Non oggi' })).toBeNull());
});

test('prima materia all’esame e senza voci: niente «Comincia dalla prima voce», che porterebbe all’altra', async () => {
  current = view([fis({ daysLeft: 0, items: [], reread: [{ label: '1. Cariche', link: '/fisica/studia/1' }] }), stat({ daysLeft: 1, doneMinutes: 0 })]);
  open('/');
  const region = await today();
  expect(region.queryByRole('link', { name: /Comincia dalla prima voce|Continua da dove sei/ })).toBeNull();
  cleanup();
  current = view([fis({ daysLeft: 0 }), stat({ daysLeft: 1, doneMinutes: 0 })]);
  open('/');
  expect((await today()).getByRole('link', { name: 'Comincia dalla prima voce' }).getAttribute('href')).toBe('/fisica/teoria/capitolo/1?nuove=1&n=5');
});
