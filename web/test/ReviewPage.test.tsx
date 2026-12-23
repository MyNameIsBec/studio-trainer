import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { CodeExerciseView, CodeKind, SimulationReview, TheoryAnswerResult, TheoryQuestionView } from '@so/shared';
import { App } from '../src/App.tsx';
import { memoryStorage } from './storage.ts';

const question = (id: string, extra: Partial<TheoryQuestionView> = {}): TheoryQuestionView => ({
  id, chapter: 5, type: 'mcq', sezione: '5.5', stem: `Testo ${id}`, options: ['A', 'B', 'C', 'D'].map((o) => `${o} ${id}`), multiple: false, extra: false, ...extra,
});
const exercise = (kind: CodeKind, id: string, extra: Partial<CodeExerciseView> = {}): CodeExerciseView => ({
  id, kind, title: `Titolo ${id}`, chapter: 3, family: kind, trace: 'T', originalTrace: 'O', starter: 's', language: 'c', fileName: 'a.c',
  source: { note: 'Esami Passati', section: 'Quesito 1', link: `obsidian://${id}` }, hintCount: 0, ...extra,
});
const result = (questionId: string, correct: boolean): TheoryAnswerResult => ({
  questionId, correct, correctIndices: [1], spiegazione: `Spiegazione di ${questionId}`, sezione: '5.5', link: `obsidian://nota-${questionId}`, box: 1,
});

/** Ripasso di una prova: q2 e coda1 sbagliate; script fallito, monitor non corretto per il computer. */
function review(): SimulationReview {
  return {
    id: 'sim-1', mode: 'finale', pastExam: 'finale-2026-06-11',
    questions: [question('q2'), question('coda1', { chapter: 10, sezione: '10.2' })],
    exercises: [{ view: exercise('script', 's1', { study: ['12.3'] }), ungraded: false }, { view: exercise('monitor', 'm1'), ungraded: true }],
    scheduling: null, redone: [],
  };
}

let data: SimulationReview;
let answers: { questionId: string; selected: number[] }[];
let urls: string[];
/** La vista del ripasso non risponde (dopo il caricamento). */
let broken: boolean;
const json = (b: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(b), { status }));
beforeEach(() => {
  data = review();
  answers = [];
  urls = [];
  broken = false;
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('sessionStorage', memoryStorage());
  window.scrollTo = () => {};
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
    urls.push(url);
    if (url === '/api/theory/answer') {
      const body = JSON.parse(String(init!.body)) as { questionId: string; selected: number[] };
      answers.push(body);
      return json({ ...result(body.questionId, body.selected[0] === 1), sezione: body.questionId === 'coda1' ? '10.2' : '5.5' });
    }
    if (url === '/api/simulations/sim-1/review') return broken ? json({ error: 'server fermo' }, 500) : json(data);
    if (url === '/api/simulations/aperta/review') return json({ error: 'la prova non è ancora consegnata' }, 409);
    return json({ error: 'simulazione non trovata' }, 404);
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); window.history.pushState(null, '', '/'); });

const open = (id = 'sim-1') => { window.history.pushState(null, '', `/ripasso/${id}`); return render(<App />); };
const pick = async (text: string) => {
  fireEvent.click(await screen.findByRole('radio', { name: new RegExp(text) }));
  fireEvent.click(screen.getByRole('button', { name: 'Conferma' }));
};
const next = async (label: 'Avanti' | 'Concludi') => {
  fireEvent.click(await screen.findByRole('button', { name: label }));
  // a fine giro la vista si rilegge prima di dire cosa resta
  if (label === 'Concludi') await screen.findByRole('heading', { name: 'Cosa resta da rifare' });
};
const left = () => screen.getByRole('heading', { name: 'Cosa resta da rifare' }).parentElement!;

test('solo le domande sbagliate, senza risposta in vista; in testa quanto c’è da rifare; alla fine cosa resta, con i link', async () => {
  const { container } = open();
  expect(await screen.findByRole('heading', { name: 'Ripasso degli errori: Prova finale 11/06/2026' })).toBeTruthy();
  expect(screen.getByText('2 domande sbagliate e 1 esercizio da rifare; 1 non corretto per un problema del computer.')).toBeTruthy();
  expect(urls).toEqual(['/api/simulations/sim-1/review']); // il report, con le risposte, non si chiede
  // ciò che il server registra mentre si risponde
  data = { ...review(), redone: ['theory/q2'] };
  expect(screen.getByText('Domanda 1 di 2')).toBeTruthy();
  expect(container.textContent).toContain('Testo q2');
  expect(container.textContent).not.toMatch(/Spiegazione|risposta corretta/);
  expect((screen.getAllByRole('radio') as HTMLInputElement[]).some((i) => i.checked)).toBe(false);

  await pick('B q2');
  expect(await screen.findByText('Spiegazione di q2')).toBeTruthy();
  expect(answers).toEqual([{ questionId: 'q2', selected: [1] }]); // la stessa route del quiz: aggiorna Leitner
  await next('Avanti');
  expect(screen.getByText('Domanda 2 di 2')).toBeTruthy();
  await pick('C coda1');
  expect(await screen.findByText('Spiegazione di coda1')).toBeTruthy();
  await next('Concludi');

  expect(left().textContent).toContain('1 risposta giusta su 2');
  expect(left().textContent).toContain('Testo coda1');
  expect(left().textContent).not.toContain('Testo q2');
  expect(within(left()).getByRole('link', { name: 'Ripassa: Sezione 10.2' }).getAttribute('href')).toBe('/studia/10/10.2?passo=leggi');
  expect(within(left()).getByRole('link', { name: 'in Obsidian' }).getAttribute('href')).toBe('obsidian://nota-coda1');
  expect(within(left()).getByRole('link', { name: 'Titolo s1' }).getAttribute('href')).toBe('/script/s1');
  expect(within(left()).getByRole('link', { name: /§12\.3/ }).getAttribute('href')).toBe('/studia/12/12.3?passo=leggi');
  // il non corretto ha un elenco suo, con il link: non è un errore, ma è ancora da fare
  const ungraded = within(left()).getByRole('heading', { name: 'Non corretti per un problema del computer' }).nextElementSibling as HTMLElement;
  expect(within(ungraded).getByRole('link', { name: 'Titolo m1' }).getAttribute('href')).toBe('/monitor/m1');
  expect(screen.queryByText('Non resta nulla da rifare.')).toBeNull();
});

test('ciò che è già stato rifatto non si richiede: si parte dalle domande ancora da fare; «Rifai il ripasso» le ripropone tutte', async () => {
  data = { ...review(), redone: ['theory/q2', 'script/s1'] };
  open();
  expect(await screen.findByText('Domanda 1 di 1')).toBeTruthy();
  expect(screen.getByText('1 domanda sbagliata; 1 non corretto per un problema del computer.')).toBeTruthy();
  await pick('B coda1');
  data = { ...review(), redone: ['theory/q2', 'theory/coda1', 'script/s1'] };
  await next('Concludi');
  expect(left().textContent).not.toContain('Testo q2');
  expect(left().textContent).not.toContain('Testo coda1');
  expect(screen.getByText(/Superati dopo la prova/).textContent).toContain('Titolo s1');
  expect(screen.queryByText('Non resta nulla da rifare.')).toBeNull(); // il monitor non è mai stato corretto
  fireEvent.click(screen.getByRole('button', { name: 'Rifai il ripasso' }));
  expect(await screen.findByText('Domanda 1 di 2')).toBeTruthy();
  await pick('A q2'); // sbagliata adesso: torna tra le cose da rifare
  data = { ...review(), redone: ['theory/coda1', 'script/s1'] };
  await next('Avanti');
  await pick('B coda1');
  await next('Concludi');
  expect(left().textContent).toContain('Testo q2');
});

test('tutto rifatto, non corretto compreso: non resta nulla', async () => {
  data = { ...review(), redone: ['theory/q2', 'theory/coda1', 'script/s1', 'monitor/m1'] };
  open();
  expect(await screen.findByText('Hai già rifatto giuste tutte le domande sbagliate.')).toBeTruthy();
  expect(screen.getByText('Non resta nulla da rifare.')).toBeTruthy();
  expect(screen.queryByRole('radio')).toBeNull();
  expect(screen.getByRole('button', { name: 'Rifai il ripasso' })).toBeTruthy();
});

test('la lista di un giro resta quella anche se intanto il server dice che una è rifatta; in un’altra scheda si riparte da ciò che manca', async () => {
  const first = open();
  await pick('B q2');
  await screen.findByText('Spiegazione di q2');
  first.unmount();
  data = { ...review(), redone: ['theory/q2'] };
  const second = open();
  expect(await screen.findByText('Domanda 1 di 2')).toBeTruthy();
  second.unmount();
  sessionStorage.clear(); // scheda nuova
  open();
  expect(await screen.findByText('Domanda 1 di 1')).toBeTruthy();
  expect(screen.getByRole('radio', { name: /B coda1/ })).toBeTruthy();
});

test('ricaricando a metà restano le risposte date, nello stesso ordine, senza registrarle di nuovo', async () => {
  const first = open();
  await pick('C q2');
  await screen.findByText('Spiegazione di q2');
  const order = () => [...document.querySelectorAll('.option .rich-text')].map((e) => e.textContent);
  const before = order();
  first.unmount();
  open();
  expect(await screen.findByText('Spiegazione di q2')).toBeTruthy();
  expect(order()).toEqual(before);
  expect((screen.getByRole('radio', { name: /C q2/ }) as HTMLInputElement).checked).toBe(true);
  expect(answers).toHaveLength(1);
});

test('nessuna domanda sbagliata: subito cosa resta; prova non consegnata o inesistente: lo dice', async () => {
  data = { ...review(), questions: [] };
  const first = open();
  expect(await screen.findByText('Nessuna domanda di teoria sbagliata.')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Titolo s1' })).toBeTruthy();
  first.unmount();

  const second = open('aperta');
  expect(await screen.findByText(/non è ancora consegnata/)).toBeTruthy();
  expect(screen.queryByRole('radio')).toBeNull();
  expect(screen.getByRole('link', { name: 'Vai alla prova' }).getAttribute('href')).toBe('/simulazione/aperta');
  second.unmount();

  open('boh');
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('simulazione non trovata'));
});

/** Un giro intero: q2 sbagliata, coda1 giusta. */
const finishRound = async () => {
  await pick('A q2');
  await next('Avanti');
  await pick('B coda1');
  await next('Concludi');
};
const listed = () => [...left().querySelectorAll('li .rich-text')].map((e) => e.textContent);
const reviews = () => urls.filter((u) => u.endsWith('/review')).length;

test('a fine giro la vista si rilegge: ciò che resta lo dice il server, non le risposte del giro', async () => {
  open();
  await screen.findByText('Domanda 1 di 2');
  // nel frattempo, nel quiz: q2 rifatta giusta e coda1 risbagliata
  data = { ...review(), redone: ['theory/q2'] };
  await finishRound();
  await waitFor(() => expect(listed()).toEqual(['Testo coda1']));
  expect(reviews()).toBe(2);
  expect(left().textContent).toContain('1 risposta giusta su 2'); // il giro resta com'è andato
});

test('stessa scheda, giro già finito: all’apertura vale il server, in tutti e due i versi', async () => {
  data = review();
  const first = open();
  await screen.findByText('Domanda 1 di 2');
  data = { ...review(), redone: ['theory/coda1'] };
  await finishRound();
  await waitFor(() => expect(listed()).toEqual(['Testo q2']));
  first.unmount();
  data = { ...review(), redone: ['theory/q2'] }; // poi nel quiz: q2 giusta, coda1 sbagliata
  open();
  await waitFor(() => expect(listed()).toEqual(['Testo coda1']));
});

test('rilettura fallita: valgono le risposte date da quando la pagina è aperta', async () => {
  open();
  await screen.findByText('Domanda 1 di 2');
  broken = true;
  await finishRound();
  await waitFor(() => expect(reviews()).toBe(2));
  expect(listed()).toEqual(['Testo q2']);
});

test('rilettura fallita: le risposte di un giro di prima del caricamento non valgono', async () => {
  const first = open();
  await screen.findByText('Domanda 1 di 2');
  await pick('A q2');
  await screen.findByText('Spiegazione di q2');
  first.unmount();
  data = { ...review(), redone: ['theory/q2'] }; // rifatta giusta nel quiz
  open();
  await screen.findByText('Spiegazione di q2');
  broken = true;
  await next('Avanti');
  await pick('B coda1');
  await next('Concludi');
  await waitFor(() => expect(reviews()).toBe(3));
  expect(screen.getByText('Non corretti per un problema del computer')).toBeTruthy();
  expect(listed()).toEqual([]);
});

test('«Rifai il ripasso»: in testa tutte le domande sbagliate in prova, non solo quelle che restano', async () => {
  data = { ...review(), redone: ['theory/q2', 'theory/coda1'] };
  open();
  fireEvent.click(await screen.findByRole('button', { name: 'Rifai il ripasso' }));
  expect(await screen.findByText('Domanda 1 di 2')).toBeTruthy();
  expect(screen.getByText('Tutte le 2 domande sbagliate in prova e 1 esercizio da rifare; 1 non corretto per un problema del computer.')).toBeTruthy();
});
