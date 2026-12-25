/** Le prove di Statistica: avvio, prova senza aiuti, tempo che non interrompe, due schede, consegna, correzione, resoconto. */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import {
  R_SLOTS, type GradeReport, type RExamOverview, type RExamReport, type RExamSpec, type RExamView, type RExamWork, type RGradedExercise, type RRunView, type RSlot, type SubjectOverview,
} from '@so/shared';

type Sel = { text: string; before: string; after: string; linesAbove: number };
/** Dove l'editor porterebbe il cursore dopo ogni Ctrl+Invio; niente se non ha eseguito. */
let cursorTo: (number | undefined)[] = [];
let ignored = 0;
vi.mock('../src/components/CodeEditor', () => ({
  CodeEditor: (p: {
    value: string; label?: string; onChange(v: string): void; onSelection?(s: Sel | null): void;
    onRun?(s: Sel | { source: string; line: number }): Promise<number | undefined> | undefined;
  }) => (
    <textarea
      aria-label={p.label} value={p.value} onInput={(e) => p.onChange((e.target as HTMLTextAreaElement).value)}
      onKeyDown={(e) => {
        if (!e.ctrlKey || e.key !== 'Enter') return;
        const answer = p.onRun?.({ source: p.value, line: 2 });
        if (answer) void answer.then((next) => cursorTo.push(next)); else ignored++;
      }}
      onSelect={() => p.onSelection?.({ text: 'b', before: 'a\n', after: '\nc', linesAbove: 1 })}
    />
  ),
}));

import { App } from '../src/App.tsx';
import { memoryStorage } from './storage.ts';

const NOW = Date.parse('2026-12-27T09:00:00.000Z');
const MIN = 60_000;
const API = '/api/statistica/exams';
const ID = 'prova-1';
const exId = (slot: RSlot) => `2026-07-06-${slot.toLowerCase()}`;
const starter = (slot: RSlot) => `# scheletro ${slot}\n`;
const key = (slot: RSlot, field: 'codice' | 'commento') => `statistica:prova:${ID}:${slot}:${field}`;

let server: {
  overview: RExamOverview;
  spec: RExamSpec | null;
  work: RExamWork | null;
  results: Partial<Record<RSlot, GradeReport>>;
  submittedAt: string;
  /** Esito della prossima correzione per posto; senza, non superato. */
  outcome: (slot: RSlot) => Partial<GradeReport>;
  help: Partial<Record<RSlot, ('hint' | 'solution')[]>>;
  grades: unknown[];
  noStart: boolean;
  calls: string[];
  down: boolean;
  loseSubmit: boolean;
  /** Se c'è, le correzioni aspettano. */
  gate: Promise<void> | null;
  run: RRunView;
  runs: unknown[];
  runGate: Promise<void> | null;
};
const json = (b: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });
const overviewOf = (): SubjectOverview => ({ id: 'statistica', r: true, examDate: null, steps: { done: 0, total: 0 }, resume: null, started: false, questions: true, exercises: true, missing: [] });

function graded(slot: RSlot): RGradedExercise {
  const code = server.work?.[slot]?.code ?? starter(slot);
  return {
    slot, id: exId(slot), title: `Titolo ${slot}`, exam: 'Appello del 6 luglio 2026', trace: `Traccia ${slot}`, code, comment: server.work?.[slot]?.comment ?? '',
    blank: code === starter(slot), report: server.results[slot]!, ...(server.help[slot] && { help: server.help[slot] }), source: { note: 'Esame', section: 'Esercizio', link: 'obsidian://svolto' },
  };
}
function view(): RExamView {
  const spec = server.spec!;
  if (!server.work) return { state: 'aperta', spec, exercises: R_SLOTS.map((slot) => ({ slot, id: exId(slot), trace: `Traccia ${slot} con $\\alpha$`, starter: starter(slot) })) };
  const left = R_SLOTS.filter((s) => !server.results[s]);
  if (left.length > 0) return { state: 'in-correzione', spec, submittedAt: server.submittedAt, total: 4, left, work: server.work };
  const exercises = R_SLOTS.map(graded);
  return {
    state: 'consegnata', spec, submittedAt: server.submittedAt, exercises,
    review: [{ chapter: 4, title: 'Regressione Lineare con R', sections: [{ chapter: 4, sezione: '4.2', title: 'La retta' }] }],
    redo: exercises.filter((e) => e.report.outcome === 'fail').map(({ id, slot, title, exam }) => ({ id, slot, title, exam })),
  } satisfies RExamReport;
}
async function fakeFetch(url: string, init?: RequestInit): Promise<Response> {
  const method = init?.method ?? 'GET';
  server.calls.push(`${method} ${url}`);
  if (server.down) throw new TypeError('Failed to fetch');
  const body = init?.body ? JSON.parse(init.body as string) : null;
  if (url === '/api/subjects') return json([overviewOf()]);
  if (url === '/api/statistica/exercises?kind=r') {
    const item = (slot: RSlot, extra: object) => ({ id: exId(slot), kind: 'r', title: `Titolo ${slot}`, chapter: 1, family: 'x', exam: 'Appello', passed: false, ...extra });
    return json([item('E1', { passed: true, inExam: { id: ID, passed: false } }), item('E2', {})]);
  }
  if (url === '/api/statistica/progress/summary') {
    const failed = (slot: RSlot, extra: object) => ({ kind: 'r', exerciseId: exId(slot), title: `Titolo ${slot}`, fails: 2, attempts: 3, recovered: false, ...extra });
    return json({ byChapter: [], byKind: [{ kind: 'r', attempts: 6, passed: 2 }], mostFailed: [failed('E1', { inExam: 1 }), failed('E2', {})], today: [], extraDue: [] });
  }
  if (url === API && method === 'GET') return json(server.overview);
  if (url === API) {
    if (server.spec) return json({ error: 'c’è già una prova in corso: riprendila, consegnala o abbandonala' }, 409);
    server.spec = { id: ID, kind: body.kind, label: body.kind === 'mista' ? 'Prova mista' : 'Appello del 6 luglio 2026', startedAt: new Date(Date.now()).toISOString(), durationMin: body.durationMin, exercises: R_SLOTS.map((slot) => ({ slot, id: exId(slot) })) };
    return json(view());
  }
  if (url.startsWith(`${API}/`)) {
    if (!server.spec) return json({ error: 'prova non trovata' }, 404);
    if (method === 'DELETE') { server.spec = null; server.overview = { ...server.overview, open: null }; return json(null, 204); }
    if (url.endsWith('/submit')) {
      if (server.work) return json({ error: 'prova già consegnata' }, 409);
      server.work = body.work; server.submittedAt = new Date(Date.now()).toISOString();
      if (server.loseSubmit) throw new TypeError('Failed to fetch');
    }
    if (url.endsWith('/grade')) {
      server.grades.push(body);
      await server.gate;
      const slot = body.slot as RSlot;
      if (body.again && server.noStart) return json({ error: 'R non è partito per un problema del computer, l’esito resta quello di prima' }, 503);
      server.results[slot] = {
        exerciseId: exId(slot), kind: 'r', outcome: 'fail', warnings: [], notices: [], durationMs: 5,
        checks: [{ name: 'esecuzione', passed: true, severity: 'error', message: 'ok' }, { name: `Medie ${slot}`, passed: false, severity: 'error', message: 'manca', missing: 'medie' }],
        ...server.outcome(slot),
      };
    }
    return json(view());
  }
  if (url.endsWith('/run')) { server.runs.push(body); await server.runGate; return json(server.run); }
  if (url.endsWith('/solution')) return json({ code: 'SOLUZIONE', notes: [], errata: [], commento: 'La media è **alta**.' });
  if (url.startsWith('/api/statistica/theory/quiz?exercise=')) {
    const id = url.split('=')[1]!;
    return json(id === exId('E1') ? [{ id: 'c01-q900', chapter: 1, type: 'tf', sezione: '1.1', stem: 'Pendenza positiva?', options: ['Vero', 'Falso'], multiple: false, extra: false, exercise: id }] : []);
  }
  throw new Error(`indirizzo inatteso: ${method} ${url}`);
}

beforeEach(() => {
  cursorTo = []; ignored = 0;
  vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('sessionStorage', memoryStorage());
  vi.stubGlobal('fetch', vi.fn(fakeFetch));
  window.scrollTo = () => {};
  Element.prototype.scrollIntoView = vi.fn();
  server = {
    overview: {
      appelli: [
        { key: '2026-01-22', label: 'Appello del 22 gennaio 2026', exercises: R_SLOTS.map((slot) => ({ slot, history: 'nuovo' as const })) },
        { key: '2026-07-06', label: 'Appello del 6 luglio 2026', exercises: [{ slot: 'E1', history: 'superato' }, { slot: 'E2', history: 'non-superato' }, { slot: 'E3', history: 'soluzione-vista' }, { slot: 'E4', history: 'nuovo' }] },
      ],
      mixed: { history: ['nuovo', 'nuovo', 'nuovo', 'nuovo'] }, held: ['2026-06-25', '2026-07-06'], open: null, history: [], redo: [],
    },
    spec: null, work: null, results: {}, submittedAt: '', outcome: () => ({}), help: {}, grades: [], noStart: false, calls: [], down: false, loseSubmit: false, gate: null, run: { stdout: '[1] 42\n', plots: [], durationMs: 3 }, runs: [], runGate: null,
  };
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); window.history.pushState(null, '', '/'); });

const open = (url: string) => { cleanup(); window.history.pushState(null, '', url); render(<App />); };
const button = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement;
const begin = async (name = 'Inizia: Prova mista') => { open('/statistica/prove'); fireEvent.click(await screen.findByRole('button', { name })); await screen.findByRole('timer'); };
const code = (slot: RSlot) => screen.getByRole('textbox', { name: `Codice R, ${slot}`, hidden: true }) as HTMLTextAreaElement;
const comment = (slot: RSlot) => screen.getByRole('textbox', { name: `Commento, ${slot}`, hidden: true }) as HTMLTextAreaElement;
const write = (el: HTMLElement, value: string) => fireEvent.input(el, { target: { value } });
const tab = (slot: RSlot) => screen.getByRole('tab', { name: new RegExp(`^${slot}`) });
const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const handIn = async () => { fireEvent.click(button('Consegna')); fireEvent.click(await screen.findByRole('button', { name: 'Consegna definitivamente' })); };
const otherTab = async (k: string, value: string | null) => {
  const oldValue = localStorage.getItem(k);
  if (value === null) localStorage.removeItem(k); else localStorage.setItem(k, value);
  await act(async () => { window.dispatchEvent(new StorageEvent('storage', { key: k, oldValue, newValue: value })); });
};

test('avvio: menu, durata con la sua provenienza, che cosa si è già fatto, un avvio con la durata scelta', async () => {
  open('/statistica/prove');
  expect(await screen.findByRole('heading', { level: 1, name: 'Prove' })).toBeTruthy();
  expect(within(screen.getByRole('navigation')).getByRole('link', { name: 'Prove' }).getAttribute('href')).toBe('/statistica/prove');
  const duration = (await screen.findByRole('spinbutton', { name: /Durata/ })) as HTMLInputElement;
  expect(duration.value).toBe('180');
  expect(screen.getByText(/testi dei 7 appelli nelle note non indicano la durata.*«Simulazione piena: 3 ore».*90 minuti/)).toBeTruthy();
  const card = (name: string) => screen.getByRole('heading', { name }).closest('section')!.textContent!;
  expect(card('Appello del 6 luglio 2026')).toMatch(/Hai già visto 3 esercizi su 4 \(E1 superato, E2 non superato, E3 soluzione letta\): la prova misura meno/);
  expect(card('Appello del 22 gennaio 2026')).toMatch(/tutti nuovi/);
  write(duration, '5');
  expect(screen.getByText(/durata va da 10 a 240/)).toBeTruthy();
  expect(button('Inizia: Appello del 6 luglio 2026').disabled).toBe(true);
  write(duration, '120');
  fireEvent.click(button('Inizia: Appello del 6 luglio 2026'));
  await screen.findByRole('timer');
  expect(server.spec).toMatchObject({ kind: 'appello', durationMin: 120 });
  expect(window.location.pathname).toBe(`/statistica/prove/${ID}`);
});

test('durante la prova: testo, editor, esecuzione e commento; nessun aiuto né esito', async () => {
  localStorage.setItem(`statistica:draft:r:${exId('E1')}`, 'bozza dell’esercizio singolo');
  await begin();
  expect(screen.getAllByRole('tab').map((t) => t.getAttribute('aria-label'))).toEqual(R_SLOTS.map((s) => `${s}, senza codice`));
  expect(code('E1').value).toBe(starter('E1'));
  expect(screen.getByText(/Traccia E1/)).toBeTruthy();
  write(code('E1'), 'a\nb');
  expect(tab('E1').getAttribute('aria-label')).toBe('E1, codice scritto');
  fireEvent.click(button('Esegui'));
  expect(await screen.findByText('[1] 42')).toBeTruthy();
  fireEvent.select(code('E1'));
  fireEvent.click(button('Esegui la selezione'));
  await waitFor(() => expect(server.runs).toEqual([{ source: 'a\nb' }, { before: 'a\n', code: 'b', after: '\nc' }]));
  await waitFor(() => expect(button('Esegui').disabled).toBe(false));
  for (const no of [/Correggi/, /uggeriment/, /soluzione/i, /modello/i]) expect(screen.queryByRole('button', { name: no })).toBeNull();
  const links = [...document.querySelectorAll('.simulation a')];
  expect(links).toEqual([]);
  expect(server.calls.filter((c) => /solution|hints|grade|quiz/.test(c))).toEqual([]);
  expect(screen.queryByText(/Titolo E1|superato/i)).toBeNull();
});

test('Ctrl+Invio come nella pagina degli esercizi: istruzione del cursore, poi la successiva; niente mentre R lavora', async () => {
  await begin();
  write(code('E1'), 'x <- c(1,\n2)\ny');
  server.run = { stdout: '[1] 2\n', plots: [], durationMs: 3, ran: { from: 1, to: 2 }, next: 3 };
  let release!: () => void;
  server.runGate = new Promise((r) => { release = r; });
  const press = () => fireEvent.keyDown(code('E1'), { key: 'Enter', ctrlKey: true });
  press(); press();
  expect(ignored).toBe(1);
  await waitFor(() => expect(button('Esecuzione in corso…').disabled).toBe(true));
  fireEvent.click(tab('E2'));
  fireEvent.keyDown(code('E2'), { key: 'Enter', ctrlKey: true });
  expect(ignored).toBe(2);
  fireEvent.click(tab('E1'));
  release();
  expect(await screen.findByRole('heading', { name: 'Risultato delle righe 1-2' })).toBeTruthy();
  expect(cursorTo).toEqual([3]);
  expect(server.runs).toEqual([{ source: 'x <- c(1,\n2)\ny', line: 2 }]);
  server.run = { stdout: '', plots: [], durationMs: 3 };
  press();
  expect(await screen.findByRole('heading', { name: 'Niente da eseguire' })).toBeTruthy();
  expect(screen.getByText('Nessuna istruzione da eseguire')).toBeTruthy();
  server.run = { stdout: '', plots: [], durationMs: 3, ran: { from: 2, to: 2 }, beforeError: { message: 'guaio', line: 1, stopped: true } };
  press();
  expect(await screen.findByText('Istruzione non eseguita: errore nelle righe precedenti')).toBeTruthy();
  for (const no of [/Ancora da fare/, /Correggi/, /uggeriment/, /commento modello/i, /soluzione/i]) expect(screen.queryByText(no)).toBeNull();
});

test('schede da tastiera: frecce, Home e Fine', async () => {
  await begin();
  tab('E1').focus();
  fireEvent.keyDown(tab('E1'), { key: 'ArrowRight' });
  expect(tab('E2').getAttribute('aria-selected')).toBe('true');
  expect(document.activeElement).toBe(tab('E2'));
  fireEvent.keyDown(tab('E2'), { key: 'End' });
  expect(document.activeElement).toBe(tab('E4'));
  fireEvent.keyDown(tab('E4'), { key: 'ArrowRight' });
  expect(document.activeElement).toBe(tab('E1'));
  expect(R_SLOTS.map((s) => (tab(s) as HTMLElement).tabIndex)).toEqual([0, -1, -1, -1]);
});

test('ricarica e ritorno: bozze e tempo restano; la pagina iniziale propone di riprendere', async () => {
  await begin();
  write(code('E2'), 'due <- 2');
  write(comment('E2'), 'Il commento');
  await advance(30 * MIN);
  open(`/statistica/prove/${ID}`);
  expect((await screen.findByRole('timer')).textContent).toMatch(/^2:(30:00|29:5\d)$/);
  expect(code('E2').value).toBe('due <- 2');
  expect(comment('E2').value).toBe('Il commento');
  server.overview = { ...server.overview, open: { id: ID, label: 'Prova mista', startedAt: server.spec!.startedAt, durationMin: 180 } };
  open('/statistica/prove');
  expect((await screen.findByRole('link', { name: 'Riprendi la prova' })).getAttribute('href')).toBe(`/statistica/prove/${ID}`);
  expect(screen.queryByRole('button', { name: /^Inizia/ })).toBeNull();
  fireEvent.click(button('Abbandona'));
  fireEvent.click(button('Sì, abbandona'));
  await screen.findByRole('button', { name: 'Inizia: Prova mista' });
  expect(localStorage.getItem(key('E2', 'codice'))).toBeNull();
});

test('il tempo informa e non interrompe; il resoconto dice quanto si è andati oltre', async () => {
  await begin();
  write(code('E1'), 'x <- 1');
  await advance(166 * MIN);
  expect(screen.getByText(/meno di 15 minuti/)).toBeTruthy();
  await advance(26 * MIN);
  expect(screen.getByRole('timer').textContent).toMatch(/^\+0:12:0\d$/);
  expect(screen.getByText(/tempo è finito.*puoi continuare/i)).toBeTruthy();
  expect(server.work).toBeNull();
  write(code('E1'), 'x <- 2');
  expect(localStorage.getItem(key('E1', 'codice'))).toBe('x <- 2');
  await handIn();
  await screen.findByRole('heading', { level: 1, name: /resoconto/ });
  expect(screen.getByText(/3 h 12 min.*12 min oltre/)).toBeTruthy();
});

test('consegna: dice che cosa manca, corregge un esercizio alla volta con l’avanzamento, poi il resoconto', async () => {
  await begin();
  write(code('E1'), 'x <- 1'); write(comment('E1'), 'Media alta');
  write(code('E2'), 'y <- 1');
  fireEvent.click(button('Consegna'));
  const dialog = await screen.findByRole('alertdialog');
  expect(dialog.textContent).toMatch(/Senza codice: E3, E4/);
  expect(dialog.textContent).toMatch(/Senza commento: E2, E3, E4/);
  fireEvent.click(button('Continua la prova'));
  expect(server.work).toBeNull();
  let release!: () => void;
  server.gate = new Promise((r) => { release = r; });
  server.outcome = (slot) => (slot === 'E1' ? { outcome: 'pass', checks: [{ name: 'Medie', passed: true, severity: 'error', message: 'ok' }] } : {});
  await handIn();
  expect(await screen.findByText(/Correzione dell’esercizio 1 di 4/)).toBeTruthy();
  expect(localStorage.getItem(key('E1', 'codice'))).toBeNull();
  release();
  await screen.findByRole('heading', { level: 1, name: 'Prova mista: resoconto' });
  expect(server.calls.filter((c) => c.endsWith('/grade'))).toHaveLength(4);
  expect(server.work).toEqual({ E1: { code: 'x <- 1', comment: 'Media alta' }, E2: { code: 'y <- 1', comment: '' }, E3: { code: starter('E3'), comment: '' }, E4: { code: starter('E4'), comment: '' } });

  const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1).map((r) => r.textContent);
  expect(rows[0]).toMatch(/E1.*Superato.*1 su 1/);
  expect(rows[1]).toMatch(/E2.*Non superato.*1 su 2/);
  expect(rows[2]).toMatch(/E3.*Non svolto.*0 su 2/);
  expect(screen.getByText('Esercizi superati: 1 su 4')).toBeTruthy();
  expect(screen.getByText(/voto in trentesimi/)).toBeTruthy();
  const redo = screen.getByRole('heading', { name: 'Da rifare' }).closest('section')!;
  expect(within(redo).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['E2', 'E3', 'E4'].map((s) => `/statistica/r/${exId(s as RSlot)}`));
  const review = screen.getByRole('heading', { name: 'Capitoli da ripassare' }).closest('section')!;
  expect(within(review).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/statistica/studia/4', '/statistica/studia/4/4.2?passo=leggi']);
  const outside = [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href')!).filter((h) => h !== '/' && !h.startsWith('/statistica'));
  expect(outside).toEqual([]);
});

test('resoconto: il proprio commento accanto al modello, che si chiede; domande di interpretazione', async () => {
  await begin();
  write(code('E1'), 'x <- 1'); write(comment('E1'), 'Secondo me è alta');
  server.outcome = (slot) => (slot === 'E1' ? { outcome: 'pass' } : {});
  await handIn();
  await screen.findByRole('heading', { level: 1, name: /resoconto/ });
  expect(await screen.findByText('Pendenza positiva?')).toBeTruthy();
  const first = screen.getByRole('heading', { level: 2, name: /^E1/ }).closest('section')!;
  expect(within(first).getByText('Secondo me è alta')).toBeTruthy();
  expect(server.calls.filter((c) => c.endsWith('/solution'))).toEqual([]);
  fireEvent.click(within(first).getByRole('button', { name: 'Confronta con il commento modello' }));
  expect(await within(first).findByText('alta')).toBeTruthy();
  expect(within(first).getByText('Secondo me è alta')).toBeTruthy();
});

test('guasto di R: non è un errore dello studente e si riprova senza rifare la prova', async () => {
  await begin();
  write(code('E2'), 'y <- 1');
  server.outcome = (slot) => (slot === 'E2' ? { outcome: 'error', infrastructure: true, checks: [] } : {});
  await handIn();
  await screen.findByRole('heading', { level: 1, name: /resoconto/ });
  expect(screen.getByText('Esercizi superati: 0 su 3')).toBeTruthy();
  expect(screen.getAllByText(/problema del computer/).length).toBeGreaterThan(0);
  expect(within(screen.getByRole('table')).getAllByRole('row')[2]!.textContent).toMatch(/Non corretto/);
  server.outcome = () => ({ outcome: 'pass' });
  fireEvent.click(button('Riprova la correzione di E2'));
  expect(await screen.findByText('Esercizi superati: 1 su 4')).toBeTruthy();
  expect(server.work!.E2!.code).toBe('y <- 1');
});

test('correzione interrotta: riaprendo riprende da dov’era; se il server non risponde si riprova', async () => {
  await begin();
  await handIn();
  await screen.findByRole('heading', { level: 1, name: /resoconto/ });
  delete server.results.E4;
  open(`/statistica/prove/${ID}`);
  await screen.findByRole('heading', { level: 1, name: /resoconto/ });
  expect(server.calls.filter((c) => c.endsWith('/grade'))).toHaveLength(5);
  delete server.results.E4;
  server.calls = [];
  open(`/statistica/prove/${ID}`);
  await waitFor(() => expect(server.calls).toContain(`GET ${API}/${ID}`));
  server.down = true;
  expect(await screen.findByText(/Correzione interrotta/)).toBeTruthy();
  server.down = false;
  fireEvent.click(button('Riprendi la correzione'));
  await screen.findByRole('heading', { level: 1, name: /resoconto/ });
});

test('consegna fallita: il lavoro resta; se era arrivata si va al resoconto', async () => {
  await begin();
  write(code('E1'), 'x <- 1');
  server.down = true;
  await handIn();
  expect(await screen.findByText(/server non risponde.*lavoro è conservato/i)).toBeTruthy();
  expect(code('E1').value).toBe('x <- 1');
  expect(localStorage.getItem(key('E1', 'codice'))).toBe('x <- 1');
  server.down = false;
  server.loseSubmit = true;
  await handIn();
  await screen.findByRole('heading', { level: 1, name: /resoconto/ });
  expect(server.work!.E1!.code).toBe('x <- 1');
  expect(localStorage.getItem(key('E1', 'codice'))).toBeNull();
});

test('due schede: si segue l’altra; se il testo salvato è cambiato senza saperlo, si sceglie', async () => {
  await begin();
  await otherTab(key('E1', 'codice'), 'dall’altra');
  expect(code('E1').value).toBe('dall’altra');
  // L'altra scheda scrive, ma qui l'avviso non è arrivato (pagina sospesa).
  localStorage.setItem(key('E1', 'codice'), 'scritto di là');
  write(code('E1'), 'scritto di qua');
  expect(localStorage.getItem(key('E1', 'codice'))).toBe('scritto di là');
  expect(code('E1').value).toBe('scritto di qua');
  expect(await screen.findByText(/cambiato in un’altra scheda/)).toBeTruthy();
  fireEvent.click(button('Consegna'));
  fireEvent.click(await screen.findByRole('button', { name: 'Consegna definitivamente' }));
  expect(await screen.findByText(/Prima di consegnare scegli/)).toBeTruthy();
  expect(server.work).toBeNull();
  // Anche ricaricando, il testo di qui non si perde.
  open(`/statistica/prove/${ID}`);
  expect(((await screen.findByRole('textbox', { name: 'Codice R, E1' })) as HTMLTextAreaElement).value).toBe('scritto di qua');
  fireEvent.click(button('Usa l’altra versione'));
  expect(code('E1').value).toBe('scritto di là');
  localStorage.setItem(key('E1', 'codice'), 'ancora di là');
  write(code('E1'), 'ancora di qua');
  fireEvent.click(await screen.findByRole('button', { name: 'Tieni questa versione' }));
  expect(localStorage.getItem(key('E1', 'codice'))).toBe('ancora di qua');
  expect(screen.queryByText(/cambiato in un’altra scheda/)).toBeNull();
});

test('un testo in sospeso in un’altra scheda blocca la consegna e si sceglie qui', async () => {
  await begin();
  write(code('E3'), 'di qua');
  localStorage.setItem(`${key('E3', 'codice')}:conflitto`, 'in sospeso di là');
  await handIn();
  expect(await screen.findByText(/Prima di consegnare scegli/)).toBeTruthy();
  expect(server.work).toBeNull();
  expect(tab('E3').getAttribute('aria-selected')).toBe('true');
  expect(code('E3').value).toBe('in sospeso di là');
  fireEvent.click(button('Usa l’altra versione'));
  expect(code('E3').value).toBe('di qua');
  await handIn();
  await screen.findByRole('heading', { level: 1, name: /resoconto/ });
  expect(server.work!.E3!.code).toBe('di qua');
});

test('se la scelta fra due versioni si apre mentre R lavora, poi si può di nuovo eseguire', async () => {
  await begin();
  write(code('E1'), 'di qua');
  let release!: () => void;
  server.runGate = new Promise((r) => { release = r; });
  fireEvent.click(button('Esegui'));
  await waitFor(() => expect(server.runs).toHaveLength(1));
  localStorage.setItem(`${key('E1', 'codice')}:conflitto`, 'di là');
  await handIn();
  await screen.findByText(/Prima di consegnare scegli/);
  release();
  await waitFor(() => expect(button('Esegui').disabled).toBe(false));
});

test('consegnata o abbandonata dall’altra scheda: questa lo scopre', async () => {
  await begin();
  server.work = {}; server.submittedAt = new Date(Date.now()).toISOString();
  await otherTab(`statistica:prova:${ID}`, null);
  expect(await screen.findByRole('heading', { level: 1, name: /resoconto/ })).toBeTruthy();
});

test('il browser che non salva si dice subito', async () => {
  await begin();
  localStorage.setItem = () => { throw new Error('pieno'); };
  write(code('E1'), 'x <- 1');
  expect(await screen.findByText(/browser non riesce a salvare/)).toBeTruthy();
  await handIn();
  await screen.findByRole('heading', { level: 1, name: /resoconto/ });
  expect(server.work!.E1!.code).toBe('x <- 1');
});

test('avvio rifiutato perché ce n’è già una: si mostra quella', async () => {
  open('/statistica/prove');
  await screen.findByRole('button', { name: 'Inizia: Prova mista' });
  server.spec = { id: ID, kind: 'mista', label: 'Prova mista', startedAt: new Date(NOW).toISOString(), durationMin: 180, exercises: [] };
  server.overview = { ...server.overview, open: { id: ID, label: 'Prova mista', startedAt: server.spec.startedAt, durationMin: 180 } };
  fireEvent.click(button('Inizia: Prova mista'));
  expect(await screen.findByRole('link', { name: 'Riprendi la prova' })).toBeTruthy();
  expect(screen.getByText(/già una prova in corso/)).toBeTruthy();
});

test('prove consegnate e «Da rifare» nella pagina iniziale', async () => {
  server.overview = {
    ...server.overview, noR: true,
    history: [{ id: 'p9', label: 'Prova mista', submittedAt: '2026-12-26T10:00:00.000Z', passed: 2, total: 4, pending: 1 }],
    redo: [{ id: exId('E3'), slot: 'E3', title: 'Titolo E3', exam: 'Appello del 6 luglio 2026' }],
  };
  open('/statistica/prove');
  expect((await screen.findByRole('link', { name: /Prova mista, 26/ })).getAttribute('href')).toBe('/statistica/prove/p9');
  expect(screen.getByText(/2 su 4 superati, 1 da correggere/)).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Titolo E3' }).getAttribute('href')).toBe(`/statistica/r/${exId('E3')}`);
  expect(screen.getByText(/R non risponde/)).toBeTruthy();
});

test('elenco degli esercizi e Dashboard dicono che cosa viene da una prova', async () => {
  open('/statistica/r');
  const link = await screen.findByRole('link', { name: 'in prova: non superato' });
  expect(link.getAttribute('href')).toBe(`/statistica/prove/${ID}`);
  expect(screen.getAllByText(/in prova/)).toHaveLength(1);
  open('/statistica/dashboard');
  expect((await screen.findByRole('link', { name: 'Titolo E1' })).closest('tr')!.textContent).toContain('2 su 3 (1 in prova)');
  expect(screen.getByRole('link', { name: 'Titolo E2' }).closest('tr')!.textContent).not.toContain('in prova');
});

test('dati del sito cancellati a prova aperta: si consegna ciò che è a schermo, anche degli esercizi non in vista', async () => {
  await begin();
  write(code('E1'), 'uno <- 1'); write(comment('E2'), 'commento due'); write(code('E3'), 'tre <- 3');
  localStorage.clear();
  expect(code('E3').value).toBe('tre <- 3');
  await handIn();
  await screen.findByRole('heading', { level: 1, name: /resoconto/ });
  expect(server.work).toEqual({ E1: { code: 'uno <- 1', comment: '' }, E2: { code: starter('E2'), comment: 'commento due' }, E3: { code: 'tre <- 3', comment: '' }, E4: { code: starter('E4'), comment: '' } });
});

test('dati del sito cancellati: scrivendo si salva di nuovo tutto, senza parlare di un’altra scheda; tornando sulla pagina il testo c’è', async () => {
  await begin();
  write(code('E1'), 'uno <- 1'); write(comment('E2'), 'commento due');
  localStorage.clear();
  write(code('E1'), 'uno <- 11');
  expect(screen.queryByText(/cambiato in un’altra scheda/)).toBeNull();
  expect(localStorage.getItem(key('E1', 'codice'))).toBe('uno <- 11');
  expect(localStorage.getItem(key('E2', 'commento'))).toBe('commento due');
  localStorage.clear();
  open(`/statistica/prove/${ID}`);
  await screen.findByRole('timer');
  expect(code('E1').value).toBe('uno <- 11');
  expect(comment('E2').value).toBe('commento due');
  expect(screen.queryByText(/non c’è lavoro salvato/)).toBeNull();
});

test('già consegnata altrove con un altro testo: il proprio resta, si dice, si copia, e si toglie solo a mano', async () => {
  const copied: string[] = [];
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { clipboard: { writeText: async (t: string) => { copied.push(t); } } }));
  await begin();
  write(code('E1'), 'mio <- 1'); write(comment('E1'), 'uguale'); write(code('E2'), 'uguale <- 2');
  server.work = { E1: { code: 'altrove <- 1', comment: 'uguale' }, E2: { code: 'uguale <- 2', comment: '' } };
  server.submittedAt = new Date(Date.now()).toISOString();
  let release!: () => void;
  server.gate = new Promise((r) => { release = r; });
  await handIn();
  expect(await screen.findByText(/consegnata altrove.*testo diverso/)).toBeTruthy();
  release();
  await screen.findByRole('heading', { level: 1, name: /resoconto/ });
  const section = () => screen.getByRole('heading', { name: 'Testo non consegnato' }).closest('section')!;
  expect(within(section()).getByText('mio <- 1')).toBeTruthy();
  expect(within(section()).getAllByRole('button', { name: /^Copia/ })).toHaveLength(1);
  expect(localStorage.getItem(key('E1', 'codice'))).toBe('mio <- 1');
  expect([localStorage.getItem(key('E1', 'commento')), localStorage.getItem(key('E2', 'codice'))]).toEqual([null, null]);
  fireEvent.click(within(section()).getByRole('button', { name: 'Copia E1, codice' }));
  expect(await screen.findByText('Copiato')).toBeTruthy();
  expect(copied).toEqual(['mio <- 1']);

  open(`/statistica/prove/${ID}`);
  await screen.findByRole('heading', { name: 'Testo non consegnato' });
  fireEvent.click(within(section()).getByRole('button', { name: 'Elimina E1, codice' }));
  expect(localStorage.getItem(key('E1', 'codice'))).toBe('mio <- 1');
  fireEvent.click(within(section()).getByRole('button', { name: 'Sì, elimina' }));
  expect(screen.queryByRole('heading', { name: 'Testo non consegnato' })).toBeNull();
  expect(localStorage.getItem(key('E1', 'codice'))).toBeNull();
});

test('consegnata normalmente: nessun testo in sospeso', async () => {
  await begin();
  write(code('E1'), 'x <- 1');
  await handIn();
  await screen.findByRole('heading', { level: 1, name: /resoconto/ });
  expect(screen.queryByText(/Testo non consegnato|consegnata altrove/)).toBeNull();
  expect(Object.keys(localStorage).filter((k) => k.includes('prova:'))).toEqual([]);
});

test('abbandonata altrove: il testo scritto qui si può ancora leggere', async () => {
  await begin();
  write(code('E2'), 'mio <- 2');
  server.spec = null;
  open(`/statistica/prove/${ID}`);
  expect(await screen.findByText(/forse è stata abbandonata/)).toBeTruthy();
  expect(screen.getByText('mio <- 2')).toBeTruthy();
});

test('R fermato per tempo o memoria: si dice e si ricorregge; un esito vero no', async () => {
  await begin();
  write(code('E1'), 'x <- 1'); write(code('E2'), 'y <- 1');
  server.outcome = (slot) => (slot === 'E2' ? { interrupted: true } : {});
  await handIn();
  await screen.findByRole('heading', { level: 1, name: /resoconto/ });
  expect(within(screen.getByRole('table')).getAllByRole('row')[2]!.textContent).toMatch(/Interrotto/);
  expect(screen.getByText(/R si è fermato per tempo o memoria: può essere un ciclo infinito o il computer carico/)).toBeTruthy();
  expect(screen.getAllByRole('button', { name: /^Ricorreggi/ })).toHaveLength(1);
  const box = within(screen.getByRole('heading', { level: 2, name: /^E2/ }).closest('section')!);
  expect(box.getByText('Interrotto')).toBeTruthy();
  expect(box.queryByText('Non superato')).toBeNull();
  fireEvent.click(button('Ricorreggi E2'));
  expect(await screen.findByText(/E2: R si è fermato di nuovo/)).toBeTruthy();
  server.noStart = true;
  fireEvent.click(button('Ricorreggi E2'));
  expect(await screen.findByText(/R non è partito per un problema del computer/)).toBeTruthy();
  expect(screen.queryByText(/fermato di nuovo/)).toBeNull();
  server.noStart = false;
  server.outcome = () => ({ outcome: 'pass' });
  fireEvent.click(button('Ricorreggi E2'));
  expect(await screen.findByText('Esercizi superati: 1 su 4')).toBeTruthy();
  expect(server.grades.at(-1)).toEqual({ slot: 'E2', again: true });
  expect(screen.queryByRole('button', { name: /^Ricorreggi/ })).toBeNull();
});

test('resoconto: aiuti letti durante la prova, tempo a pagina chiusa, e nessun «0 su 0»', async () => {
  await begin();
  server.help = { E1: ['solution'], E3: ['hint', 'solution'] };
  server.outcome = () => ({ outcome: 'error', infrastructure: true, checks: [] });
  await handIn();
  await screen.findByRole('heading', { level: 1, name: /resoconto/ });
  expect(screen.getByText('Nessun esercizio corretto finora')).toBeTruthy();
  expect(screen.queryByText(/0 su 0/)).toBeNull();
  expect(screen.getByText(/anche a pagina chiusa/)).toBeTruthy();
  expect(screen.getByText(/Durante la prova hai letto: la soluzione di E1, un suggerimento e la soluzione di E3/)).toBeTruthy();
});

test('a prova aperta «Da rifare» non si vede; un esercizio solo visto in prova si dice', async () => {
  const redo = [{ id: exId('E3'), slot: 'E3' as const, title: 'Titolo E3', exam: 'Appello' }];
  server.overview = { ...server.overview, redo, mixed: { history: ['visto-in-prova', 'nuovo', 'nuovo', 'nuovo'] } };
  open('/statistica/prove');
  expect(await screen.findByRole('heading', { name: 'Da rifare' })).toBeTruthy();
  expect(screen.getByText(/1 esercizio su 4 \(E1 visto in una prova\)/)).toBeTruthy();
  server.overview = { ...server.overview, open: { id: ID, label: 'Prova mista', startedAt: new Date(NOW).toISOString(), durationMin: 180 } };
  open('/statistica/prove');
  await screen.findByRole('link', { name: 'Riprendi la prova' });
  expect(screen.queryByRole('heading', { name: 'Da rifare' })).toBeNull();
});

test('una bozza sparita che ricompare diversa da quella a schermo apre la scelta', async () => {
  await begin();
  await otherTab(key('E1', 'codice'), 'v1');
  expect(code('E1').value).toBe('v1');
  write(code('E1'), 'v2');
  await otherTab(key('E1', 'codice'), null);
  await otherTab(key('E1', 'codice'), 'v1');
  expect(code('E1').value).toBe('v2');
  expect(await screen.findByText(/cambiato in un’altra scheda/)).toBeTruthy();
  fireEvent.click(button('Tieni questa versione'));
  expect(localStorage.getItem(key('E1', 'codice'))).toBe('v2');
  // ricompare uguale: niente da scegliere
  await otherTab(key('E1', 'codice'), null);
  await otherTab(key('E1', 'codice'), 'v2');
  expect(screen.queryByText(/cambiato in un’altra scheda/)).toBeNull();
});

test('a riquadri smontati si segue l’altra scheda: consegnata da lì, qui non resta una versione superata', async () => {
  await begin();
  write(code('E1'), 'v1');
  open('/statistica/prove');
  await otherTab(key('E1', 'codice'), 'v2');
  await otherTab(key('E1', 'codice'), null);
  server.work = { E1: { code: 'v2', comment: '' } };
  server.submittedAt = new Date(Date.now()).toISOString();
  open(`/statistica/prove/${ID}`);
  await screen.findByRole('heading', { level: 1, name: /resoconto/ });
  expect(screen.queryByRole('heading', { name: 'Testo non consegnato' })).toBeNull();
});

test('ciò che si dice conservato è salvato nel browser; se non si può, lo si dice', async () => {
  await begin();
  write(code('E1'), 'mio');
  localStorage.clear();
  server.work = { E1: { code: 'altro', comment: '' } };
  server.submittedAt = new Date(Date.now()).toISOString();
  open(`/statistica/prove/${ID}`);
  await screen.findByRole('heading', { name: 'Testo non consegnato' });
  expect(localStorage.getItem(key('E1', 'codice'))).toBe('mio');
  expect(screen.getByText(/Resta qui finché non lo elimini/)).toBeTruthy();
  localStorage.clear();
  const { setItem } = localStorage;
  localStorage.setItem = () => { throw new Error('pieno'); };
  open(`/statistica/prove/${ID}`);
  expect(await screen.findByText(/non riesce a salvarlo: copialo prima di chiudere/)).toBeTruthy();
  expect(screen.queryByText(/Resta qui finché/)).toBeNull();
  localStorage.setItem = setItem;
  fireEvent.click(button('Elimina E1, codice'));
  fireEvent.click(button('Sì, elimina'));
});

test.each(['con', 'senza'])('archivio pieno e poi libero, %s avviso dall’altra scheda: la versione più recente di là non si sovrascrive', async (notice) => {
  await begin();
  write(code('E1'), 'base');
  const { setItem } = localStorage;
  localStorage.setItem = () => { throw new Error('pieno'); };
  write(code('E1'), 'mio');
  localStorage.setItem = setItem;
  if (notice === 'con') await otherTab(key('E1', 'codice'), 'più recente');
  else { localStorage.setItem(key('E1', 'codice'), 'più recente'); write(code('E1'), 'mio 2'); }
  expect(await screen.findByText(/cambiato in un’altra scheda/)).toBeTruthy();
  expect(localStorage.getItem(key('E1', 'codice'))).toBe('più recente');
  expect(code('E1').value).toBe(notice === 'con' ? 'mio' : 'mio 2');
  fireEvent.click(button('Usa l’altra versione'));
  expect(code('E1').value).toBe('più recente');
});

test('la pagina dice quali appelli restano da parte, finché ce ne sono', async () => {
  open('/statistica/prove');
  await screen.findByText(/25 giugno e 6 luglio restano da parte: usali come prove finali\./);
  server.overview = { ...server.overview, held: ['2026-07-06'] };
  open('/statistica/prove');
  await screen.findByText(/6 luglio resta da parte: usalo come prova finale\./);
  server.overview = { ...server.overview, held: [] };
  open('/statistica/prove');
  await screen.findByRole('button', { name: 'Inizia: Prova mista' });
  expect(screen.queryByText(/da parte/)).toBeNull();
});
