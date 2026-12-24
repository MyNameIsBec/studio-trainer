import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { examScheduling, scheduling, type FieldResult } from '@so/shared';
import type {
  CodeExerciseView, CodeKind, ExamMode, GradeReport, SimulationHistoryEntry, SimulationReport, SimulationSubmission, SimulationView, TheoryQuestionView,
} from '@so/shared';

vi.mock('../src/components/CodeEditor', () => ({
  CodeEditor: (p: { value: string; onChange(v: string): void; readOnly?: boolean }) => (
    <textarea value={p.value} readOnly={p.readOnly} onInput={(e) => p.onChange((e.target as HTMLTextAreaElement).value)} />
  ),
}));

import { App } from '../src/App.tsx';
import { findInstance } from '../src/pages/numeric/instance.ts';

const EXAM = { seed: 42, algo: 'RR' as const };
const NOW = Date.parse('2026-12-23T10:00:00.000Z');
const MIN = 60_000;

const exercise = (kind: CodeKind, id: string, extra: Partial<CodeExerciseView> = {}): CodeExerciseView => ({
  id, kind, title: `Titolo ${id}`, chapter: 3, family: kind, trace: `Traccia di ${id}`, originalTrace: '', starter: `scheletro ${id}`,
  language: 'c', fileName: 'a.c', source: { note: '', section: '', link: '' }, hintCount: 0, ...extra,
});
const question = (id: string, extra: Partial<TheoryQuestionView> = {}): TheoryQuestionView => ({
  id, chapter: 4, type: 'mcq', sezione: '4.1', stem: `Testo ${id}`, options: ['A', 'B', 'C', 'D'].map((o) => `${o} ${id}`), multiple: false, extra: false, ...extra,
});
const block = (topic: 'posix' | 'deadlock', label: string, n: number) =>
  ({ topic, label, questions: [1, 2, 3, 4].map((i) => question(`q${n}${i}`)) });

function makeView(mode: ExamMode, durationMin: number): SimulationView {
  const itinere = mode === 'itinere';
  return {
    spec: {
      id: `sim-${mode}`, seed: 1, mode, durationMin, startedAt: new Date(Date.now()).toISOString(), deadline: new Date(Date.now() + durationMin * MIN).toISOString(),
      script: null, programs: [], monitor: null, monitorFollowUp: [], theoryBlocks: [],
    },
    script: itinere ? null : exercise('script', 's1'),
    programs: itinere
      ? [exercise('program', 'f1', { family: 'fork-pipe' }), exercise('program', 't1', { family: 'pthread', variant: 'thread-function' })]
      : mode === 'completo' ? [exercise('program', 'f1', { family: 'fork-pipe' })] : [],
    monitor: itinere ? null : exercise('monitor', 'm1'),
    monitorFollowUp: itinere ? [] : [question('coda1'), question('coda2')],
    theory: itinere ? [block('posix', 'Thread POSIX', 1)] : [block('posix', 'Thread POSIX', 1), block('deadlock', 'Deadlock', 2)],
  };
}

const graded = (v: CodeExerciseView): GradeReport => ({
  exerciseId: v.id, kind: v.kind, outcome: 'fail', durationMs: 3, warnings: [], notices: [],
  checks: [{ name: `controllo di ${v.id}`, passed: false, severity: 'error', message: 'perché è sbagliato' }],
});
function makeReport(v: SimulationView, late = false): SimulationReport {
  const questions = [...v.theory.flatMap((b) => b.questions), ...v.monitorFollowUp];
  return {
    id: v.spec.id, mode: v.spec.mode, late,
    code: { script: v.script && graded(v.script), programs: v.programs.map(graded), monitor: v.monitor && graded(v.monitor) },
    theory: questions.map((q, i) => ({
      questionId: q.id, correct: i === 0, correctIndices: [0], spiegazione: `Spiegazione di ${q.id}`, sezione: '4.1', link: `obsidian://${q.id}`, box: 1,
    })),
    byChapter: [{ chapter: 4, title: 'Thread', passed: 1, total: 4 }], byKind: [{ kind: 'program', passed: 0, total: 2 }, { kind: 'theory', passed: 1, total: 4 }],
    weak: [{ chapter: 4, title: 'Thread', ratio: 0.25, link: 'obsidian://capitolo-4' }],
  };
}

/** Server finto con lo stato di una prova; `submitReply` sostituisce la risposta alla consegna. */
let server: {
  view: SimulationView | null;
  submitted: { report: SimulationReport; submission: SimulationSubmission } | null;
  submits: SimulationSubmission[];
  submitReply: (() => Promise<Response>) | null;
  missing: string[];
  starts: Record<string, unknown>[];
  down: boolean;
  pastExams: { key: string; missing: string[]; followUp: boolean }[];
  history: SimulationHistoryEntry[];
  /** La prova avviata ha le opzioni mescolate, come quelle nuove. */
  shuffled: boolean;
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });

function hand(body: SimulationSubmission): Response {
  if (server.submitted) return json({ error: 'simulazione già consegnata' }, 409);
  const report = makeReport(server.view!);
  const { scheduling: exam } = server.view!.spec;
  if (exam) report.scheduling = scheduling.grade(examScheduling(exam), body.scheduling as never);
  server.submitted = { report, submission: body };
  return json(server.submitted.report);
}
async function fakeFetch(url: string, init?: RequestInit): Promise<Response> {
  if (server.down) throw new TypeError('Failed to fetch');
  const method = init?.method ?? 'GET';
  const v = server.view;
  if (url === '/api/simulations' && method === 'POST') {
    const body = JSON.parse(init!.body as string);
    server.starts.push(body);
    server.view = body.pastExam ? makeView('itinere', 80) : makeView(body.mode, body.durationMin);
    if (body.pastExam) server.view.spec.pastExam = body.pastExam;
    if (server.shuffled) server.view.spec.shuffled = true;
    if (body.withScheduling) server.view.spec.scheduling = EXAM;
    server.submitted = null;
    return json(server.view);
  }
  if (url === '/api/simulations') {
    return json({
      modes: [{ mode: 'itinere', missing: [] }, { mode: 'finale', missing: server.missing }, { mode: 'completo', missing: server.missing }],
      open: v && !server.submitted ? [{ ...v.spec, grading: v.grading === true }] : [],
      pastExams: server.pastExams,
      history: server.history,
      last: server.submitted ? { id: v!.spec.id, mode: v!.spec.mode, submittedAt: '2026-12-23T10:30:00.000Z' } : null,
    });
  }
  if (url.endsWith('/solution')) return json({ code: 'modello', notes: ['**Deadlock:** serve `notifyAll()`'], errata: ['errata del `modello`'] });
  if (!v || !url.startsWith(`/api/simulations/${v.spec.id}`)) return json({ error: 'simulazione non trovata' }, 404);
  if (method === 'DELETE') { server.view = null; return new Response(null, { status: 204 }); }
  if (url.endsWith('/submit')) {
    const body = JSON.parse(init!.body as string);
    server.submits.push(body);
    return server.submitReply ? server.submitReply() : hand(body);
  }
  return json(server.submitted ? { ...server.submitted, view: v } : v);
}

// Node 26 espone un `localStorage` globale non funzionante che oscura quello di jsdom.
function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => { m.delete(k); },
    setItem: (k, v) => { m.set(k, String(v)); },
  };
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('fetch', vi.fn(fakeFetch));
  window.scrollTo = () => {}; // preact-iso; jsdom non lo implementa
  server = { view: null, submitted: null, submits: [], submitReply: null, missing: [], starts: [], down: false, pastExams: [], history: [], shuffled: false };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  window.history.pushState(null, '', '/');
});

const open = (path: string) => { window.history.pushState(null, '', path); return render(<App />); };
const button = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement;
const begin = async (label: string) => {
  const r = open('/simulazione');
  fireEvent.click(await screen.findByRole('button', { name: `Inizia: ${label}` }));
  await screen.findByRole('timer');
  return r;
};
const tabs = () => screen.getAllByRole('tab').map((t) => t.textContent);
const editor = () => screen.getByRole('textbox') as HTMLTextAreaElement;
const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

test('avvio: tre modalità con 80, 120, 150 minuti e composizione; itinere mostra le schede C e Teoria', async () => {
  open('/simulazione');
  const durations = (await screen.findAllByLabelText(/Durata/)) as HTMLInputElement[];
  expect(durations.map((i) => i.value)).toEqual(['80', '120', '150']);
  const finale = screen.getByRole('heading', { name: 'Prova finale' }).closest('section')!;
  expect(finale.textContent).toMatch(/script bash/i);
  expect(finale.textContent).toMatch(/monitor java/i);
  expect(finale.textContent).toMatch(/2 domande di teoria/);
  expect(screen.getAllByRole('checkbox', { name: /Includi un esercizio C fork\/pipe/ })).toHaveLength(1);
  fireEvent.click(button('Inizia: Prova in itinere'));
  expect((await screen.findByRole('timer')).textContent).toBe('80:00');
  expect(tabs()).toEqual(['C — processi', 'C — thread function', 'Teoria']);
  expect(server.starts).toEqual([{ mode: 'itinere', durationMin: 80 }]);
  expect(window.location.pathname).toBe('/simulazione/sim-itinere');
});

test('finale con esercizio C e durata scelta; la durata fuori intervallo non parte', async () => {
  open('/simulazione');
  const card = (await screen.findByRole('heading', { name: 'Prova finale' })).closest('section')!;
  fireEvent.click(within(card).getByRole('checkbox', { name: /esercizio C/ }));
  fireEvent.input(within(card).getByLabelText(/Durata/), { target: { value: '5' } });
  expect(button('Inizia: Prova finale').disabled).toBe(true);
  fireEvent.input(within(card).getByLabelText(/Durata/), { target: { value: '45' } });
  fireEvent.click(button('Inizia: Prova finale'));
  expect((await screen.findByRole('timer')).textContent).toBe('45:00');
  expect(server.starts).toEqual([{ mode: 'finale', durationMin: 45, withC: true }]);
});

test('completo: schede Script, C, Monitor (con le domande di coda) e Teoria a riquadri', async () => {
  await begin('Compito completo');
  expect(tabs()).toEqual(['Script', 'C', 'Monitor', 'Teoria']);
  fireEvent.click(screen.getByRole('tab', { name: 'Monitor' }));
  expect(screen.getByRole('heading', { name: 'Deadlock e posticipazione indefinita' })).toBeTruthy();
  expect(screen.getAllByRole('radio')).toHaveLength(8);
  fireEvent.click(screen.getByRole('tab', { name: 'Teoria' }));
  expect(screen.getByRole('heading', { name: 'Domanda 1 — Thread POSIX' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Domanda 2 — Deadlock' })).toBeTruthy();
  expect(screen.getAllByRole('radio')).toHaveLength(32);
});

test('contenuti mancanti: la modalità dice perché e non si può avviare, le altre sì', async () => {
  server.missing = ['nessun monitor Java'];
  open('/simulazione');
  expect(await screen.findAllByText(/nessun monitor Java/)).toHaveLength(2);
  expect(button('Inizia: Prova finale').disabled).toBe(true);
  expect(button('Inizia: Compito completo').disabled).toBe(true);
  expect(button('Inizia: Prova in itinere').disabled).toBe(false);
});

test('nessun esito visibile prima della consegna, nemmeno per le domande di coda', async () => {
  const { container } = await begin('Compito completo');
  fireEvent.click(screen.getByRole('tab', { name: 'Monitor' }));
  fireEvent.click(screen.getByLabelText('A coda1'));
  expect(container.textContent).not.toMatch(/Superato|Non superato|Corrett|sbagliat|Spiegazione|Conferma|Ripassa|Traccia originale|soluzione/i);
});

test('codice e risposte sopravvivono al ricaricamento, il tempo continua dalla scadenza salvata', async () => {
  const first = await begin('Prova in itinere');
  fireEvent.input(editor(), { target: { value: 'int main(){}' } });
  fireEvent.click(screen.getByRole('tab', { name: 'Teoria' }));
  fireEvent.click(screen.getByLabelText('C q12'));
  await advance(10 * MIN);
  first.unmount();
  vi.setSystemTime(NOW + 30 * MIN);
  open('/simulazione/sim-itinere');
  expect((await screen.findByRole('timer')).textContent).toMatch(/^(50:00|49:5\d)$/);
  expect(editor().value).toBe('int main(){}');
  fireEvent.click(screen.getByRole('tab', { name: 'C — thread function' }));
  expect(editor().value).toBe('scheletro t1');
  fireEvent.click(screen.getByRole('tab', { name: 'Teoria' }));
  expect((screen.getByLabelText('C q12') as HTMLInputElement).checked).toBe(true);
  expect(server.submits).toHaveLength(0);
});

test('la pagina iniziale offre di riprendere la prova aperta, o di abbandonarla con conferma', async () => {
  (await begin('Prova in itinere')).unmount();
  const r = open('/simulazione');
  const link = await screen.findByRole('link', { name: 'Riprendi la prova in corso' });
  expect(link.getAttribute('href')).toBe('/simulazione/sim-itinere');
  expect(screen.queryByRole('button', { name: /^Inizia/ })).toBeNull();
  fireEvent.click(button('Abbandona'));
  expect(server.view).not.toBeNull();
  fireEvent.click(button('Sì, abbandona'));
  await screen.findByRole('button', { name: 'Inizia: Prova in itinere' });
  expect(server.view).toBeNull();
  expect(localStorage.getItem('sim:sim-itinere')).toBeNull();
  r.unmount();
});

test('consegna manuale: chiede conferma con ciò che manca, poi mostra il report; una sola richiesta', async () => {
  await begin('Prova in itinere');
  fireEvent.input(editor(), { target: { value: 'mio codice' } });
  fireEvent.click(screen.getByRole('tab', { name: 'Teoria' }));
  fireEvent.click(screen.getByLabelText('A q11'));
  fireEvent.click(button('Consegna'));
  expect(screen.getByRole('alertdialog').textContent).toMatch(/3 domande senza risposta/);
  expect(screen.getByRole('alertdialog').textContent).toMatch(/C — thread function/);
  fireEvent.click(button('Continua la prova'));
  expect(screen.queryByRole('alertdialog')).toBeNull();

  let release!: () => void;
  server.submitReply = () => new Promise((res) => { release = () => res(hand(server.submits[0]!)); });
  fireEvent.click(button('Consegna'));
  const ok = button('Consegna definitivamente');
  fireEvent.click(ok); fireEvent.click(ok);
  expect(await screen.findByText(/Correzione in corso\. Può durare un paio di minuti/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Consegna/ })).toBeNull();
  await waitFor(() => expect(server.submits).toHaveLength(1));
  release();
  expect(await screen.findByRole('heading', { name: 'Da ripassare' })).toBeTruthy();
  expect(server.submits).toEqual([{ code: { programs: { f1: 'mio codice', t1: 'scheletro t1' } }, theory: { q11: [0] } }]);
  expect(localStorage.getItem('sim:sim-itinere')).toBeNull();
});

test('report: esiti, risposta data e giusta, spiegazioni, codice consegnato, link alle note', async () => {
  await begin('Prova in itinere');
  fireEvent.input(editor(), { target: { value: 'mio codice' } });
  fireEvent.click(screen.getByRole('tab', { name: 'Teoria' }));
  fireEvent.click(screen.getByLabelText('A q11'));
  fireEvent.click(screen.getByLabelText('B q12'));
  fireEvent.click(button('Consegna'));
  fireEvent.click(button('Consegna definitivamente'));
  const weak = (await screen.findByRole('heading', { name: 'Da ripassare' })).closest('section')!;
  expect(within(weak).getByRole('link', { name: '4. Thread' }).getAttribute('href')).toBe('/studia/4');
  expect(within(weak).getByRole('link', { name: 'in Obsidian' }).getAttribute('href')).toBe('obsidian://capitolo-4');
  expect(screen.getAllByText('Non superato')).toHaveLength(2);
  expect(screen.getAllByText('perché è sbagliato')).toHaveLength(2);
  expect(screen.getByText('mio codice')).toBeTruthy();
  for (const id of ['q11', 'q12', 'q13', 'q14']) expect(screen.getByText(`Spiegazione di ${id}`)).toBeTruthy();
  expect(screen.getAllByText('Risposta corretta')).toHaveLength(1);
  expect(screen.getAllByText('Risposta sbagliata')).toHaveLength(1);
  expect(screen.getAllByText('Nessuna risposta')).toHaveLength(2);
  expect(screen.getByText('✗ la tua risposta (sbagliata)').closest('label')!.textContent).toContain('B q12');
  expect(screen.queryByRole('timer')).toBeNull();
});

test('allo scadere consegna automaticamente una volta sola e mostra il report', async () => {
  await begin('Prova in itinere');
  fireEvent.input(editor(), { target: { value: 'fino all’ultimo' } });
  await advance(80 * MIN - 5000);
  expect(server.submits).toHaveLength(0);
  await advance(10_000);
  expect(await screen.findByText('Da ripassare')).toBeTruthy();
  await advance(5 * MIN);
  expect(server.submits).toHaveLength(1);
  expect(server.submits[0]!.code.programs.f1).toBe('fino all’ultimo');
});

test('computer sospeso oltre la scadenza: al risveglio consegna una volta, anche se il timer non è scattato', async () => {
  await begin('Prova in itinere');
  vi.setSystemTime(NOW + 200 * MIN);
  document.dispatchEvent(new Event('visibilitychange'));
  window.dispatchEvent(new Event('focus'));
  expect(await screen.findByText('Da ripassare')).toBeTruthy();
  await advance(MIN);
  expect(server.submits).toHaveLength(1);
});

test('server fermo alla scadenza: lavoro tenuto, errore visibile, un solo tentativo automatico, poi si riprova', async () => {
  await begin('Prova in itinere');
  fireEvent.input(editor(), { target: { value: 'prezioso' } });
  server.submitReply = () => Promise.reject(new TypeError('Failed to fetch'));
  await advance(80 * MIN + 1000);
  expect((await screen.findByRole('alert')).textContent).toMatch(/server non risponde/);
  await advance(5 * MIN);
  expect(server.submits).toHaveLength(1);
  expect(screen.queryByRole('textbox')).toBeNull(); // tempo scaduto: non si modifica più
  expect(localStorage.getItem('sim:sim-itinere')).toContain('prezioso');
  server.submitReply = null;
  fireEvent.click(button('Riprova la consegna'));
  expect(await screen.findByText('Da ripassare')).toBeTruthy();
  expect(server.submits[1]!.code.programs.f1).toBe('prezioso');
});

test('consegna manuale fallita con tempo residuo: si torna alla prova', async () => {
  await begin('Prova in itinere');
  server.submitReply = () => Promise.resolve(json({ error: 'disco pieno' }, 500));
  fireEvent.click(button('Consegna'));
  fireEvent.click(button('Consegna definitivamente'));
  expect((await screen.findByRole('alert')).textContent).toContain('disco pieno');
  fireEvent.input(editor(), { target: { value: 'continuo' } });
  server.submitReply = null;
  await advance(80 * MIN);
  expect(await screen.findByText('Da ripassare')).toBeTruthy();
  expect(server.submits).toHaveLength(2);
  expect(server.submits[1]!.code.programs.f1).toBe('continuo');
});

test('risposta persa ma consegna salvata: mostra subito il report, senza riaprire la prova', async () => {
  await begin('Prova in itinere');
  server.submitReply = () => { hand(server.submits[0]!); return Promise.reject(new TypeError('Failed to fetch')); };
  fireEvent.click(button('Consegna'));
  fireEvent.click(button('Consegna definitivamente'));
  expect(await screen.findByText('Da ripassare')).toBeTruthy();
  expect(server.submits).toHaveLength(1);
});

test('risposta persa mentre il server corregge ancora: attende e mostra il report', async () => {
  await begin('Prova in itinere');
  server.submitReply = async () => {
    if (server.submits.length === 1) { server.view = { ...server.view!, grading: true }; throw new TypeError('Failed to fetch'); }
    hand(server.submits[0]!);
    return json({ error: 'simulazione già consegnata' }, 409);
  };
  fireEvent.click(button('Consegna'));
  fireEvent.click(button('Consegna definitivamente'));
  expect(await screen.findByText('Da ripassare')).toBeTruthy();
  expect(server.submits).toHaveLength(2);
});

test('l’altra scheda scrive per prima: alla scadenza questa consegna quel lavoro, una volta', async () => {
  (await begin('Prova in itinere')).unmount();
  localStorage.clear();
  open('/simulazione/sim-itinere');
  await screen.findByRole('timer');
  const other = JSON.stringify({ code: { programs: { f1: 'scritto di là' } }, theory: {} });
  localStorage.setItem('sim:sim-itinere', other);
  await act(async () => { window.dispatchEvent(new StorageEvent('storage', { key: 'sim:sim-itinere', newValue: other })); });
  await advance(81 * MIN);
  await screen.findByText('Da ripassare');
  expect(server.submits).toHaveLength(1);
  expect(server.submits[0]!.code.programs.f1).toBe('scritto di là');
});

test('risposta persa e server muto: avvisa che può essere arrivata; poi 409 e mostra il report salvato', async () => {
  await begin('Prova in itinere');
  server.submitReply = () => { hand(server.submits[0]!); server.down = true; return Promise.reject(new TypeError('Failed to fetch')); };
  fireEvent.click(button('Consegna'));
  fireEvent.click(button('Consegna definitivamente'));
  expect((await screen.findByRole('alert')).textContent).toMatch(/potrebbe essere già arrivata/);
  server.down = false;
  server.submitReply = null;
  fireEvent.click(button('Consegna'));
  fireEvent.click(button('Consegna definitivamente'));
  expect(await screen.findByText('Da ripassare')).toBeTruthy();
  expect(server.submits).toHaveLength(2);
});

test('riaperta dopo la scadenza: consegna da sola il lavoro salvato, una volta', async () => {
  const first = await begin('Prova in itinere');
  fireEvent.input(editor(), { target: { value: 'salvato' } });
  first.unmount();
  vi.setSystemTime(NOW + 300 * MIN);
  open('/simulazione/sim-itinere');
  expect(await screen.findByText('Da ripassare')).toBeTruthy();
  await advance(MIN);
  expect(server.submits).toHaveLength(1);
  expect(server.submits[0]!.code.programs.f1).toBe('salvato');
});

test('scaduta e senza lavoro in questo browser: non consegna in bianco da sola', async () => {
  (await begin('Prova in itinere')).unmount();
  localStorage.clear();
  vi.setSystemTime(NOW + 300 * MIN);
  open('/simulazione/sim-itinere');
  expect(await screen.findByText(/non c’è lavoro salvato/)).toBeTruthy();
  await advance(MIN);
  expect(server.submits).toHaveLength(0);
  fireEvent.click(button('Consegna comunque'));
  expect(await screen.findByText('Da ripassare')).toBeTruthy();
});

test('aperta in un altro browser e mai toccata: allo scadere non consegna in bianco; se ci si scrive, sì', async () => {
  (await begin('Prova in itinere')).unmount();
  localStorage.clear();
  const r = open('/simulazione/sim-itinere');
  await screen.findByRole('timer');
  await advance(81 * MIN);
  expect(server.submits).toHaveLength(0);
  expect(button('Consegna comunque')).toBeTruthy();
  r.unmount();
  server.view = makeView('itinere', 80);
  open('/simulazione/sim-itinere');
  await screen.findByRole('timer');
  fireEvent.input(editor(), { target: { value: 'qui' } });
  await advance(81 * MIN);
  await screen.findByText('Da ripassare');
  expect(server.submits).toHaveLength(1);
});

test('pagina riaperta mentre il server corregge: attende e mostra il report', async () => {
  (await begin('Prova in itinere')).unmount();
  server.view = { ...server.view!, grading: true };
  server.submitReply = async () => { hand(server.submits[0]!); return json({ error: 'simulazione già consegnata' }, 409); };
  open('/simulazione/sim-itinere');
  expect(await screen.findByText('Da ripassare')).toBeTruthy();
  expect(server.submits).toHaveLength(1);
});

test('due schede: le modifiche dell’altra arrivano qui e non vengono sovrascritte alla consegna', async () => {
  await begin('Prova in itinere');
  const other = JSON.stringify({ code: { programs: { f1: 'dall’altra scheda' } }, theory: {} });
  localStorage.setItem('sim:sim-itinere', other);
  await act(async () => { window.dispatchEvent(new StorageEvent('storage', { key: 'sim:sim-itinere', newValue: other })); });
  expect(editor().value).toBe('dall’altra scheda');
  await advance(81 * MIN);
  await screen.findByText('Da ripassare');
  expect(server.submits[0]!.code.programs.f1).toBe('dall’altra scheda');
});

test('memoria del browser piena: avvisa, e consegna comunque ciò che è sullo schermo', async () => {
  await begin('Prova in itinere');
  localStorage.setItem = () => { throw new DOMException('piena', 'QuotaExceededError'); };
  fireEvent.input(editor(), { target: { value: 'solo a schermo' } });
  expect((await screen.findByRole('alert')).textContent).toMatch(/non riesce a salvare/);
  fireEvent.click(button('Consegna'));
  fireEvent.click(button('Consegna definitivamente'));
  await screen.findByText('Da ripassare');
  expect(server.submits[0]!.code.programs.f1).toBe('solo a schermo');
});

const denied = () => { throw new DOMException('negata', 'SecurityError'); };
const leaving = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })); // vero = il browser chiede conferma
const handInNow = async () => {
  fireEvent.click(button('Consegna'));
  fireEvent.click(button('Consegna definitivamente'));
  await screen.findByText('Da ripassare');
};

test.each([
  ['in scrittura', ['setItem']],
  ['in lettura', ['getItem']],
  ['in lettura, scrittura e cancellazione', ['getItem', 'setItem', 'removeItem']],
] as const)('memoria del browser negata %s: la prova si svolge e si consegna dalla memoria della pagina', async (_name, methods) => {
  for (const m of methods) localStorage[m] = denied;
  await begin('Prova in itinere');
  const bar = document.querySelector('.exam-top') as HTMLElement;
  expect(within(bar).getByRole('alert').textContent).toMatch(/non riesce a salvare/);
  fireEvent.input(editor(), { target: { value: 'solo in memoria' } });
  expect(leaving()).toBe(true);
  await handInNow();
  expect(server.submits).toHaveLength(1);
  expect(server.submits[0]!.code.programs.f1).toBe('solo in memoria');
  expect(leaving()).toBe(false);
});

test('memoria negata e uscita verso un’altra pagina del sito: tornando il lavoro c’è ancora', async () => {
  localStorage.getItem = localStorage.setItem = localStorage.removeItem = denied;
  const r = await begin('Prova in itinere');
  fireEvent.input(editor(), { target: { value: 'non perdermi' } });
  r.unmount();
  expect(leaving()).toBe(true);
  open('/simulazione/sim-itinere');
  await screen.findByRole('timer');
  expect(editor().value).toBe('non perdermi');
  await handInNow();
});

test('memoria negata: «Abbandona» cancella la prova e non dice il contrario', async () => {
  localStorage.getItem = localStorage.setItem = localStorage.removeItem = denied;
  (await begin('Prova in itinere')).unmount();
  open('/simulazione');
  fireEvent.click(await screen.findByRole('button', { name: 'Abbandona' }));
  fireEvent.click(button('Sì, abbandona'));
  await screen.findByRole('button', { name: 'Inizia: Prova in itinere' });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(leaving()).toBe(false);
});

test('memoria piena e poi di nuovo libera: l’avviso sparisce e la pagina si può chiudere', async () => {
  await begin('Prova in itinere');
  expect(leaving()).toBe(false);
  const { setItem } = localStorage;
  localStorage.setItem = () => { throw new DOMException('piena', 'QuotaExceededError'); };
  fireEvent.input(editor(), { target: { value: 'uno' } });
  await screen.findByRole('alert');
  expect(leaving()).toBe(true);
  localStorage.setItem = setItem;
  fireEvent.input(editor(), { target: { value: 'uno due' } });
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  expect(leaving()).toBe(false);
  expect(localStorage.getItem('sim:sim-itinere')).toContain('uno due');
});

test('prova consegnata e ancora in correzione: la pagina iniziale lo dice, senza «Abbandona», e mostra il report quando è pronto', async () => {
  (await begin('Prova in itinere')).unmount();
  server.view = { ...server.view!, grading: true };
  open('/simulazione');
  expect(await screen.findByText(/in correzione/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Abbandona' })).toBeNull();
  expect(screen.queryByRole('link', { name: 'Riprendi la prova in corso' })).toBeNull();
  hand({ code: { programs: {} }, theory: {} });
  await advance(5000);
  expect(await screen.findByRole('link', { name: /Report dell’ultima prova/ })).toBeTruthy();
  expect(screen.queryByText(/in correzione/)).toBeNull();
});

test('tempo, schede ed errore di consegna stanno nella barra fissa', async () => {
  await begin('Prova in itinere');
  const bar = document.querySelector('.exam-top') as HTMLElement;
  expect(within(bar).getByRole('timer')).toBeTruthy();
  expect(within(bar).getAllByRole('tab')).toHaveLength(3);
  server.submitReply = () => Promise.resolve(json({ error: 'disco pieno' }, 500));
  fireEvent.click(button('Consegna'));
  fireEvent.click(button('Consegna definitivamente'));
  expect((await within(bar).findByRole('alert')).textContent).toContain('disco pieno');
});

test('report: totale in testa, controlli superati chiusi, errata nella soluzione, motivo del ritardo', async () => {
  (await begin('Prova in itinere')).unmount();
  const report = makeReport(server.view!, true);
  report.code.programs[0]!.checks.push({ name: 'controllo superato', passed: true, severity: 'error', message: '' });
  server.submitted = { report, submission: { code: { programs: {} }, theory: {} } };
  open('/simulazione/sim-itinere');
  expect(await screen.findByText('Totale: 1 su 6')).toBeTruthy();
  const details = screen.getByText('controllo superato').closest('details')!;
  expect(details.open).toBe(false);
  expect(details.querySelector('summary')!.textContent).toBe('Controlli superati (1)');
  expect(screen.getAllByText('perché è sbagliato')[0]!.closest('details')).toBeNull();
  expect(screen.getByText(/dopo la scadenza/).textContent).toMatch(/pagina.*computer.*completa/);
  fireEvent.click(screen.getAllByRole('button', { name: 'Mostra soluzione modello' })[0]!);
  const solution = (await screen.findByRole('heading', { name: 'Soluzione modello' })).closest('.solution')!;
  expect([...solution.querySelectorAll('li strong, li code')].map((e) => e.textContent)).toEqual(['Deadlock:', 'notifyAll()', 'modello']);
  expect(solution.textContent).not.toMatch(/\*\*|`/);
});

test('prova inesistente o server fermo al caricamento: errore e possibilità di riprovare', async () => {
  open('/simulazione/sim-itinere');
  expect((await screen.findByRole('alert')).textContent).toContain('simulazione non trovata');
  server.view = makeView('itinere', 80);
  fireEvent.click(button('Riprova'));
  expect(await screen.findByRole('timer')).toBeTruthy();
});

test('dopo la consegna la pagina iniziale porta all’ultimo report', async () => {
  const r = await begin('Prova in itinere');
  fireEvent.click(button('Consegna'));
  fireEvent.click(button('Consegna definitivamente'));
  await screen.findByText('Da ripassare');
  r.unmount();
  open('/simulazione');
  const link = await screen.findByRole('link', { name: /Report dell’ultima prova/ });
  expect(link.getAttribute('href')).toBe('/simulazione/sim-itinere');
  expect(button('Inizia: Prova in itinere').disabled).toBe(false);
});

test('report: una parte non corretta per il computer è detta accanto al totale e sulla parte', async () => {
  (await begin('Prova in itinere')).unmount();
  const report = makeReport(server.view!);
  Object.assign(report.code.programs[0]!, { outcome: 'error', infrastructure: true });
  report.byKind = [{ kind: 'program', passed: 0, total: 1 }, { kind: 'theory', passed: 1, total: 4 }];
  server.submitted = { report, submission: { code: { programs: {} }, theory: {} } };
  open('/simulazione/sim-itinere');
  const total = await screen.findByText('Totale: 1 su 5');
  expect(total.nextElementSibling!.textContent).toMatch(/Non contato: C — processi\. .*problema del computer/);
  expect(screen.getAllByText(/non per il tuo codice/)).toHaveLength(1);
});

// ---- esercizio di scheduling ----

const beginScheduling = async () => {
  const r = open('/simulazione');
  const card = (await screen.findByRole('heading', { name: 'Compito completo' })).closest('section')!;
  fireEvent.click(within(card).getByRole('checkbox', { name: 'Aggiungi un esercizio di scheduling (non presente negli esami reali)' }));
  fireEvent.click(button('Inizia: Compito completo'));
  await screen.findByRole('timer');
  fireEvent.click(screen.getByRole('tab', { name: 'Scheduling' }));
  return r;
};
const reopen = async () => {
  open('/simulazione/sim-completo');
  await screen.findByRole('timer');
  fireEvent.click(screen.getByRole('tab', { name: 'Scheduling' }));
};
const cell = (field: string) => document.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-field="${field}"]`)!;
const put = (field: string, value: string) => {
  const e = cell(field);
  if (e instanceof HTMLSelectElement) fireEvent.change(e, { target: { value } });
  else fireEvent.input(e, { target: { value } });
};
const handOver = async () => {
  fireEvent.click(button('Consegna'));
  fireEvent.click(button('Consegna definitivamente'));
  await screen.findByRole('heading', { name: 'Da ripassare' });
};
const expected = (): FieldResult[] => scheduling.grade(examScheduling(EXAM), {} as never);

test('scheduling: scelta offerta solo per finale e completo, e inviata solo se spuntata', async () => {
  open('/simulazione');
  await screen.findByRole('heading', { name: 'Prova finale' });
  const boxes = screen.getAllByRole('checkbox', { name: /Aggiungi un esercizio di scheduling/ });
  expect(boxes.map((b) => b.closest('section')!.querySelector('h2')!.textContent)).toEqual(['Prova finale', 'Compito completo']);
  fireEvent.click(boxes[1]!);
  fireEvent.click(button('Inizia: Compito completo'));
  await screen.findByRole('timer');
  expect(server.starts).toEqual([{ mode: 'completo', durationMin: 150, withScheduling: true }]);
  expect(tabs()).toEqual(['Script', 'C', 'Monitor', 'Teoria', 'Scheduling']);
});

test('scheduling: stessa istanza della pagina numerica', () => {
  for (const algo of ['FIFO', 'RR', 'SPF', 'HRRN', 'SRT', 'MLFQ'] as const) {
    expect(examScheduling({ seed: 42, algo })).toEqual(findInstance('scheduling', algo, 2, 42).instance);
  }
});

test('scheduling in prova: consegna e convenzioni visibili, nessuna correzione, soluzione o tentativo', async () => {
  const { container } = await beginScheduling();
  const i = examScheduling(EXAM);
  const panel = screen.getByRole('tabpanel');
  expect(panel.textContent).toContain(`Applica RR con quanto ${i.quantum}`);
  for (const rule of scheduling.convention(i)) expect(panel.textContent).toContain(rule);
  put('timeline[0]', 'P1');
  put('avg.waiting', '99');
  const form = cell('avg.waiting').closest('form')!;
  fireEvent.keyDown(cell('avg.waiting'), { key: 'Enter', ctrlKey: true });
  fireEvent.submit(form);
  expect(container.querySelector('.field.ok, .field.ko, .mark')).toBeNull();
  expect(container.textContent).not.toMatch(/Correggi|Soluzione passo passo|atteso|Tentativo/i);
  const urls = vi.mocked(fetch).mock.calls.map(([u]) => String(u));
  expect(urls.some((u) => u.includes('/attempts') || u.includes('/submit'))).toBe(false);
  expect(Object.keys(Object.fromEntries(Array.from({ length: localStorage.length }, (_, k) => [localStorage.key(k), 1]))).filter((k) => k.startsWith('so-numeric'))).toEqual([]);
});

test('scheduling: ciò che si è scritto sopravvive al ricaricamento tale e quale e si consegna nella forma del correttore', async () => {
  const first = await beginScheduling();
  put('timeline[0]', 'P1');
  put('timeline[2]', '-');
  put('P1.completion', 'abc');
  put('P2.waiting', '1 200');
  put('avg.waiting', '6.0');
  expect((cell('avg.waiting') as HTMLInputElement).value).toBe('6.0');
  put('avg.waiting', '6.05');
  put('avg.response', '3,');
  first.unmount();
  await reopen();
  expect(['timeline[0]', 'timeline[1]', 'timeline[2]', 'P1.completion', 'P2.waiting', 'avg.waiting', 'avg.response'].map((f) => cell(f).value))
    .toEqual(['P1', '', '-', 'abc', '1 200', '6.05', '3,']);
  await handOver();
  const sent = server.submits[0]!;
  expect(Object.keys(sent).sort()).toEqual(['code', 'scheduling', 'theory']);
  expect(sent.scheduling!.timeline).toEqual(['P1', '', null]);
  expect(sent.scheduling!.perProc.P1!.completion).toBe('abc');
  expect(sent.scheduling!.perProc.P2!.waiting).toBe(1200);
  expect(sent.scheduling!.avg).toEqual({ turnaround: '', waiting: 6.05, response: '3,' });
});

test('scheduling: due tasti prima di un nuovo disegno non si cancellano a vicenda', async () => {
  await beginScheduling();
  act(() => {
    cell('timeline[0]').dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true }));
    cell('timeline[1]').dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true }));
  });
  expect([cell('timeline[0]').value, cell('timeline[1]').value]).toEqual(['P1', 'P2']);
});

test('scheduling: le modifiche di un’altra scheda arrivano nel modulo e si consegnano alla scadenza', async () => {
  await beginScheduling();
  put('timeline[0]', 'P2');
  const other = JSON.parse(localStorage.getItem('sim:sim-completo')!);
  localStorage.setItem('sim:sim-completo', JSON.stringify(other).replace('"P2"', '"P3"'));
  await act(async () => {
    window.dispatchEvent(new StorageEvent('storage', { key: 'sim:sim-completo', newValue: localStorage.getItem('sim:sim-completo') }));
  });
  expect(cell('timeline[0]').value).toBe('P3');
  await advance(151 * MIN);
  await screen.findByText('Da ripassare');
  expect(server.submits[0]!.scheduling!.timeline).toEqual(['P3']);
});

test('scheduling: la conferma dice quanti campi mancano; in bianco si consegna e risulta errato', async () => {
  await beginScheduling();
  fireEvent.click(button('Consegna'));
  expect(screen.getByRole('alertdialog').textContent).toMatch(/Scheduling: \d+ campi da compilare/);
  fireEvent.click(button('Consegna definitivamente'));
  await screen.findByRole('heading', { name: 'Da ripassare' });
  expect(server.submitted!.report.scheduling!.every((f) => !f.ok)).toBe(true);
  expect(screen.getAllByTestId('field-wrong')).toHaveLength(expected().length);
});

test('report dello scheduling: campi giusti e sbagliati, testo scritto, svolgimento; non modificabile', async () => {
  await beginScheduling();
  for (const f of expected()) put(f.field, f.expected);
  put('P1.completion', 'abc');
  await handOver();
  const section = screen.getByRole('heading', { name: /^Scheduling/ }).closest('section')!;
  const wrong = within(section).getAllByTestId('field-wrong');
  expect(wrong).toHaveLength(1);
  expect(within(section).getAllByTestId('field-ok')).toHaveLength(expected().length - 1);
  expect(wrong[0]!.textContent).toContain(expected().find((f) => f.field === 'P1.completion')!.expected);
  expect((cell('P1.completion') as HTMLInputElement).value).toBe('abc');
  expect(cell('P1.completion').closest('fieldset')!.disabled).toBe(true);
  expect(within(section).getByText('Diagramma di Gantt completo.')).toBeTruthy();
  expect(within(section).queryByRole('button', { name: 'Correggi' })).toBeNull();
});

test('prove senza scheduling, come quelle già salvate: nessuna scheda in più, stessa consegna, report senza sezione', async () => {
  await begin('Compito completo');
  expect(tabs()).not.toContain('Scheduling');
  await handOver();
  expect(Object.keys(server.submits[0]!).sort()).toEqual(['code', 'theory']);
  expect(screen.queryByRole('heading', { name: /Scheduling/ })).toBeNull();
});

// ---- prove vere, storico, ordine delle opzioni ----

const optionTexts = () => [...document.querySelectorAll('.question-card .option .rich-text')].map((e) => e.textContent);
const original = ['A', 'B', 'C', 'D'].flatMap((o) => [o]);
const inFileOrder = (ids: string[]) => ids.flatMap((id) => original.map((o) => `${o} ${id}`));

test('opzioni mescolate in prova: dopo il ricaricamento stesso ordine e risposta sulla stessa opzione; il report le mostra così', async () => {
  server.shuffled = true;
  const r = await begin('Prova in itinere');
  fireEvent.click(screen.getByRole('tab', { name: 'Teoria' }));
  const order = optionTexts();
  expect(order).not.toEqual(inFileOrder(['q11', 'q12', 'q13', 'q14']));
  const radios = () => screen.getAllByRole('radio') as HTMLInputElement[];
  fireEvent.click(radios()[0]!);
  const chosen = order[0]!;
  r.unmount();
  const again = open('/simulazione/sim-itinere');
  await screen.findByRole('timer');
  fireEvent.click(screen.getByRole('tab', { name: 'Teoria' }));
  expect(optionTexts()).toEqual(order);
  expect(radios().findIndex((i) => i.checked)).toBe(0);
  fireEvent.click(button('Consegna'));
  fireEvent.click(button('Consegna definitivamente'));
  await screen.findByText('Da ripassare');
  expect(server.submits[0]!.theory).toEqual({ q11: [['A', 'B', 'C', 'D'].indexOf(chosen.slice(0, 1))] });
  expect(optionTexts()).toEqual(order);
  again.unmount();
});

test('una prova di prima del cambiamento si apre com’era: ordine del file, in prova e nel report', async () => {
  await begin('Prova in itinere');
  fireEvent.click(screen.getByRole('tab', { name: 'Teoria' }));
  expect(optionTexts()).toEqual(inFileOrder(['q11', 'q12', 'q13', 'q14']));
  fireEvent.click(button('Consegna'));
  fireEvent.click(button('Consegna definitivamente'));
  await screen.findByText('Da ripassare');
  expect(optionTexts()).toEqual(inFileOrder(['q11', 'q12', 'q13', 'q14']));
  expect(screen.getByRole('link', { name: 'Ripassa gli errori' }).getAttribute('href')).toBe('/ripasso/sim-itinere');
});

test('storico: titolo, superati su totale, report e ripasso solo se c’è qualcosa da rifare', async () => {
  server.history = [
    { id: 'b', label: 'Terzo appello 2026', submittedAt: '2026-12-22T10:00:00.000Z', passed: 7, total: 12, ungraded: 0 },
    { id: 'a', label: 'Prova in itinere', submittedAt: '2026-12-20T10:00:00.000Z', passed: 6, total: 6, ungraded: 0 },
    { id: 'c', label: 'Compito completo', submittedAt: '2026-12-19T10:00:00.000Z', passed: 14, total: 14, ungraded: 1 },
  ];
  open('/simulazione');
  const section = (await screen.findByRole('heading', { name: 'Prove consegnate' })).closest('section')!;
  const rows = [...section.querySelectorAll('li')];
  expect(rows.map((li) => li.textContent)).toEqual([
    expect.stringMatching(/Terzo appello 2026.*7 su 12/), expect.stringMatching(/Prova in itinere.*6 su 6/),
    expect.stringMatching(/14 su 14, 1 non corretto/),
  ]);
  expect(rows[0]!.textContent).not.toContain('non corretto');
  expect(within(rows[2]!).getByRole('link', { name: 'Ripassa gli errori' })).toBeTruthy();
  expect(within(rows[0]!).getByRole('link', { name: /Terzo appello/ }).getAttribute('href')).toBe('/simulazione/b');
  expect(within(rows[0]!).getByRole('link', { name: 'Ripassa gli errori' }).getAttribute('href')).toBe('/ripasso/b');
  expect(within(rows[1]!).queryByRole('link', { name: 'Ripassa gli errori' })).toBeNull();
});

test('esami veri: parti della prova, quelle non ancora disponibili non partono; l’avvio chiede la prova, non la modalità', async () => {
  server.pastExams = [
    { key: 'finale-2026-06-11', missing: ['il monitor Java non è ancora disponibile'], followUp: false },
    { key: 'itinere-2026-04-29', missing: [], followUp: false },
    { key: 'secondo-appello-2026', missing: [], followUp: false },
    { key: 'terzo-appello-2026', missing: [], followUp: true },
  ];
  open('/simulazione');
  const section = (await screen.findByRole('heading', { name: 'Esami veri' })).closest('section')!;
  expect(section.textContent!.match(/L’ordine delle parti è quello dell’app, non quello del foglio d’esame/g)).toHaveLength(1);
  const card = (name: string) => within(section).getByRole('heading', { name }).parentElement!.textContent!;
  expect(card('Secondo appello 2026')).toMatch(/racconto di uno studente.*interrupt e POSIX.*due blocchi/);
  expect(card('Terzo appello 2026')).toContain('1 monitor Java, con domande su deadlock e posticipazione indefinita');
  expect(card('Terzo appello 2026')).not.toContain('racconto');
  const finale = within(section).getByRole('heading', { name: 'Prova finale 11/06/2026' }).parentElement!;
  expect(finale.textContent).not.toContain('deadlock');
  expect(finale.textContent).toMatch(/120 minuti.*1 script bash.*1 monitor Java.*1 domanda di teoria/);
  expect(finale.textContent).not.toMatch(/esercizio C/);
  expect(finale.textContent).toContain('Non disponibile: il monitor Java non è ancora disponibile');
  expect(button('Inizia: Prova finale 11/06/2026').disabled).toBe(true);
  const itinere = within(section).getByRole('heading', { name: 'Prova in itinere 29/04/2026' }).parentElement!;
  expect(itinere.textContent).toMatch(/80 minuti.*2 esercizi C.*1 domanda di teoria/);
  expect(itinere.textContent).not.toMatch(/monitor|script/);
  fireEvent.click(button('Inizia: Prova in itinere 29/04/2026'));
  expect((await screen.findByRole('timer')).textContent).toBe('80:00');
  expect(server.starts).toEqual([{ pastExam: 'itinere-2026-04-29' }]);
  expect(document.querySelector('.exam-bar strong')!.textContent).toBe('Prova in itinere 29/04/2026');
});

test('un C con thread fuori dalla modalità solo thread function non si chiama «processi»', async () => {
  await begin('Prova in itinere');
  server.view!.programs[0] = exercise('program', 't6', { family: 'pthread' });
  cleanup();
  open('/simulazione/sim-itinere');
  await screen.findByRole('timer');
  expect(tabs()).toEqual(['C — thread', 'C — thread function', 'Teoria']);
});

test('report con una parte non corretta e il resto giusto: il ripasso è proposto lo stesso', async () => {
  (await begin('Prova in itinere')).unmount();
  const report = makeReport(server.view!);
  Object.assign(report.code.programs[0]!, { outcome: 'error', infrastructure: true });
  report.byKind = [{ kind: 'program', passed: 1, total: 1 }, { kind: 'theory', passed: 4, total: 4 }];
  server.submitted = { report, submission: { code: { programs: {} }, theory: {} } };
  open('/simulazione/sim-itinere');
  expect(await screen.findByRole('link', { name: 'Ripassa gli errori' })).toBeTruthy();
});
