import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { CalcCheck, CalcView } from '@so/shared';
import { CalcIndex } from '../src/pages/calc/CalcIndex.tsx';
import { CalcPage } from '../src/pages/calc/CalcPage.tsx';
import { nextSeed } from '../src/pages/calc/client.ts';
import { memoryStorage } from './storage.ts';

const view = (seed: number): CalcView => ({
  id: 'forza', title: 'Una forza', chapter: 2, study: ['2.2'], seed, text: `Dati numero ${seed}`,
  parts: [{ id: 'f', label: 'Forza', needsUnit: true }, { id: 'p', label: 'Quota', needsUnit: false }],
  law: { question: 'Quale legge?', options: ['Coulomb', 'Gauss', 'Ohm'] },
});
const lawResult = (chosen: number) => ({
  ok: chosen === 0, correct: 0, chosenWhy: ['perché sì', 'Gauss no', 'Ohm no'][chosen]!, correctWhy: 'perché sì',
});
const corrected = (fOk: boolean): CalcCheck => ({
  status: 'corretta', passed: fOk, law: lawResult(0),
  parts: [{ id: 'f', ok: fOk, message: fOk ? 'Giusto.' : 'Manca il fattore 2.', expected: '777 mN' }, { id: 'p', ok: true, message: 'Giusto.', expected: '0,250' }],
  steps: ['Primo passaggio', 'Secondo passaggio'], source: { note: 'Nota', section: 'Esercizio 1' },
});

let answer: (body: { answers: Record<string, string> }) => CalcCheck;
let withLaw = true;
let recall: string | undefined;
const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
  const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status });
  if (init?.method === 'POST') {
    const body = JSON.parse(init.body as string);
    return json(body.answers ? answer(body) : { status: 'legge', law: lawResult(body.law) });
  }
  if (url === '/api/fisica/calc') {
    return json([{ id: 'forza', title: 'Una forza', chapter: 2, study: [] }, { id: 'campo', title: 'Un campo', chapter: 3, study: [] }]);
  }
  if (!url.startsWith('/api/fisica/calc/forza?')) return json({ error: 'esercizio non trovato' }, 404);
  const v = view(Number(new URL(url, 'http://x').searchParams.get('seed')));
  return json({ ...v, ...(withLaw ? {} : { law: undefined }), richiamo: recall });
});

beforeEach(() => {
  withLaw = true;
  recall = undefined;
  answer = () => corrected(true);
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('sessionStorage', memoryStorage());
  window.history.pushState(null, '', '/fisica/calcolo/forza');
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const open = () => render(<CalcPage prefix="/fisica" id="forza" />);
const checks = () => fetchMock.mock.calls.filter(([, i]) => i?.method === 'POST').map(([, i]) => JSON.parse(i!.body as string));
const chooseLaw = async (name: string) => {
  fireEvent.click(await screen.findByRole('radio', { name: new RegExp(name) }));
  fireEvent.click(screen.getByRole('button', { name: 'Conferma la legge' }));
  await screen.findByRole('button', { name: 'Correggi' });
};
const write = (label: string, value: string) => fireEvent.input(screen.getByRole('textbox', { name: label }), { target: { value } });
const correct = () => fireEvent.click(screen.getByRole('button', { name: 'Correggi' }));

test('elenco per capitolo, con i collegamenti della materia', async () => {
  render(<CalcIndex prefix="/fisica" chapterTitle={(n) => (n === 2 ? 'Elettrostatica' : 'Gauss')} />);
  expect((await screen.findByRole('link', { name: 'Una forza' })).getAttribute('href')).toBe('/fisica/calcolo/forza');
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Capitolo 2. Elettrostatica', 'Capitolo 3. Gauss']);
});

test('prima la legge, poi i campi, poi i passaggi', async () => {
  open();
  await screen.findByText('Dati numero 0');
  expect(screen.queryByRole('textbox')).toBeNull();
  await chooseLaw('Gauss');
  expect(screen.getByText(/Gauss no/)).toBeTruthy();
  expect(screen.getByText(/Quella giusta: perché sì/)).toBeTruthy();
  expect(screen.getByRole('link', { name: '§2.2' }).getAttribute('href')).toBe('/fisica/studia/2/2.2?passo=leggi');

  write('Forza', '777 mN'); write('Quota', '25%');
  correct();
  await screen.findByRole('button', { name: 'Mostra i passaggi' });
  expect(checks().at(-1)).toMatchObject({ seed: 0, law: 1, answers: { f: '777 mN', p: '25%' }, record: true });
  expect(screen.queryByText('Primo passaggio')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Mostra i passaggi' }));
  expect(screen.getByText('Primo passaggio')).toBeTruthy();
  expect(screen.getByText('777 mN')).toBeTruthy();
  // il tentativo lo registra il server: la pagina non ne manda un altro
  expect(fetchMock.mock.calls.some(([url]) => url.includes('attempts'))).toBe(false);
});

test('errore riconosciuto accanto al campo; correggersi non registra di nuovo', async () => {
  answer = () => corrected(false);
  open();
  await chooseLaw('Coulomb');
  write('Forza', '388 mN'); write('Quota', '0,25');
  correct();
  await screen.findByText(/Manca il fattore 2/);
  expect(screen.getByText(/1 risultato giusto su 2/)).toBeTruthy();

  write('Forza', '777 mN');
  expect(screen.queryByText(/Manca il fattore 2/)).toBeNull();
  answer = () => corrected(true);
  correct();
  await screen.findByText(/Tutto giusto/);
  expect(screen.getByText(/Ora è giusto, ma conta la prima risposta: per segnarlo come superato rifallo con Nuovi dati/)).toBeTruthy();
  expect(screen.getAllByRole('button', { name: 'Nuovi dati' })).toHaveLength(2);
  expect(checks().filter((b) => b.answers).map((b) => b.record)).toEqual([true, false]);
  // Riaprendo si vede com'era andata la prima volta, anche dopo la correzione.
  cleanup();
  open();
  await screen.findByText(/non l'hai superato/);
});

test('giusta alla prima: ricorreggendo si legge che è già superato, anche riaprendo', async () => {
  open();
  await chooseLaw('Coulomb');
  write('Forza', '777 mN'); write('Quota', '0,25');
  correct();
  await screen.findByText(/Tutto giusto/);
  expect(screen.queryByText(/conta la prima/i)).toBeNull();
  answer = () => corrected(false);
  write('Forza', '1 mN');
  correct();
  await screen.findByText(/resta superato/);
  cleanup();
  window.history.pushState(null, '', '/fisica/calcolo/forza?seed=0');
  open();
  await screen.findByText(/l'hai già superato/);
});

test('legge sbagliata: questi dati non si possono più superare, e si dice', async () => {
  answer = () => ({ ...(corrected(true) as Extract<CalcCheck, { status: 'corretta' }>), passed: false, law: lawResult(1) });
  open();
  await chooseLaw('Gauss');
  await screen.findByText(/Con questi dati l'esercizio non si può più superare/);
  write('Forza', '777 mN'); write('Quota', '0,25');
  correct();
  await screen.findByText(/Con la legge sbagliata questi dati non si possono più superare/);
  expect(screen.queryByText(/Puoi correggerti/)).toBeNull();
});

test('unità mancante: si riscrive, e la correzione dopo è ancora la prima', async () => {
  answer = () => ({ status: 'da-riscrivere', problems: [{ id: 'f', message: 'Manca l\'unità di misura.' }] });
  open();
  await chooseLaw('Coulomb');
  write('Forza', '777');
  correct();
  await screen.findByText(/Manca l'unità di misura/);
  expect(screen.queryByRole('button', { name: 'Mostra i passaggi' })).toBeNull();
  answer = () => corrected(true);
  write('Forza', '777 mN');
  correct();
  await screen.findByText(/Tutto giusto/);
  expect(checks().at(-1).record).toBe(true);
});

test('senza seme si riapre l’ultimo non corretto; un seme nuovo solo dopo la correzione', async () => {
  const reopen = () => { cleanup(); window.history.pushState(null, '', '/fisica/calcolo/forza'); open(); };
  const seed = () => window.location.search;
  open();
  await screen.findByText('Dati numero 0');
  fireEvent.click(screen.getByRole('button', { name: 'Nuovi dati' }));
  await screen.findByText(/^Dati numero [1-9]/);
  const second = seed();
  reopen();
  await screen.findByText(/^Dati numero/);
  expect(seed()).toBe(second);
  await chooseLaw('Coulomb');
  correct();
  await screen.findByText(/Tutto giusto/);
  reopen();
  await screen.findByText(/^Dati numero [1-9]/);
  expect(seed()).not.toBe(second);
});

test('«Nuovi dati» cambia seme e svuota tutto', async () => {
  open();
  await chooseLaw('Coulomb');
  write('Forza', '777 mN');
  fireEvent.click(screen.getByRole('button', { name: 'Nuovi dati' }));
  await waitFor(() => expect(screen.queryByText('Dati numero 0')).toBeNull());
  await screen.findByText(/^Dati numero [1-9]/);
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(window.location.search).toMatch(/^\?seed=[1-9]\d*$/);
});

test('dati da un elenco: «Nuovi dati» non ridà subito la stessa voce', () => {
  // 60 voci: i semi 1 e 60 danno la stessa, il seme 2 un'altra
  const random = vi.spyOn(Math, 'random');
  const draw = (...seeds: number[]) => { for (const s of seeds) random.mockReturnValueOnce((s - 1) / 999_999 + 1e-9); };
  try {
    draw(60, 2);
    expect(nextSeed({ seed: 1, variants: 60 })).toBe(2);
    draw(60);
    expect(nextSeed({ seed: 1 })).toBe(60);
    draw(5);
    expect(nextSeed({ seed: 0, variants: 1 })).toBe(5);
  } finally { random.mockRestore(); }
});

test('dopo un ricaricamento legge e risposte ci sono ancora', async () => {
  open();
  await chooseLaw('Coulomb');
  write('Forza', '777 mN');
  cleanup();
  open();
  expect((await screen.findByRole('textbox', { name: 'Forza' }) as HTMLInputElement).value).toBe('777 mN');
});

test('dati originali già fatti: riaprendo senza seme si hanno dati nuovi', async () => {
  localStorage.setItem('calc:/fisica:forza:0', 'corretto');
  open();
  await screen.findByText(/^Dati numero [1-9]/);
  cleanup();
  window.history.pushState(null, '', '/fisica/calcolo/forza?seed=0');
  open();
  await screen.findByText('Dati numero 0');
  // Il valore salvato dalle versioni precedenti non dice com'era andata.
  expect(screen.getByText(/già registrato/)).toBeTruthy();
});

test('Invio passa al campo dopo, Ctrl+Invio corregge; senza legge si parte dai risultati', async () => {
  withLaw = false;
  open();
  const first = await screen.findByRole('textbox', { name: 'Forza' });
  first.focus();
  fireEvent.keyDown(first, { key: 'Enter' });
  expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Quota' }));
  expect(checks()).toEqual([]);
  fireEvent.keyDown(document.activeElement!, { key: 'Enter', ctrlKey: true });
  await screen.findByText(/Tutto giusto/);
});

test('esercizio inesistente: il messaggio del server', async () => {
  render(<CalcPage prefix="/fisica" id="boh" />);
  expect((await screen.findByRole('alert')).textContent).toMatch(/esercizio non trovato/);
});

test('richiamo di teoria: chiuso all\'inizio, si apre prima di rispondere e si richiude', async () => {
  recall = 'La luce porta quantità di moto.';
  open();
  const button = await screen.findByRole('button', { name: 'Richiamo di teoria' });
  expect(button.getAttribute('aria-expanded')).toBe('false');
  expect(screen.queryByText(/quantità di moto/)).toBeNull();
  expect(screen.queryByRole('textbox')).toBeNull();
  fireEvent.click(button);
  expect(screen.getByText(/quantità di moto/)).toBeTruthy();
  expect(button.getAttribute('aria-expanded')).toBe('true');
  expect(checks()).toEqual([]);
  fireEvent.click(button);
  expect(screen.queryByText(/quantità di moto/)).toBeNull();
});

test('senza richiamo il pulsante non c\'è', async () => {
  open();
  await screen.findByText('Dati numero 0');
  expect(screen.queryByRole('button', { name: 'Richiamo di teoria' })).toBeNull();
});
