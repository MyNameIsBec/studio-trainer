import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { TheoryAnswerResult, TheoryChaptersView, TheoryQuestionView } from '@so/shared';
import { QuestionCard } from '../src/components/QuestionCard.tsx';
import { TheoryPage } from '../src/pages/TheoryPage.tsx';
import { memoryStorage } from './storage.ts';

const chapters: TheoryChaptersView = {
  chapters: [
    { chapter: 7, title: 'Gestione della Memoria Virtuale', count: 3, correctPct: 67 },
    { chapter: 9, title: 'Esecuzione Concorrente Asincrona', count: 2, correctPct: null },
  ],
  extraSets: [{ key: 'extra', chapter: 8, title: 'Link e i-node', count: 1, correctPct: null }],
};
const q = (id: string, more: Partial<TheoryQuestionView> = {}): TheoryQuestionView => ({
  id, chapter: 7, type: 'mcq', sezione: '7.5.3', stem: `Domanda ${id}: cosa stampa \`a <b> c\`?`,
  options: ['uno', 'due', 'tre', 'quattro'], multiple: false, extra: false, ...more,
});
const result: TheoryAnswerResult = {
  questionId: 'c07-q001', correct: false, correctIndices: [1], spiegazione: 'Perché con FIFO i fault possono aumentare.',
  sezione: '7.5.3', link: 'obsidian://open?vault=AppuntiObsidian&file=x', box: 1,
};

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });
let questions: TheoryQuestionView[];
let answerResponse: () => Promise<Response>;
const calls = (path: string) => (fetch as ReturnType<typeof vi.fn>).mock.calls.filter((c) => String(c[0]).includes(path));

beforeEach(() => {
  questions = [q('c07-q001'), q('c07-q002', { multiple: true })];
  answerResponse = () => Promise.resolve(json(result));
  // Il mescolamento delle opzioni lo legge: senza, Node 26 avverte che il suo `localStorage` non c'è.
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('fetch', vi.fn((url: string) => {
    if (url.endsWith('/chapters')) return Promise.resolve(json(chapters));
    if (url.endsWith('/answer')) return answerResponse();
    if (url.endsWith('/flag')) return Promise.resolve(json({ ok: true }, 201));
    return Promise.resolve(json(questions));
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

test('elenco: capitoli con conteggio e % corrette, extra con badge', async () => {
  render(<TheoryPage />);
  expect((await screen.findByRole('link', { name: /Gestione della Memoria Virtuale/ })).getAttribute('href')).toBe('/teoria/capitolo/7');
  expect(screen.getByText(/3 domande · 67% corrette/)).toBeTruthy();
  expect(screen.getByText(/2 domande · mai provate/)).toBeTruthy();
  expect(screen.getByRole('link', { name: /Link e i-node/ }).getAttribute('href')).toBe('/teoria/extra/extra');
  expect(screen.getByText('Extra (non nel PDF)')).toBeTruthy();
});

test('TheoryPage: risponde, vede la spiegazione, segnala', async () => {
  const { container } = render(<TheoryPage chapter="7" />);
  expect(await screen.findByText('Domanda 1 di 2')).toBeTruthy();
  expect(calls('/api/theory/quiz')[0]![0]).toBe('/api/theory/quiz?chapter=7&size=10');
  expect(screen.getByText('a <b> c').tagName).toBe('CODE');
  const confirm = screen.getByRole('button', { name: 'Conferma' }) as HTMLButtonElement;
  expect(confirm.disabled).toBe(true);
  expect(screen.queryByRole('button', { name: 'Avanti' })).toBeNull();
  fireEvent.click(screen.getByRole('radio', { name: /tre/ }));
  fireEvent.click(confirm);
  expect(await screen.findByText(result.spiegazione)).toBeTruthy();
  expect(JSON.parse(calls('/answer')[0]![1].body)).toEqual({ questionId: 'c07-q001', selected: [2] });
  expect(screen.getByText('Risposta sbagliata')).toBeTruthy();
  expect(screen.getByText('due').closest('label')!.textContent).toContain('risposta corretta');
  expect(screen.getByText('tre').closest('label')!.textContent).toContain('la tua risposta (sbagliata)');
  expect(screen.getByRole('radio', { name: /tre/ }).matches(':disabled')).toBe(true);
  // si ripassa nell'app; Obsidian resta come seconda scelta
  expect(screen.getByRole('link', { name: 'Ripassa: Sezione 7.5.3' }).getAttribute('href')).toBe('/studia/7/7.5.3?passo=leggi');
  expect(screen.getByRole('link', { name: 'Sezione 7.5.3 in Obsidian' }).getAttribute('href')).toBe(result.link);

  const region = container.querySelector('[aria-live]')!; // c'è già, vuota: la conferma verrà annunciata
  expect(region.textContent).toBe('');
  fireEvent.click(screen.getByRole('button', { name: 'Segnala' }));
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('textbox', { name: /Motivo/ })));
  fireEvent.input(screen.getByRole('textbox', { name: /Motivo/ }), { target: { value: 'opzione B ambigua' } });
  fireEvent.click(screen.getByRole('button', { name: 'Invia segnalazione' }));
  const saved = await screen.findByText('Segnalazione salvata.');
  expect(saved.parentElement).toBe(region);
  await waitFor(() => expect(document.activeElement).toBe(saved));
  expect(JSON.parse(calls('/flag')[0]![1].body)).toEqual({ questionId: 'c07-q001', reason: 'opzione B ambigua' });
});

test('avanti: domanda successiva senza esito precedente, riepilogo finale e nuovo giro', async () => {
  render(<TheoryPage chapter="7" />);
  fireEvent.click(await screen.findByRole('radio', { name: /due/ }));
  answerResponse = () => Promise.resolve(json({ ...result, correct: true }));
  fireEvent.click(screen.getByRole('button', { name: 'Conferma' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Avanti' }));
  expect(screen.getByText('Domanda 2 di 2')).toBeTruthy();
  expect(screen.queryByText(result.spiegazione)).toBeNull();
  // tutto da tastiera: dopo "Avanti" il focus va sulla prima opzione
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('checkbox', { name: /uno/ })));
  fireEvent.click(screen.getByRole('checkbox', { name: /uno/ }));
  fireEvent.click(screen.getByRole('checkbox', { name: /due/ }));
  answerResponse = () => Promise.resolve(json(result));
  fireEvent.click(screen.getByRole('button', { name: 'Conferma' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Avanti' }));
  expect(JSON.parse(calls('/answer')[1]![1].body)).toEqual({ questionId: 'c07-q002', selected: [0, 1] });
  expect(screen.getByText('1 risposta corretta su 2')).toBeTruthy();
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Altro giro' })));
  expect(screen.getByRole('link', { name: 'Torna ai capitoli' }).getAttribute('href')).toBe('/teoria');
  fireEvent.click(screen.getByRole('button', { name: 'Altro giro' }));
  expect(await screen.findByText('Domanda 1 di 2')).toBeTruthy();
  expect(screen.queryByText(result.spiegazione)).toBeNull();
  expect((screen.getByRole('radio', { name: /due/ }) as HTMLInputElement).checked).toBe(false);
});

test('errore di invio: messaggio inline, selezione conservata, si può ritentare', async () => {
  render(<TheoryPage chapter="7" />);
  fireEvent.click(await screen.findByRole('radio', { name: /due/ }));
  answerResponse = () => Promise.resolve(json({}, 500));
  fireEvent.click(screen.getByRole('button', { name: 'Conferma' }));
  expect((await screen.findByRole('alert')).textContent).toContain('500');
  expect((screen.getByRole('radio', { name: /due/ }) as HTMLInputElement).checked).toBe(true);
  expect((screen.getByRole('button', { name: 'Conferma' }) as HTMLButtonElement).disabled).toBe(false);
});

test('doppio invio: una sola richiesta', async () => {
  answerResponse = () => new Promise<Response>(() => {});
  const { container } = render(<TheoryPage chapter="7" />);
  fireEvent.click(await screen.findByRole('radio', { name: /due/ }));
  const form = container.querySelector('form')!;
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(calls('/answer')).toHaveLength(1);
});

test('cambio capitolo con la risposta del primo in ritardo: resta il secondo', async () => {
  let resolveFirst: ((r: Response) => void) | null = null;
  vi.stubGlobal('fetch', vi.fn((url: string) => {
    if (url.includes('chapter=7')) return new Promise<Response>((res) => { resolveFirst = res; });
    return Promise.resolve(json([q('c09-q001', { stem: 'Domanda del nove' })]));
  }));
  const r = render(<TheoryPage chapter="7" />);
  r.rerender(<TheoryPage chapter="9" />);
  await screen.findByText('Domanda del nove');
  resolveFirst!(json([q('c07-q001', { stem: 'Domanda del sette' })]));
  await new Promise((res) => setTimeout(res, 20));
  expect(screen.queryByText('Domanda del sette')).toBeNull();
});

test('insieme extra: query per set, etichetta al posto della sezione', async () => {
  questions = [q('x08-q001', { extra: true, sezione: 'extra' })];
  answerResponse = () => Promise.resolve(json({ ...result, sezione: 'extra' }));
  render(<TheoryPage set="extra" />);
  fireEvent.click(await screen.findByRole('radio', { name: /due/ }));
  expect(calls('/quiz')[0]![0]).toBe('/api/theory/quiz?set=extra&size=10');
  fireEvent.click(screen.getByRole('button', { name: 'Conferma' }));
  expect((await screen.findByRole('link', { name: 'Extra (non nel PDF)' })).getAttribute('href')).toBe(result.link);
});

test('QuestionCard in modalità esame: nessuna conferma né esito, selezione controllata', async () => {
  const onChange = vi.fn();
  render(<QuestionCard question={q('c07-q001', { multiple: true })} mode="exam" selected={[0]} onChange={onChange} />);
  expect(screen.queryByRole('button')).toBeNull();
  expect((screen.getByRole('checkbox', { name: /uno/ }) as HTMLInputElement).checked).toBe(true);
  fireEvent.click(screen.getByRole('checkbox', { name: /tre/ }));
  await waitFor(() => expect(onChange).toHaveBeenCalledWith([0, 2]));
  expect(calls('/answer')).toHaveLength(0);
});

test('testo delle domande: backtick letterali conservati', () => {
  const options = ['`` `date` ``', "l'apice ` da solo", 'usa `ls -l` qui', 'niente'];
  const { container } = render(<QuestionCard question={q('c07-q001', { stem: 'S', options })} mode="exam" presentation={null} />);
  const labels = [...container.querySelectorAll('label')];
  expect(labels.map((l) => l.textContent)).toEqual(['`date`', "l'apice ` da solo", 'usa ls -l qui', 'niente']);
  expect([...container.querySelectorAll('code')].map((c) => c.textContent)).toEqual(['`date`', 'ls -l']);
});

test('solo il testo che comincia con un blocco di codice ha la classe apposta', () => {
  const options = ['```\nls\n```', 'prima:\n```\nls\n```', '```\nls\n```\ndopo', 'solo testo'];
  const { container } = render(<QuestionCard question={q('c07-q001', { stem: 'S', options })} mode="exam" presentation={null} />);
  expect([...container.querySelectorAll('.option .rich-text')].map((e) => e.classList.contains('starts-with-code'))).toEqual([true, false, true, false]);
});

test('risposta giusta: nessun invito a ripassare', async () => {
  answerResponse = () => Promise.resolve(json({ ...result, correct: true }));
  render(<QuestionCard question={q('c07-q001')} mode="practice" />);
  fireEvent.click(screen.getByRole('radio', { name: /due/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Conferma' }));
  expect(await screen.findByText('Risposta corretta')).toBeTruthy();
  expect(screen.queryByRole('link', { name: /Ripassa/ })).toBeNull();
});

test('il testo della domanda sta fuori dal fieldset e lo etichetta', () => {
  const stem = 'Cosa stampa?\n```c\nint main(void) {}\n```\nScegli.';
  const { container } = render(<QuestionCard question={q('c07-q001', { stem, multiple: true })} mode="practice" />);
  expect(container.querySelector('legend')).toBeNull();
  const group = screen.getByRole('group');
  const label = document.getElementById(group.getAttribute('aria-labelledby')!)!;
  expect(group.contains(label)).toBe(false);
  expect(label.querySelector('pre')!.textContent).toBe('int main(void) {}');
  // niente righe vuote attorno al blocco di codice
  expect(label.textContent).toBe('Cosa stampa?int main(void) {}Scegli.');
  expect(document.getElementById(group.getAttribute('aria-describedby')!)!.textContent).toContain('Più risposte corrette');
});

test('l’esito viene annunciato in una regione live già presente e, senza pagina quiz, riceve il focus', async () => {
  render(<QuestionCard question={q('c07-q001')} mode="practice" />);
  const live = screen.getByRole('status');
  expect(live.textContent).toBe('');
  fireEvent.click(screen.getByRole('radio', { name: /due/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Conferma' }));
  await screen.findByText(result.spiegazione);
  expect(screen.getByRole('status')).toBe(live);
  expect(live.textContent).toContain('Risposta sbagliata');
  await waitFor(() => expect(live.contains(document.activeElement)).toBe(true));
});

test('server spento: messaggio in italiano, non "Failed to fetch"', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
  render(<QuestionCard question={q('c07-q001')} mode="practice" />);
  fireEvent.click(screen.getAllByRole('radio')[0]!);
  fireEvent.click(screen.getByRole('button', { name: 'Conferma' }));
  const alert = (await screen.findByRole('alert')).textContent;
  expect(alert).toBe('Risposta non inviata: il server non risponde. Controlla che Studio Trainer sia avviato e riprova.');
});

test('ripasso senza domande dovute: lo dice e offre il quiz normale', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('[]'))));
  const { findByText, getByRole, container } = render(<TheoryPage chapter="7" ripasso />);
  expect(await findByText(/Nessuna domanda da ripassare/)).toBeTruthy();
  expect(getByRole('link', { name: 'Fai il quiz normale' }).getAttribute('href')).toBe('/teoria/capitolo/7');
  expect(container.textContent).not.toContain('Nessuna domanda disponibile');
});
