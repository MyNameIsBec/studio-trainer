import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { CodeExerciseView, CodeKind, GradeReport, SubmittedSimulation, TheoryAnswerResult, TheoryQuestionView } from '@so/shared';
import { App } from '../src/App.tsx';
import { memoryStorage } from './storage.ts';

const question = (id: string, extra: Partial<TheoryQuestionView> = {}): TheoryQuestionView => ({
  id, chapter: 5, type: 'mcq', sezione: '5.5', stem: `Testo ${id}`, options: ['A', 'B', 'C', 'D'].map((o) => `${o} ${id}`), multiple: false, extra: false, ...extra,
});
const exercise = (kind: CodeKind, id: string, extra: Partial<CodeExerciseView> = {}): CodeExerciseView => ({
  id, kind, title: `Titolo ${id}`, chapter: 3, family: kind, trace: 'T', originalTrace: 'O', starter: 's', language: 'c', fileName: 'a.c',
  source: { note: 'Esami Passati', section: 'Quesito 1', link: `obsidian://${id}` }, hintCount: 0, ...extra,
});
const grade = (kind: CodeKind, exerciseId: string, outcome: GradeReport['outcome'], extra: Partial<GradeReport> = {}): GradeReport =>
  ({ kind, exerciseId, outcome, checks: [], warnings: [], notices: [], durationMs: 1, ...extra });
const result = (questionId: string, correct: boolean): TheoryAnswerResult => ({
  questionId, correct, correctIndices: [1], spiegazione: `Spiegazione di ${questionId}`, sezione: '5.5', link: `obsidian://nota-${questionId}`, box: 1,
});

/** Prova consegnata: q1 giusta, q2 e coda1 sbagliate; script fallito, C superato, monitor non corretto per il computer. */
function submitted(): SubmittedSimulation {
  const questions = [question('q1'), question('q2')];
  return {
    report: {
      id: 'sim-1', mode: 'finale', late: false,
      code: {
        script: grade('script', 's1', 'fail'), programs: [grade('program', 'f1', 'pass')],
        monitor: grade('monitor', 'm1', 'error', { infrastructure: true }),
      },
      theory: [result('q1', true), result('q2', false), result('coda1', false)], byChapter: [], byKind: [], weak: [],
    },
    view: {
      spec: {
        id: 'sim-1', seed: 1, mode: 'finale', durationMin: 120, startedAt: '2026-12-23T10:00:00.000Z', deadline: '2026-12-23T12:00:00.000Z',
        script: 's1', programs: ['f1'], monitor: 'm1', monitorFollowUp: ['coda1'], theoryBlocks: [], pastExam: 'finale-2026-06-11', shuffled: true,
      },
      script: exercise('script', 's1', { study: ['12.3'] }), programs: [exercise('program', 'f1')], monitor: exercise('monitor', 'm1'),
      monitorFollowUp: [question('coda1', { chapter: 10, sezione: '10.2' })],
      theory: [{ topic: 'frammentazione', label: 'Frammentazione', questions }],
    },
    submission: null, redone: [],
  };
}

// Molti passi con ricerche per ruolo: a macchina carica i 5 s non bastano.
vi.setConfig({ testTimeout: 20_000 });

let data: SubmittedSimulation | object;
let answers: { questionId: string; selected: number[] }[];
const json = (b: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(b), { status }));
beforeEach(() => {
  data = submitted();
  answers = [];
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('sessionStorage', memoryStorage());
  window.scrollTo = () => {};
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
    if (url === '/api/theory/answer') {
      const body = JSON.parse(String(init!.body)) as { questionId: string; selected: number[] };
      answers.push(body);
      return json({ ...result(body.questionId, body.selected[0] === 1), sezione: body.questionId === 'coda1' ? '10.2' : '5.5' });
    }
    if (url === '/api/simulations/sim-1') return json(data);
    return json({ error: 'simulazione non trovata' }, 404);
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); window.history.pushState(null, '', '/'); });

const open = (id = 'sim-1') => { window.history.pushState(null, '', `/ripasso/${id}`); return render(<App />); };
const pick = async (text: string) => {
  fireEvent.click(await screen.findByRole('radio', { name: new RegExp(text) }));
  fireEvent.click(screen.getByRole('button', { name: 'Conferma' }));
};

test('solo le domande sbagliate, senza risposta in vista; poi la spiegazione; alla fine cosa resta, con i link', async () => {
  const { container } = open();
  expect(await screen.findByRole('heading', { name: 'Ripasso degli errori: Prova finale 11/06/2026' })).toBeTruthy();
  expect(screen.getByText('Domanda 1 di 2')).toBeTruthy();
  expect(container.textContent).toContain('Testo q2');
  expect(container.textContent).not.toContain('Testo q1');
  expect(container.textContent).not.toMatch(/Spiegazione|risposta corretta/);
  expect((screen.getAllByRole('radio') as HTMLInputElement[]).some((i) => i.checked)).toBe(false);

  await pick('B q2');
  expect(await screen.findByText('Spiegazione di q2')).toBeTruthy();
  expect(answers).toEqual([{ questionId: 'q2', selected: [1] }]); // la stessa route del quiz: aggiorna Leitner
  fireEvent.click(screen.getByRole('button', { name: 'Avanti' }));
  expect(screen.getByText('Domanda 2 di 2')).toBeTruthy();
  await pick('C coda1');
  expect(await screen.findByText('Spiegazione di coda1')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Concludi' }));

  const left = screen.getByRole('heading', { name: 'Cosa resta da rifare' }).parentElement!;
  expect(left.textContent).toContain('1 risposta giusta su 2');
  expect(left.textContent).toContain('Testo coda1');
  expect(left.textContent).not.toContain('Testo q2');
  expect(within(left).getByRole('link', { name: 'Ripassa: Sezione 10.2' }).getAttribute('href')).toBe('/studia/10/10.2?passo=leggi');
  expect(within(left).getByRole('link', { name: 'in Obsidian' }).getAttribute('href')).toBe('obsidian://nota-coda1');
  // lo script fallito, con la sezione; il C superato no; il monitor non corretto non è un errore
  expect(within(left).getByRole('link', { name: 'Titolo s1' }).getAttribute('href')).toBe('/script/s1');
  expect(within(left).getByRole('link', { name: /§12\.3/ }).getAttribute('href')).toBe('/studia/12/12.3?passo=leggi');
  expect(left.textContent).not.toContain('Titolo f1');
  expect(screen.getByText(/non corretto per un problema del computer/).textContent).toContain('Titolo m1');
});

test('un esercizio superato dopo la prova non è più da rifare', async () => {
  data = { ...submitted(), redone: ['script/s1'] };
  open();
  await pick('B q2');
  fireEvent.click(await screen.findByRole('button', { name: 'Avanti' }));
  await pick('B coda1');
  fireEvent.click(await screen.findByRole('button', { name: 'Concludi' }));
  expect(screen.getByText('Non resta nulla da rifare.')).toBeTruthy();
  expect(screen.getByText(/Superati dopo la prova/).textContent).toContain('Titolo s1');
});

test('ricaricando a metà restano le risposte date, nello stesso ordine, senza registrarle di nuovo; si può ricominciare', async () => {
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
  fireEvent.click(screen.getByRole('button', { name: 'Avanti' }));
  await pick('B coda1');
  fireEvent.click(await screen.findByRole('button', { name: 'Concludi' }));
  fireEvent.click(screen.getByRole('button', { name: 'Rifai il ripasso' }));
  expect(await screen.findByText('Domanda 1 di 2')).toBeTruthy();
  expect(screen.queryByText('Spiegazione di q2')).toBeNull();
});

test('nessuna domanda sbagliata: subito cosa resta; prova non consegnata o inesistente: lo dice', async () => {
  const all = submitted();
  all.report.theory = [result('q1', true)];
  data = all;
  const first = open();
  expect(await screen.findByText('Nessuna domanda di teoria sbagliata.')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Titolo s1' })).toBeTruthy();
  first.unmount();

  data = submitted().view; // non consegnata
  const second = open();
  expect(await screen.findByText(/non è ancora consegnata/)).toBeTruthy();
  expect(screen.queryByRole('radio')).toBeNull();
  expect(screen.getByRole('link', { name: 'Vai alla prova' }).getAttribute('href')).toBe('/simulazione/sim-1');
  second.unmount();

  open('boh');
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('simulazione non trovata'));
});
