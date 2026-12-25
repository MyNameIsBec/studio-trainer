/** Gli esercizi in R: menu, elenco per appello, pagina con Esegui, Correggi, grafici, commento e domande, ritorno alla tappa. */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { SUBJECTS, type CodeExerciseView, type ExerciseSummary, type GradeReport, type RRunView, type SubjectOverview, type TheoryQuestionView } from '@so/shared';

// Come l'editor vero, riferisce la selezione: qui quella fatta nella textarea.
vi.mock('../src/components/CodeEditor', () => ({
  CodeEditor: (p: {
    value: string; readOnly?: boolean; label?: string; onChange(v: string): void;
    onSelection?(s: { text: string; before: string; after: string; linesAbove: number } | null): void;
    onRun?(s: { source: string; line: number }): Promise<number | undefined> | undefined;
  }) => (
    <textarea
      aria-label={p.readOnly ? 'Soluzione' : p.label} value={p.value} readOnly={p.readOnly}
      onInput={(e) => p.onChange((e.target as HTMLTextAreaElement).value)}
      // Il tasto vero è provato con l'editor: qui basta che la pagina esegua ciò che riceve.
      onKeyDown={(e) => {
        if (!e.ctrlKey || e.key !== 'Enter') return;
        const answer = p.onRun?.({ source: p.value, line: 2 });
        asked.push(answer === undefined ? 'ignorato' : 'preso');
        void answer?.then((next) => asked.push(next));
      }}
      onSelect={(e) => {
        const t = e.target as HTMLTextAreaElement;
        const text = t.value.slice(t.selectionStart, t.selectionEnd);
        const before = t.value.slice(0, t.selectionStart);
        const after = t.value.slice(t.selectionEnd);
        p.onSelection?.(text.trim() ? { text, before, after, linesAbove: before.split('\n').length - 1 } : null);
      }}
    />
  ),
}));

/** Che cosa la pagina ha risposto a ogni Ctrl+Invio dell'editor finto. */
const asked: unknown[] = vi.hoisted(() => []);

import { App } from '../src/App.tsx';
import { CodeExercisePage } from '../src/pages/CodeExercisePage.tsx';
import { SubjectProvider } from '../src/subject.ts';
import { memoryStorage } from './storage.ts';

const ID = '2026-07-06-e1';
const view: CodeExerciseView = {
  id: ID, kind: 'r', title: 'Terremoti', chapter: 1, family: 'descrittiva', exam: 'Appello del 6 luglio 2026', study: ['1.13'],
  studyLinks: [{ chapter: 1, sezione: '1.13', title: 'Variabili' }], trace: 'Studia i terremoti.', originalTrace: 'Traccia del docente',
  starter: 'data(quakes)\nd <- quakes\n', language: 'r', fileName: 'script.R', hintCount: 3,
  source: { note: 'Esame - Svolto', section: 'Esercizio 1', link: 'obsidian://x' },
};
const item = (id: string, title: string, exam: string, passed: boolean): ExerciseSummary =>
  ({ id, kind: 'r', title, chapter: 1, family: 'x', exam, passed });
const list = [
  item('2026-01-22-e1', 'Gennaio uno', 'Appello del 22 gennaio 2026', true),
  item('2026-01-22-e3', 'Gennaio tre', 'Appello del 22 gennaio 2026', false),
  item(ID, 'Terremoti', 'Appello del 6 luglio 2026', false),
];
const png = 'data:image/png;base64,AAAA';
const graded: GradeReport = {
  exerciseId: ID, kind: 'r', outcome: 'fail', durationMs: 900, warnings: [], notices: [], stdout: 'uscita', plots: [png, png],
  checks: [{ name: 'Medie', passed: false, severity: 'error', message: 'valori diversi' }],
};
const question: TheoryQuestionView = { id: 'c01-q900', chapter: 1, type: 'tf', sezione: '1.13', stem: 'La pendenza è positiva?', options: ['Vero', 'Falso'], multiple: false, extra: false, exercise: ID };
const overview: SubjectOverview = { id: 'statistica', r: true, examDate: null, steps: { done: 0, total: 0 }, resume: null, started: false, questions: false, exercises: true, missing: [] };

let run: RRunView;
let grade: GradeReport;
let sent: { url: string; source: string }[];
/** Se l'esercizio risulta già superato, ed errore dell'elenco (contenuto guasto). */
let passed: boolean;
let broken: string | null;
/** Se c'è, «Esegui» risponde solo quando lo si chiama. */
let hold: (() => void) | null | 'wait';
let urls: string[];
const json = (b: unknown) => new Response(JSON.stringify(b), { headers: { 'content-type': 'application/json' } });

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal('localStorage', memoryStorage());
  run = { stdout: '[1] 311.4\nWarning message:\nqualcosa\n', plots: [png], durationMs: 400 };
  grade = graded;
  sent = []; urls = []; asked.length = 0; passed = false; broken = null; hold = null;
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    urls.push(url);
    if (init?.method === 'POST') {
      sent.push({ url, ...(JSON.parse(init.body as string) as { source: string }) });
      if (url.endsWith('/run') && hold === 'wait') {
        const answer = run;
        await new Promise<void>((done) => { hold = done; });
        return json(answer);
      }
      return json(url.endsWith('/run') ? run : grade);
    }
    if (url === '/api/subjects') return json([overview]);
    if (url === '/api/statistica/exercises?kind=r') return broken ? new Response(JSON.stringify({ error: broken }), { status: 503 }) : json(list);
    if (url === `/api/statistica/exercises/r/${ID}`) return json({ ...view, passed });
    if (url === '/api/statistica/exercises/r/altro') return json({ ...view, id: 'altro', title: 'Altro esercizio', passed });
    if (url.endsWith('/solution')) return json({ code: 'medie <- 1', notes: [], errata: [], commento: 'La profondità ha **due gruppi**.' });
    if (url === `/api/statistica/theory/quiz?exercise=${ID}`) return json([question]);
    if (url === '/api/statistica/study') return json([]);
    throw new Error(`indirizzo inatteso: ${url}`);
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); window.history.pushState(null, '', '/'); });

const open = (url: string) => { cleanup(); window.history.pushState(null, '', url); render(<App />); };
const openExercise = async (query = '') => { open(`/statistica/r/${ID}${query}`); return (await screen.findByRole('textbox', { name: 'Codice R' })) as HTMLTextAreaElement; };
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const internal = () => [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href')!).filter((h) => h !== '/');
const outside = () => internal().filter((h) => !/^\/statistica(\/|$)/.test(h));

test('menu e pagina della materia: gli esercizi in R solo in Statistica', async () => {
  open('/statistica');
  expect((await screen.findByRole('link', { name: 'Esercizi in R' })).getAttribute('href')).toBe('/statistica/r');
  expect(within(screen.getByRole('navigation')).getByRole('link', { name: 'R' }).getAttribute('href')).toBe('/statistica/r');
  open('/fisica/r');
  expect(screen.getByRole('heading', { name: 'Pagina non trovata' })).toBeTruthy();
  expect(within(screen.getByRole('navigation')).queryByRole('link', { name: 'R' })).toBeNull();
});

test('elenco per appello, con il segno dei superati', async () => {
  open('/statistica/r');
  await screen.findByRole('link', { name: 'Gennaio uno' });
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Appello del 22 gennaio 2026', 'Appello del 6 luglio 2026']);
  const row = (name: string) => screen.getByRole('link', { name }).closest('li')!.textContent;
  expect(row('Gennaio uno')).toMatch(/E1.*superato/);
  expect(row('Gennaio tre')).toMatch(/E3/);
  expect(row('Gennaio tre')).not.toMatch(/superato/);
  expect(screen.getByRole('link', { name: 'Terremoti' }).getAttribute('href')).toBe(`/statistica/r/${ID}`);
  expect(outside()).toEqual([]);
});

test('elenco: gli appelli da parte per la prova finale sono segnati, e si aprono lo stesso', async () => {
  const last = list.at(-1)!;
  last.held = true;
  try {
    open('/statistica/r');
    const link = await screen.findByRole('link', { name: 'Terremoti' });
    expect(link.closest('li')!.textContent).toContain('tenuto da parte per la prova finale');
    expect(link.getAttribute('href')).toBe(`/statistica/r/${ID}`);
    expect(screen.getByRole('link', { name: 'Gennaio uno' }).closest('li')!.textContent).not.toContain('da parte');
  } finally { delete last.held; }
});

test('Esegui mostra uscita e grafici, senza correggere; la bozza è di Statistica', async () => {
  const ta = await openExercise();
  fireEvent.input(ta, { target: { value: 'mean(d$depth)' } });
  click('Esegui');
  expect(await screen.findByText(/311\.4/)).toBeTruthy();
  expect(screen.getByRole('img', { name: 'Grafico 1 di 1' }).getAttribute('src')).toBe(png);
  expect(sent).toEqual([{ url: `/api/statistica/exercises/r/${ID}/run`, source: 'mean(d$depth)' }]);
  expect(screen.queryByText('Non superato')).toBeNull();
  expect(localStorage.getItem(`statistica:draft:r:${ID}`)).toBe('mean(d$depth)');
});

test('Esegui la selezione: si manda la selezione con ciò che la precede', async () => {
  const ta = await openExercise();
  expect((screen.getByRole('button', { name: 'Esegui la selezione' }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.input(ta, { target: { value: 'a <- 1\nb <- 2\nb\n' } });
  ta.setSelectionRange(7, 13);
  fireEvent.select(ta);
  await waitFor(() => expect((screen.getByRole('button', { name: 'Esegui la selezione' }) as HTMLButtonElement).disabled).toBe(false));
  click('Esegui la selezione');
  await waitFor(() => expect(sent.map(({ url: _, ...body }) => body)).toEqual([{ before: 'a <- 1\n', code: 'b <- 2', after: '\nb\n' }]));
  expect(screen.queryByText(/parte da zero/)).toBeNull();
  expect(screen.getByText(/Ctrl\+Invio/)).toBeTruthy();
});

test('Ctrl+Invio: si manda tutto il file con la riga del cursore, e all’editor si dice dove andare', async () => {
  const ta = await openExercise();
  run = { stdout: '[1] 2\n', plots: [], durationMs: 3, ran: { from: 2, to: 4 }, next: 5 };
  fireEvent.keyDown(ta, { key: 'Enter', ctrlKey: true });
  // due volte di fila, prima che la pagina si ridisegni: una sola richiesta
  fireEvent.keyDown(ta, { key: 'Enter', ctrlKey: true });
  expect(await screen.findByRole('heading', { name: 'Risultato delle righe 2-4' })).toBeTruthy();
  expect(sent.map(({ url: _, ...body }) => body)).toEqual([{ source: view.starter, line: 2 }]);
  expect(asked).toEqual(['preso', 'ignorato', 5]);
});

test('Ctrl+Invio: una sola riga, errori più su, e niente da eseguire', async () => {
  const ta = await openExercise();
  run = { stdout: '', plots: [], durationMs: 3, ran: { from: 3, to: 3 }, beforeError: { message: 'guaio', line: 1 } };
  fireEvent.keyDown(ta, { key: 'Enter', ctrlKey: true });
  expect(await screen.findByRole('heading', { name: 'Risultato della riga 3' })).toBeTruthy();
  expect(screen.getByText(/Nelle righe precedenti: riga 1/)).toBeTruthy();
  run = { stdout: '', plots: [], durationMs: 3, ran: { from: 3, to: 3 }, beforeError: { message: 'guaio', line: 1, stopped: true } };
  fireEvent.keyDown(ta, { key: 'Enter', ctrlKey: true });
  expect(await screen.findByText(/L’istruzione non è stata eseguita/)).toBeTruthy();
  run = { stdout: '', plots: [], durationMs: 0 };
  fireEvent.keyDown(ta, { key: 'Enter', ctrlKey: true });
  expect(await screen.findByText(/non c’è nessuna istruzione/)).toBeTruthy();
  expect(screen.queryByText(/Nessun output/)).toBeNull();
  expect(announced()).toContain('Nessuna istruzione da eseguire');
});

test('Ctrl+Invio mentre R sta correggendo non fa nulla', async () => {
  const ta = await openExercise();
  click('Correggi');
  fireEvent.keyDown(ta, { key: 'Enter', ctrlKey: true });
  await screen.findByText('valori diversi');
  expect(asked).toEqual(['ignorato']);
  expect(sent).toHaveLength(1);
});

/** Seleziona la quarta riga di uno script di quattro e la esegue. */
async function runFourthLine(answer: RRunView) {
  const ta = await openExercise();
  run = answer;
  fireEvent.input(ta, { target: { value: 'a\nb\nc\nd' } });
  ta.setSelectionRange(6, 7);
  fireEvent.select(ta);
  await waitFor(() => expect((screen.getByRole('button', { name: 'Esegui la selezione' }) as HTMLButtonElement).disabled).toBe(false));
  click('Esegui la selezione');
}

test('errori nelle righe prima della selezione: in un riquadro a parte', async () => {
  await runFourthLine({ stdout: '[1] 42\n', plots: [], durationMs: 3, beforeError: { message: 'primo guaio', line: 2, more: 2 } });
  const box = (await screen.findByText(/Nelle righe prima della selezione: riga 2/)).closest('div')!;
  expect(box.textContent).toContain('primo guaio');
  expect(box.textContent).toContain('altri 2 errori');
  expect(screen.getByText('[1] 42')).toBeTruthy();
  expect(screen.queryByText(/non è stata eseguita/)).toBeNull();
});

test('selezione non eseguita: si dice, senza un risultato vuoto', async () => {
  await runFourthLine({ stdout: '', plots: [], durationMs: 3, beforeError: { message: 'tempo scaduto', line: 1, stopped: true } });
  expect(await screen.findByText(/La selezione non è stata eseguita/)).toBeTruthy();
  expect(screen.getByText('tempo scaduto')).toBeTruthy();
  expect(screen.queryByText(/Nessun output/)).toBeNull();
  expect(announced()).toContain('Selezione non eseguita');
});

test('istruzione non chiusa più in alto della selezione: si dice da quale riga', async () => {
  await runFourthLine({ stdout: '', plots: [], durationMs: 3, skippedFrom: 2, unclosed: true });
  expect(await screen.findByText(/Da riga 2 c’è un’istruzione non chiusa: forse manca una parentesi, o la selezione comincia a metà di un’istruzione\./)).toBeTruthy();
  expect(screen.queryByText(/Nessun output/)).toBeNull();
});

test('selezione dentro un’istruzione che poi si chiude: nessun avviso e nessun «Nessun output»', async () => {
  await runFourthLine({ stdout: '', plots: [], durationMs: 3, skippedFrom: 2 });
  await screen.findByRole('heading', { name: 'Risultato della selezione' });
  expect(screen.queryByText(/istruzione non chiusa/)).toBeNull();
  expect(screen.queryByText(/Nessun output/)).toBeNull();
});

test('selezione a metà riga: la riga tagliata non è un avviso', async () => {
  await runFourthLine({ stdout: '[1] 1\n', plots: [], durationMs: 3, skippedFrom: 4 });
  await screen.findByText('[1] 1');
  expect(screen.queryByText(/istruzione non chiusa/)).toBeNull();
});

test('errore con la riga, guasto del computer, nessun output', async () => {
  await openExercise();
  // Il motore mette l'errore anche in coda all'uscita, come la console: si mostra una volta sola.
  run = { stdout: "[1] 7\noggetto 'x' non trovato\n", plots: [], durationMs: 5, error: { message: "oggetto 'x' non trovato", line: 3 } };
  click('Esegui');
  expect(await screen.findByText(/Errore alla riga 3/)).toBeTruthy();
  expect(screen.getByText('[1] 7')).toBeTruthy();
  expect(screen.getAllByText(/oggetto 'x' non trovato/)).toHaveLength(1);
  run = { stdout: '', plots: [], durationMs: 0, error: { message: 'Manca R' }, infrastructure: true };
  click('Esegui');
  expect(await screen.findByText(/non dipende dal tuo codice/)).toBeTruthy();
  expect(screen.queryByText(/Errore alla riga/)).toBeNull();
  run = { stdout: '', plots: [], durationMs: 5 };
  click('Esegui');
  expect(await screen.findByText(/Nessun output/)).toBeTruthy();
});

test('Correggi: controlli, grafici e domande di interpretazione; la nota svolta solo dopo', async () => {
  await openExercise();
  expect(screen.queryByRole('link', { name: /soluzione svolta/ })).toBeNull();
  expect(screen.queryByText(question.stem)).toBeNull();
  click('Correggi');
  expect(await screen.findByText('valori diversi')).toBeTruthy();
  expect(screen.getByRole('img', { name: 'Grafico 2 di 2' })).toBeTruthy();
  // Non superato: le domande stanno dietro un clic, perché svelano risultati.
  fireEvent.click(await screen.findByRole('button', { name: 'Mostra le domande di interpretazione' }));
  expect(screen.getByText(question.stem)).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Domande di interpretazione' })).toBeTruthy();
  expect(screen.getByRole('link', { name: /soluzione svolta/ }).getAttribute('href')).toBe('obsidian://x');
  expect(sent).toEqual([{ url: `/api/statistica/exercises/r/${ID}/grade`, source: view.starter }]);
  expect(outside()).toEqual([]);
});

test('Correggi con un guasto: si dice che non conta, senza invito a ripassare', async () => {
  grade = { ...graded, outcome: 'error', infrastructure: true, checks: [{ name: 'esecuzione', passed: false, severity: 'error', message: 'Manca R' }], plots: [] };
  await openExercise();
  click('Correggi');
  expect(await screen.findByText(/non è stato registrato/)).toBeTruthy();
  expect(screen.queryByText(/Prima di riprovare/)).toBeNull();
});

test('commento: salvato a parte; il modello si chiede solo quando lo studente vuole', async () => {
  await openExercise();
  const box = screen.getByRole('textbox', { name: 'Il tuo commento' });
  expect(screen.getByText(/non viene corretto/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Mostra il commento modello senza scrivere' })).toBeTruthy();
  fireEvent.input(box, { target: { value: 'Due gruppi di profondità.' } });
  expect(urls.filter((u) => u.endsWith('/solution'))).toEqual([]);
  expect(screen.queryByText('due gruppi')).toBeNull();
  click('Confronta con il commento modello');
  expect(await screen.findByText('due gruppi')).toBeTruthy();
  expect(screen.queryByRole('textbox', { name: 'Soluzione' })).toBeNull();
  expect(localStorage.getItem(`statistica:draft:r:${ID}:commento`)).toBe('Due gruppi di profondità.');
  await openExercise();
  expect((screen.getByRole('textbox', { name: 'Il tuo commento' }) as HTMLTextAreaElement).value).toBe('Due gruppi di profondità.');
  expect(screen.queryByText('due gruppi')).toBeNull();
});

test('dalla tappa: ritorno alla stessa tappa', async () => {
  await openExercise('?tappa=1%2F1.13');
  expect(screen.getByRole('link', { name: /Torna alla tappa/ }).getAttribute('href')).toBe('/statistica/studia/1/1.13?passo=pratica');
  await openExercise();
  expect(screen.queryByRole('link', { name: /Torna alla tappa/ })).toBeNull();
});

test('Correggi toglie il risultato di «Esegui», che parlava del codice di prima', async () => {
  await openExercise();
  run = { stdout: '', plots: [png], durationMs: 5, error: { message: 'guasto', line: 3 } };
  click('Esegui');
  await screen.findByText(/Errore alla riga 3/);
  click('Correggi');
  await screen.findByText('valori diversi');
  expect(screen.queryByText(/Errore alla riga/)).toBeNull();
  expect(screen.queryByRole('img', { name: 'Grafico 1 di 1' })).toBeNull();
});

test('gli oggetti non ancora creati stanno in un riquadro solo, fra gli errori veri e i controlli giusti', async () => {
  const miss = (name: string, object: string) => ({ name, passed: false, severity: 'error' as const, message: `manca l'oggetto \`${object}\` (il codice si è fermato prima, alla riga 3)`, missing: object });
  grade = { ...graded, plots: [], checks: [
    { name: 'esecuzione', passed: false, severity: 'error', message: 'Riga 3: boh' },
    { name: 'Medie', passed: true, severity: 'error', message: '`medie` è corretto' },
    miss('Variabilità', 'variabilita'), miss('Frequenze', 'freq_ass'),
    { name: 'Mediane', passed: false, severity: 'error', message: 'valori diversi' },
  ] };
  await openExercise();
  click('Correggi');
  const todo = await screen.findByText(/Ancora da fare/);
  expect(todo.closest('.todo')!.textContent).toContain('Ancora da fare: variabilita, freq_ass');
  expect(screen.getByText('Se li hai già calcolati, controlla che abbiano esattamente questi nomi e che non siano creati dentro una funzione.')).toBeTruthy();
  expect(screen.queryByText(/manca l’oggetto|manca l'oggetto/)).toBeNull();
  expect(screen.getByText('Non superato')).toBeTruthy();
  expect(screen.getByText('1 controllo giusto su 5')).toBeTruthy();
  const text = document.querySelector('.report')!.textContent!;
  const at = ['Riga 3: boh', 'valori diversi', 'Ancora da fare', 'è corretto'].map((s) => text.indexOf(s));
  expect(at).toEqual([...at].sort((a, b) => a - b));
  expect(at[0]).toBeGreaterThan(-1);
});

const announced = () => [...document.querySelectorAll('.sr-only[role="status"]')].map((e) => e.textContent).join();

test('i lettori di schermo sentono la fine dell’esecuzione e l’esito', async () => {
  await openExercise();
  click('Esegui');
  await waitFor(() => expect(announced()).toContain('Esecuzione finita'));
  run = { stdout: '', plots: [], durationMs: 1, error: { message: 'boh', line: 2 } };
  click('Esegui');
  await waitFor(() => expect(announced()).toContain('Esecuzione finita con un errore alla riga 2'));
  click('Correggi');
  await waitFor(() => expect(announced()).toContain('Non superato: 0 controlli giusti su 1'));
});

test('il commento modello avverte: contiene i risultati, e che cosa si registra', async () => {
  await openExercise();
  expect(screen.getByText(/contiene i risultati.*registra «soluzione vista»/)).toBeTruthy();
  passed = true;
  await openExercise();
  expect(screen.getByText(/contiene i risultati.*non registra nulla/)).toBeTruthy();
  click('Correggi');
  // Superato: le domande si vedono subito.
  expect(await screen.findByText(question.stem)).toBeTruthy();
});

test('«Esegui» segna la correzione di prima come vecchia', async () => {
  await openExercise();
  click('Correggi');
  await screen.findByText('valori diversi');
  expect(screen.queryByText(/correzione di prima/i)).toBeNull();
  click('Esegui');
  expect(await screen.findByText(/correzione di prima/i)).toBeTruthy();
  click('Correggi');
  await waitFor(() => expect(screen.queryByText(/correzione di prima/i)).toBeNull());
});

test('l’errore si legge una volta anche se in coda c’è altro', async () => {
  await openExercise();
  run = { stdout: "[1] 7\nguasto grave\n[Uscita troncata a 64 KB]\n", plots: [], durationMs: 5, error: { message: 'guasto grave', line: 3 } };
  click('Esegui');
  await screen.findByText(/Errore alla riga 3/);
  expect(screen.getAllByText(/guasto grave/)).toHaveLength(1);
  expect(screen.getByText(/Uscita troncata/)).toBeTruthy();
});

test('da un esercizio a un altro e ritorno: la risposta vecchia di «Esegui» si scarta', async () => {
  const page = (id: string) => <CodeExercisePage kind="r" id={id} />;
  const inSubject = (id: string) => <SubjectProvider value={SUBJECTS.statistica}>{page(id)}</SubjectProvider>;
  const { rerender } = render(inSubject(ID));
  await screen.findByRole('textbox', { name: 'Codice R' });
  hold = 'wait';
  click('Esegui');
  await waitFor(() => expect(typeof hold).toBe('function'));
  rerender(inSubject('altro'));
  await screen.findByRole('heading', { name: 'Altro esercizio' });
  rerender(inSubject(ID));
  await screen.findByRole('heading', { name: 'Terremoti' });
  await act(async () => { (hold as () => void)(); await new Promise((r) => setTimeout(r, 20)); });
  expect(screen.queryByText(/311\.4/)).toBeNull();
});

test('il commento segue le modifiche di un’altra scheda', async () => {
  await openExercise();
  const key = `statistica:draft:r:${ID}:commento`;
  localStorage.setItem(key, 'dall’altra scheda');
  await act(async () => { window.dispatchEvent(new StorageEvent('storage', { key })); });
  expect((screen.getByRole('textbox', { name: 'Il tuo commento' }) as HTMLTextAreaElement).value).toBe('dall’altra scheda');
});

test('contenuto guasto: l’elenco dice solo il motivo vero', async () => {
  broken = 'Esercizi in R non caricati: exercise.json illeggibile';
  open('/statistica/r');
  expect(await screen.findByText(broken)).toBeTruthy();
  expect(screen.queryByText(/Non ci sono ancora/)).toBeNull();
});

test('superato in questa visita: resta superato anche se la correzione dopo va male, fino al cambio di esercizio', async () => {
  const page = (id: string) => <SubjectProvider value={SUBJECTS.statistica}><CodeExercisePage kind="r" id={id} /></SubjectProvider>;
  const { rerender } = render(page(ID));
  await screen.findByRole('textbox', { name: 'Codice R' });
  grade = { ...graded, outcome: 'pass', checks: [] };
  click('Correggi');
  await screen.findByText(question.stem);
  grade = graded;
  click('Correggi');
  await screen.findByText('valori diversi');
  expect(screen.getByText(/contiene i risultati.*non registra nulla/)).toBeTruthy();
  expect(await screen.findByText(question.stem)).toBeTruthy();
  expect(screen.queryByText(/leggerla registra/)).toBeNull();
  rerender(page('altro'));
  await screen.findByRole('heading', { name: 'Altro esercizio' });
  expect(screen.getByText(/contiene i risultati.*registra «soluzione vista»/)).toBeTruthy();
});

test('soluzione modello: chi non ha superato sa che leggerla si registra', async () => {
  const note = 'La soluzione modello contiene i risultati: leggerla registra «soluzione vista».';
  await openExercise();
  click('Correggi');
  await screen.findByText('valori diversi');
  expect(screen.getByText(note)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Mostra soluzione modello' }).getAttribute('aria-describedby')).toBe('r-soluzione-nota');
  passed = true;
  await openExercise();
  click('Correggi');
  await screen.findByText('valori diversi');
  expect(screen.queryByText(note)).toBeNull();
});

test('Ctrl+Invio con R fermato prima di sapere quale istruzione: non si dice che non ce ne sono', async () => {
  const ta = await openExercise();
  run = { stdout: '', plots: [], durationMs: 3, beforeError: { message: 'R si è interrotto', stopped: true } };
  fireEvent.keyDown(ta, { key: 'Enter', ctrlKey: true });
  expect(await screen.findByRole('heading', { name: 'Istruzione non eseguita' })).toBeTruthy();
  expect(screen.queryByText(/nessuna istruzione/)).toBeNull();
});

test('pacchetti di R che mancano: la pagina dice quali e come installarli', async () => {
  await openExercise();
  expect(screen.queryByText(/install\.packages/)).toBeNull();
  Object.assign(view, { missingPackages: ['dplyr', 'moments'] });
  try {
    await openExercise();
    expect(screen.getByText(/Mancano i pacchetti R dplyr e moments.*install\.packages\(c\("dplyr", "moments"\)\)/)).toBeTruthy();
  } finally { delete view.missingPackages; }
});

test('l’esercizio della prova in corso lo dice, senza bloccare; gli altri no', async () => {
  await openExercise();
  expect(screen.queryByText(/nella prova in corso/)).toBeNull();
  cleanup();
  Object.assign(view, { inOpenExam: true });
  try {
    // Il server registra gli aiuti anche a chi l'ha già superato: le due frasi non si devono contraddire.
    for (passed of [false, true]) {
      await openExercise();
      const top = screen.getByText(/Questo esercizio è nella prova in corso/).textContent!;
      expect(top).toMatch(/suggerimento, la soluzione o il commento modello, il resoconto lo dirà.*«Correggi».*valori attesi/);
      expect(screen.getByText(/Il commento modello contiene i risultati.*È nella prova in corso: leggerlo lo segna nel resoconto/)).toBeTruthy();
      expect(screen.queryByText(/non registra nulla|registra «soluzione vista»/)).toBeNull();
      expect((screen.getByRole('button', { name: 'Correggi' }) as HTMLButtonElement).disabled).toBe(false);
      click('Correggi');
      await screen.findByText('valori diversi');
      expect(screen.getByText(/La soluzione modello contiene i risultati.*leggerla lo segna nel resoconto/)).toBeTruthy();
    }
  } finally { delete view.inOpenExam; }
});

test('tornando sulla pagina durante una correzione, l’avviso sul commento segue l’esito appena arriva', async () => {
  let finish = () => {};
  const normal = fetch;
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith('/grade')) await new Promise<void>((done) => { finish = done; });
    return normal(url, init);
  }));
  await openExercise();
  click('Correggi');
  const ta = await openExercise();
  expect(screen.getByText(/leggerlo registra «soluzione vista»/)).toBeTruthy();
  fireEvent.input(ta, { target: { value: 'scritto intanto' } });
  grade = { ...graded, outcome: 'pass' };
  passed = true;
  finish();
  expect(await screen.findByText(/leggerlo non registra nulla/)).toBeTruthy();
  expect(ta.value).toBe('scritto intanto');
});
