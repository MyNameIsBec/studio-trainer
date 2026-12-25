/** L'orale dentro l'app: elenco, allenamento, prova, bozze, tappa e Dashboard. */
import { act, cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { CalcCheck, CalcView, LessonView, OralCard, OralExam, OralOutcomeRequest, OralSummary, ProgressSummary, SubjectOverview } from '@so/shared';
import { App } from '../src/App.tsx';
import { memoryStorage } from './storage.ts';

const overview = (id: SubjectOverview['id'], oral: boolean): SubjectOverview =>
  ({ id, calc: false, ...(oral && { oral: true }), examDate: null, steps: { done: 0, total: 0 }, resume: null, started: false, questions: false, exercises: false, missing: [] });
const q = (id: string, chapter: number, o: Partial<OralSummary> = {}): OralSummary => ({ id, question: `Domanda ${id}?`, minutes: 3, chapter, status: 'mai', due: false, ...o });
const LIST = [q('o02-coulomb', 2), q('o03-gauss', 3, { status: 'da-ripetere', due: true }), q('o03-filo', 3, { status: 'bene' }), q('o08-rlc', 8, { outside: 'manca' })];
const card = (id: string): OralCard => ({
  points: [{ text: 'Enuncia la legge.', key: true }, { text: 'Dice le unità.' }, { text: 'Fa un esempio.' }],
  answer: [`Risposta modello di ${id}.`], followUps: [{ question: 'E se raddoppio?', answer: 'Un quarto.' }], mistake: 'Dimenticare il quadrato.',
  links: [{ chapter: Number(id.slice(1, 3)), sezione: `${Number(id.slice(1, 3))}.2`, title: 'La sezione' }],
  ...(id === 'o08-rlc' && { outside: 'manca' as const, worked: { note: 'Esercizi - Induttanza', section: 'Esercizio 7' }, noteError: 'La nota dice altro.' }),
});
const EXAM: OralExam = {
  exercise: { id: 'forza', title: 'Una forza', chapter: 5, study: ['5.3'], seed: 77 },
  questions: LIST.filter((x) => x.id !== 'o03-filo').map(({ id, question, minutes, chapter, outside }) => ({ id, question, minutes, chapter, outside })),
};
const calcView: CalcView = { id: 'forza', title: 'Una forza', chapter: 5, study: ['5.3'], seed: 77, text: 'Dati', parts: [{ id: 'f', label: 'Quota', needsUnit: false }] };
const lesson: LessonView = {
  chapter: 3, sezione: '3.2', sezioni: ['3.2'], title: 'Gauss', minutes: 3, link: 'obsidian://x', status: 'fatta', markdown: 'Testo', pretest: null, check: [], practice: [],
  oral: [
    { id: 'o03-gauss', question: 'Domanda o03-gauss?', minutes: 3, passed: false, after: null },
    { id: 'o03-filo', question: 'Domanda o03-filo?', minutes: 3, passed: true, after: { chapter: 3, sezione: '3.3' } },
  ],
  prev: null, next: '3.3', optional: false, nextOptional: false,
};
const summary: ProgressSummary = { byChapter: [], byKind: [{ kind: 'theory', attempts: 1, passed: 0 }], today: [], extraDue: [], mostFailed: [], noQuiz: true, oral: [{ id: 'o03-gauss', question: 'Domanda o03-gauss?', chapter: 3 }] };

configure({ asyncUtilTimeout: 4000 }); // con la macchina carica un secondo non basta

let sent: { id: string; body: OralOutcomeRequest }[];
let urls: string[];
let broken: boolean;
/** Se c'è, il server registra l'esito ma la risposta aspetta questa promessa. */
let hold: Promise<void> | null;
/** Il server registra l'esito, ma la conferma si perde. */
let lost: boolean;
let exam: OralExam;
beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('sessionStorage', memoryStorage());
  sent = []; urls = []; broken = false; hold = null; lost = false; exam = EXAM;
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    urls.push(url);
    const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status });
    if (broken) throw new TypeError('Failed to fetch');
    if (url === '/api/subjects') return json([overview('so', false), overview('statistica', false), overview('fisica', true)]);
    if (url === '/api/fisica/oral') return json(LIST);
    if (url === '/api/fisica/oral/exam') return json(exam);
    if (url.startsWith('/api/fisica/oral/next')) return json(LIST[url.includes('o03-gauss') ? 2 : 1]);
    const outcome = /^\/api\/fisica\/oral\/([^/]+)\/outcome$/.exec(url);
    if (outcome) {
      const body = JSON.parse(init!.body as string) as OralOutcomeRequest;
      // Come il server vero: lo stesso giro si registra una volta, e vale il primo invio.
      const first = sent.find((x) => x.body.run === body.run)?.body ?? body;
      sent.push({ id: outcome[1]!, body });
      if (hold) await hold;
      if (lost) throw new TypeError('Failed to fetch');
      return json({ passed: first.said.includes(0) && first.said.length > 1, nextInDays: first.said.includes(0) ? 3 : 1 });
    }
    const one = /^\/api\/fisica\/oral\/([^/]+?)(\/card)?$/.exec(url);
    if (one) return one[2] ? json(card(one[1]!)) : json(LIST.find((x) => x.id === one[1]) ?? { error: 'domanda non trovata' }, LIST.some((x) => x.id === one[1]) ? 200 : 404);
    if (url.startsWith('/api/fisica/calc/forza?')) return json(calcView);
    if (url.startsWith('/api/fisica/calc/lavoro?')) return json({ ...calcView, id: 'lavoro', title: 'Un lavoro', chapter: 2, study: ['2.4'], seed: 5 });
    if (url === '/api/fisica/calc/forza/check') return json({ status: 'corretta', passed: false, parts: [{ id: 'f', ok: false, message: 'No.', expected: '2' }], steps: ['passo'], source: { note: 'N', section: 'E' } } satisfies CalcCheck);
    if (url === '/api/fisica/study/3/3.2') return json(lesson);
    if (url === '/api/fisica/study') return json([]);
    if (url === '/api/fisica/progress/summary') return json(summary);
    throw new Error(`indirizzo inatteso: ${url}`);
  }));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); window.history.pushState(null, '', '/'); });
// Preact lascia un timer dopo l'ultimo disegno: deve scattare prima che la pagina finta sparisca.
afterAll(() => new Promise((done) => { setTimeout(done, 200); }));

const open = (url: string) => { cleanup(); window.history.pushState(null, '', url); render(<App />); };
const reload = () => open(window.location.pathname + window.location.search);
const here = () => window.location.pathname + window.location.search;
const href = (name: string | RegExp) => screen.getByRole('link', { name }).getAttribute('href');
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const notes = () => screen.getByRole('textbox', { name: /Scaletta/ }) as HTMLTextAreaElement;
const tick = (name: RegExp) => fireEvent.click(screen.getByRole('checkbox', { name }));
const DAY = 86_400_000;
const result = () => screen.findByRole('region', { name: 'Esito' });
const toCompare = async () => { click('Confronta'); await screen.findByText(/Risposta modello di/); };

test('menu: «Orale» solo dove ci sono le domande', async () => {
  open('/fisica/studia');
  await waitFor(() => expect(within(screen.getByRole('navigation')).getAllByRole('link').map((a) => a.textContent)).toEqual(['Studia', 'Teoria', 'Orale', 'Dashboard']));
  open('/statistica');
  await screen.findByRole('link', { name: 'Vai al percorso' });
  expect(within(screen.getByRole('navigation')).queryByRole('link', { name: 'Orale' })).toBeNull();
  open('/fisica');
  expect((await screen.findByRole('link', { name: 'Allenati all’orale' })).getAttribute('href')).toBe('/fisica/orale');
});

test('pagina Orale: dice che l’app non ascolta, spiega la regola, elenca le domande per capitolo', async () => {
  open('/fisica/orale');
  await screen.findByRole('link', { name: 'Domanda o02-coulomb?' });
  const page = document.body.textContent!;
  expect(page).toMatch(/non registra e non ascolta nulla/);
  expect(page).toMatch(/tutti i punti indispensabili e almeno metà degli altri/);
  expect(screen.getByRole('heading', { name: /Da ripetere oggi/ })).toBeTruthy();
  expect(page).toMatch(/Capitolo 3\. /);
  expect(screen.getByRole('link', { name: 'Domanda o08-rlc?' }).closest('li')!.textContent).toMatch(/non è nelle lezioni/);
  expect(href('Domanda o02-coulomb?')).toBe('/fisica/orale/o02-coulomb');
});

test('a caso, e poi un’altra dello stesso capitolo', async () => {
  open('/fisica/orale');
  fireEvent.click(await screen.findByRole('button', { name: 'Una domanda a caso dal capitolo 3' }));
  await screen.findByRole('heading', { level: 1, name: 'Domanda o03-gauss?' });
  expect(urls).toContain('/api/fisica/oral/next?chapter=3');
  expect(here()).toBe('/fisica/orale/o03-gauss?capitolo=3');
  await toCompare();
  tick(/Enuncia/); tick(/unità/);
  click('Registra l’esito');
  fireEvent.click(await screen.findByRole('button', { name: 'Un’altra domanda' }));
  await screen.findByRole('heading', { level: 1, name: 'Domanda o03-filo?' });
  expect(urls).toContain('/api/fisica/oral/next?chapter=3&not=o03-gauss');
  expect(notes().value).toBe('');
});

test('prima si risponde, poi si confronta, poi si registra', async () => {
  open('/fisica/orale/o02-coulomb');
  await screen.findByRole('heading', { level: 1, name: 'Domanda o02-coulomb?' });
  expect(screen.queryByText('Enuncia la legge.')).toBeNull();
  expect(urls).not.toContain('/api/fisica/oral/o02-coulomb/card');
  expect(document.body.textContent).toMatch(/non registra e non ascolta/);
  fireEvent.input(notes(), { target: { value: 'forza, distanza' } });
  await toCompare();
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Confronta la tua risposta' })));
  expect(screen.getByText('forza, distanza')).toBeTruthy();
  expect(screen.getByRole('checkbox', { name: /Enuncia la legge.*indispensabile/ })).toBeTruthy();
  expect(screen.getByText(/Dimenticare il quadrato/)).toBeTruthy();
  // L'approfondimento prima si prova.
  expect(screen.queryByText('Un quarto.')).toBeNull();
  click(/Scopri la risposta/);
  expect(screen.getByText('Un quarto.')).toBeTruthy();
  expect(sent).toEqual([]);

  tick(/unità/); tick(/esempio/);
  click('Registra l’esito');
  await screen.findByText(/Da ripetere/);
  expect(sent).toMatchObject([{ id: 'o02-coulomb', body: { said: [1, 2] } }]);
  const result = screen.getByRole('region', { name: 'Esito' });
  expect(result.textContent).toMatch(/domani/);
  expect(within(result).getByText('Enuncia la legge.')).toBeTruthy();
  expect(within(result).queryByText('Dice le unità.')).toBeNull();
  expect(within(result).getByRole('link', { name: /§2\.2/ }).getAttribute('href')).toBe('/fisica/studia/2/2.2?passo=leggi');
  expect(screen.getByRole('checkbox', { name: /Enuncia/ }).matches(':disabled')).toBe(true);
});

test('argomento che non è nelle lezioni: lo dice, rimanda all’esercizio svolto e avverte dell’errore della nota', async () => {
  open('/fisica/orale/o08-rlc');
  await screen.findByRole('heading', { level: 1 });
  expect(document.body.textContent).toMatch(/non è nelle lezioni/);
  await toCompare();
  expect(document.body.textContent).toMatch(/Esercizi - Induttanza.*Esercizio 7/);
  expect(screen.getByText(/La nota dice altro/)).toBeTruthy();
});

test('ricaricando restano scaletta, spunte, approfondimenti ed esito; non si registra due volte', async () => {
  open('/fisica/orale/o02-coulomb');
  await screen.findByRole('heading', { level: 1 });
  fireEvent.input(notes(), { target: { value: 'bozza' } });
  reload();
  await screen.findByRole('heading', { level: 1 });
  expect(notes().value).toBe('bozza');
  await toCompare();
  tick(/Enuncia/); tick(/unità/); click(/Scopri la risposta/);
  reload();
  expect(((await screen.findByRole('checkbox', { name: /Enuncia/ })) as HTMLInputElement).checked).toBe(true);
  expect(screen.getByText('Un quarto.')).toBeTruthy();
  click('Registra l’esito');
  await screen.findByRole('region', { name: 'Esito' });
  reload();
  expect((await screen.findByRole('region', { name: 'Esito' })).textContent).toMatch(/fra 3 giorni/);
  expect(screen.queryByRole('button', { name: 'Registra l’esito' })).toBeNull();
  expect(sent).toHaveLength(1);
  fireEvent.click(await screen.findByRole('button', { name: 'Rispondi di nuovo' }));
  await waitFor(() => expect(notes().value).toBe(''));
});

test('il server non risponde: l’esito non si perde e il secondo invio è lo stesso giro', async () => {
  open('/fisica/orale/o02-coulomb');
  await screen.findByRole('heading', { level: 1 });
  await toCompare();
  tick(/Enuncia/); tick(/unità/);
  broken = true;
  click('Registra l’esito');
  expect((await screen.findByRole('alert')).textContent).toMatch(/server non risponde/);
  broken = false;
  click('Registra l’esito');
  await screen.findByRole('region', { name: 'Esito' });
  expect(sent).toHaveLength(1);
  expect(sent[0]!.body.run).toMatch(/.{8,}/);
});

test('il cronometro informa, non interrompe, e si ferma al confronto', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  open('/fisica/orale/o02-coulomb');
  await screen.findByRole('heading', { level: 1 });
  await waitFor(() => expect(screen.getByRole('timer').textContent).toMatch(/^0:0[1-9]$/));
  vi.advanceTimersByTime(200_000);
  await waitFor(() => expect(screen.getByRole('timer').textContent).toMatch(/^3:2\d/));
  expect(document.body.textContent).toMatch(/tempo indicativo: 3 min/i);
  expect(notes().disabled).toBe(false);
  reload();
  await screen.findByRole('heading', { level: 1 });
  expect(screen.getByRole('timer').textContent).toMatch(/^3:2\d/);
  await toCompare();
  const stopped = screen.getByRole('timer').textContent;
  vi.advanceTimersByTime(60_000);
  expect(screen.getByRole('timer').textContent).toBe(stopped);
  click('Registra l’esito');
  await result();
  expect(sent[0]!.body.durationMs).toBeGreaterThan(195_000);
});

test('riaperta il giorno dopo per il ripasso: si ricomincia, anche col tempo', async () => {
  localStorage.setItem('fisica:orale:o02-coulomb', JSON.stringify({
    run: 'ieri', text: 'vecchia', elapsedMs: 200_000, said: [1], open: [0], card: card('o02-coulomb'), outcome: { passed: false, nextInDays: 1 }, day: new Date(Date.now() - 86_400_000).toDateString(),
  }));
  open('/fisica/orale/o02-coulomb');
  await screen.findByRole('heading', { level: 1 });
  await waitFor(() => expect(notes().value).toBe(''));
  expect(screen.getByRole('timer').textContent).toMatch(/^0:0\d$/);
  expect(screen.queryByRole('region', { name: 'Esito' })).toBeNull();
  await toCompare();
  click('Registra l’esito');
  await result();
  expect(sent).toHaveLength(1);
  expect(sent[0]!.body.durationMs).toBeLessThan(10_000);
  expect(sent[0]!.body.run).not.toBe('ieri');
});

const uncovered = (id: string, day?: string) => localStorage.setItem(`fisica:orale:${id}`, JSON.stringify({ run: 'vecchio-giro', text: 'vecchia', elapsedMs: 60_000, said: [1], open: [], card: card(id), ...(day && { day }) }));

test('risposta scoperta ieri e mai registrata: riaprendo si risponde da capo, senza vederla', async () => {
  uncovered('o02-coulomb', new Date(Date.now() - DAY).toDateString());
  open('/fisica/orale');
  expect((await screen.findByRole('link', { name: 'Domanda o02-coulomb?' })).closest('li')!.textContent).not.toMatch(/a metà/);
  open('/fisica/orale/o02-coulomb');
  await screen.findByRole('heading', { level: 1 });
  expect(screen.queryByText(/Risposta modello di/)).toBeNull();
  expect(notes().value).toBe('');
});

test('risposta scoperta oggi: ricaricando resta, e porta il giorno del confronto', async () => {
  open('/fisica/orale/o02-coulomb');
  await screen.findByRole('heading', { level: 1 });
  await toCompare();
  expect(JSON.parse(localStorage.getItem('fisica:orale:o02-coulomb')!).day).toBe(new Date().toDateString());
  open('/fisica/orale');
  expect((await screen.findByRole('link', { name: 'Domanda o02-coulomb?' })).closest('li')!.textContent).toMatch(/a metà/);
  open('/fisica/orale/o02-coulomb');
  expect(await screen.findByText(/Risposta modello di/)).toBeTruthy();
});

test('una domanda che arriva a caso, o dopo un’altra, non mostra la risposta già scoperta oggi', async () => {
  uncovered('o03-gauss', new Date().toDateString());
  uncovered('o03-filo', new Date().toDateString());
  open('/fisica/orale');
  fireEvent.click(await screen.findByRole('button', { name: 'Una domanda a caso' }));
  await screen.findByRole('heading', { level: 1, name: 'Domanda o03-gauss?' });
  expect(screen.queryByText(/Risposta modello di/)).toBeNull();
  await toCompare();
  click('Registra l’esito');
  fireEvent.click(await screen.findByRole('button', { name: 'Un’altra domanda' }));
  await screen.findByRole('heading', { level: 1, name: 'Domanda o03-filo?' });
  expect(screen.queryByText(/Risposta modello di/)).toBeNull();
});

test('«Rispondi di nuovo» c’è appena la risposta è scoperta, senza registrare', async () => {
  open('/fisica/orale/o02-coulomb');
  await screen.findByRole('heading', { level: 1 });
  expect(screen.queryByRole('button', { name: 'Rispondi di nuovo' })).toBeNull();
  await toCompare();
  expect(screen.queryByRole('button', { name: 'Un’altra domanda' })).toBeNull();
  click('Rispondi di nuovo');
  await waitFor(() => expect(notes().value).toBe(''));
  expect(screen.queryByText(/Risposta modello di/)).toBeNull();
  expect(sent).toEqual([]);
});

const sending = async () => {
  let release = () => {};
  hold = new Promise((done) => { release = done; });
  open('/fisica/orale/o02-coulomb');
  await screen.findByRole('heading', { level: 1 });
  await toCompare();
  tick(/Enuncia/); tick(/unità/);
  click('Registra l’esito');
  await waitFor(() => expect(sent).toHaveLength(1));
  return release;
};

test('chi esce e rientra durante l’invio vede l’esito registrato', async () => {
  const release = await sending();
  open('/fisica/orale/o02-coulomb');
  await screen.findByRole('checkbox', { name: /Enuncia/ });
  release();
  expect((await result()).textContent).toMatch(/Va bene.*Indispensabili: 1 su 1\. Altri punti: 1 su 2/s);
  expect(sent).toHaveLength(1);
  expect(JSON.parse(localStorage.getItem('fisica:orale:o02-coulomb')!).outcome.passed).toBe(true);
});

test('chi ricomincia durante l’invio non si ritrova l’esito del giro prima', async () => {
  const release = await sending();
  click('Rispondi di nuovo');
  await waitFor(() => expect(notes().value).toBe(''));
  fireEvent.input(notes(), { target: { value: 'nuovo giro' } });
  await act(async () => { release(); await hold; await new Promise((done) => { setTimeout(done, 20); }); });
  expect(screen.queryByRole('region', { name: 'Esito' })).toBeNull();
  expect(notes().value).toBe('nuovo giro');
  expect(JSON.parse(localStorage.getItem('fisica:orale:o02-coulomb')!)).toMatchObject({ text: 'nuovo giro' });
  expect(JSON.parse(localStorage.getItem('fisica:orale:o02-coulomb')!).outcome).toBeUndefined();
});

test('conferma persa: le spunte restano quelle inviate, così l’esito non le contraddice', async () => {
  open('/fisica/orale/o02-coulomb');
  await screen.findByRole('heading', { level: 1 });
  await toCompare();
  tick(/unità/);
  lost = true;
  click('Registra l’esito');
  await screen.findByRole('alert');
  lost = false;
  reload();
  expect((await screen.findByRole('checkbox', { name: /Enuncia/ })).matches(':disabled')).toBe(true);
  expect(document.body.textContent).toMatch(/spunte.*non si cambiano/);
  click('Registra l’esito');
  expect((await result()).textContent).toMatch(/Da ripetere.*Indispensabili: 0 su 1/s);
  expect(sent.map((s) => s.body.said)).toEqual([[1], [1]]);
});

test('due spunte nello stesso istante restano tutte e due', async () => {
  open('/fisica/orale/o02-coulomb');
  await screen.findByRole('heading', { level: 1 });
  await toCompare();
  const [a, b] = [/Enuncia/, /esempio/].map((name) => screen.getByRole('checkbox', { name }) as HTMLInputElement);
  await act(() => { a!.click(); b!.click(); });
  expect(JSON.parse(localStorage.getItem('fisica:orale:o02-coulomb')!).said).toEqual([0, 2]);
});

test('una spunta e «Registra l’esito» nello stesso istante: si invia anche la spunta', async () => {
  open('/fisica/orale/o02-coulomb');
  await screen.findByRole('heading', { level: 1 });
  await toCompare();
  const [box, send] = [screen.getByRole('checkbox', { name: /Enuncia/ }), screen.getByRole('button', { name: 'Registra l’esito' })];
  await act(() => { box.click(); send.click(); });
  await result();
  expect(sent[0]!.body.said).toEqual([0]);
});

test('le formule dei punti da spuntare hanno un nome che si legge', async () => {
  localStorage.setItem('fisica:orale:o02-coulomb', JSON.stringify({
    run: 'giro-uno', text: '', elapsedMs: 0, said: [], open: [], day: new Date().toDateString(),
    card: { ...card('o02-coulomb'), points: [{ text: 'Arriva a $\\dfrac{1}{2}B$.', key: true }, { text: 'Altro.' }], answer: ['Qui $\\frac{a}{b}$.'] },
  }));
  open('/fisica/orale/o02-coulomb');
  expect(await screen.findByRole('checkbox', { name: /Arriva a frazione 1 fratto 2, fine frazione B\s*\..*indispensabile/ })).toBeTruthy();
  // Fuori dalle caselle resta il MathML, da esplorare.
  await waitFor(() => expect(document.querySelector('.oral-answer math')).toBeTruthy());
  expect(document.querySelector('.oral-answer math')!.closest('[aria-hidden]')).toBeNull();
});

test('dalla tappa: «Prova a dirlo», con le domande più avanti a parte, e ritorno', async () => {
  open('/fisica/studia/3/3.2?passo=pratica');
  await screen.findByRole('heading', { name: 'Prova a dirlo' });
  expect(href('Rispondi ora')).toBe('/fisica/orale/o03-gauss?tappa=3%2F3.2');
  expect(screen.getByText(/più avanti/)).toBeTruthy();
  expect(screen.getByText('Metti in pratica')).toBeTruthy();
  fireEvent.click(screen.getByRole('link', { name: 'Rispondi ora' }));
  await screen.findByRole('heading', { level: 1, name: 'Domanda o03-gauss?' });
  expect(href(/Torna alla tappa/)).toBe('/fisica/studia/3/3.2?passo=pratica');
});

test('Dashboard: le domande d’orale da ripetere', async () => {
  open('/fisica/dashboard');
  expect((await screen.findByRole('link', { name: 'Domanda o03-gauss?' })).getAttribute('href')).toBe('/fisica/orale/o03-gauss');
  expect(document.body.textContent).not.toMatch(/Niente in sospeso/);
});

const answerOne = async (id: string, said: RegExp[]) => {
  await screen.findByRole('heading', { level: 2, name: `Domanda ${id}?` });
  await toCompare();
  said.forEach(tick);
  click('Registra l’esito');
  await screen.findByRole('region', { name: 'Esito' });
};

test('prova: esercizio e tre domande, poi il riepilogo con ciò che è mancato e dove rivederlo', async () => {
  open('/fisica/orale/prova');
  fireEvent.click(await screen.findByRole('button', { name: 'Comincia la prova' }));
  fireEvent.input(await screen.findByRole('textbox', { name: 'Quota' }), { target: { value: '7' } });
  expect(screen.queryByRole('button', { name: 'Nuovi dati' })).toBeNull();
  click('Correggi');
  await screen.findByText(/0 risultati giusti su 1/);
  fireEvent.click(await screen.findByRole('button', { name: 'Avanti: prima domanda' }));
  await answerOne('o02-coulomb', [/Enuncia/, /unità/, /esempio/]);
  fireEvent.click(await screen.findByRole('button', { name: 'Avanti: seconda domanda' }));
  await answerOne('o03-gauss', [/unità/]);

  // Si esce e si torna: la prova è dov'era, senza chiederne un'altra al server.
  open('/fisica/orale');
  expect((await screen.findByRole('link', { name: 'Riprendi la prova' })).getAttribute('href')).toBe('/fisica/orale/prova');
  open('/fisica/orale/prova');
  await screen.findByRole('region', { name: 'Esito' });
  expect(urls.filter((u) => u === '/api/fisica/oral/exam')).toHaveLength(1);
  fireEvent.click(await screen.findByRole('button', { name: 'Avanti: terza domanda' }));
  await screen.findByRole('heading', { level: 2, name: 'Domanda o08-rlc?' });
  click('Salta e concludi');

  await screen.findByRole('heading', { level: 1, name: 'Com’è andata la prova' });
  const text = document.querySelector('main')!.textContent!;
  expect(text).toMatch(/Una forza.*non superato/s);
  expect(text).toMatch(/Domanda o08-rlc\?.*non hai risposto/s);
  expect(screen.getByText('Fa un esempio.')).toBeTruthy(); // mancato alla seconda
  const review = within(screen.getByRole('region', { name: 'Da rivedere' })).getAllByRole('link').map((a) => a.getAttribute('href'));
  expect(review).toEqual(['/fisica/studia/5/5.3?passo=leggi', '/fisica/studia/3/3.2?passo=leggi']);
  expect(sent.map((s) => s.id)).toEqual(['o02-coulomb', 'o03-gauss']);
  // Lo stesso giro per tutta la prova: così il piano di oggi la riconosce.
  expect(sent[0]!.body.exam).toMatch(/.{8,}/);
  expect(sent[1]!.body.exam).toBe(sent[0]!.body.exam);

  click('Nuova prova');
  await screen.findByRole('textbox', { name: 'Quota' });
  expect(urls.filter((u) => u === '/api/fisica/oral/exam')).toHaveLength(2);
});

test('la prova non tocca le bozze dell’allenamento', async () => {
  open('/fisica/orale/o02-coulomb');
  await screen.findByRole('heading', { level: 1 });
  fireEvent.input(notes(), { target: { value: 'allenamento' } });
  open('/fisica/orale/prova');
  fireEvent.click(await screen.findByRole('button', { name: 'Comincia la prova' }));
  await screen.findByRole('textbox', { name: 'Quota' });
  click('Salta: prima domanda');
  await screen.findByRole('heading', { level: 2, name: 'Domanda o02-coulomb?' });
  expect(notes().value).toBe('');
});

const OTHER: OralExam = { exercise: { id: 'lavoro', title: 'Un lavoro', chapter: 2, study: ['2.4'], seed: 5 }, questions: EXAM.questions };
const beginExam = async () => {
  open('/fisica/orale/prova');
  fireEvent.click(await screen.findByRole('button', { name: 'Comincia la prova' }));
  await screen.findByRole('textbox', { name: 'Quota' });
};
/** Un'altra scheda comincia una prova nuova. */
const fromOtherTab = (at: number) => act(() => {
  const key = 'fisica:orale:prova';
  const newValue = JSON.stringify({ run: 'altra-scheda', exam: OTHER, at, exerciseMs: 0, finished: false });
  localStorage.setItem(key, newValue);
  window.dispatchEvent(new StorageEvent('storage', { key, newValue }));
});

test('prova ricominciata in un’altra scheda: cambia anche l’esercizio', async () => {
  await beginExam();
  await fromOtherTab(0);
  await screen.findByRole('heading', { level: 2, name: 'Esercizio: Un lavoro' });
  expect(JSON.parse(localStorage.getItem('fisica:orale:prova')!).run).toBe('altra-scheda');
});

test('prova ricominciata in un’altra scheda: la stessa domanda riparte da capo', async () => {
  await beginExam();
  click('Salta: prima domanda');
  await screen.findByRole('heading', { level: 2, name: 'Domanda o02-coulomb?' });
  fireEvent.input(notes(), { target: { value: 'prova di prima' } });
  await fromOtherTab(1);
  await waitFor(() => expect(notes().value).toBe(''));
  fireEvent.input(notes(), { target: { value: 'prova nuova' } });
  expect(JSON.parse(localStorage.getItem('fisica:orale:prova:altra-scheda:o02-coulomb')!).text).toBe('prova nuova');
});

test('si può abbandonare la prova in corso e cominciarne un’altra, dopo conferma', async () => {
  await beginExam();
  click('Salta: prima domanda');
  await screen.findByRole('heading', { level: 2, name: 'Domanda o02-coulomb?' });
  fireEvent.input(notes(), { target: { value: 'da buttare' } });
  click('Abbandona e comincia una nuova prova');
  expect(screen.getByRole('alertdialog').textContent).toMatch(/esiti già registrati restano/);
  click('Continua questa prova');
  expect(notes().value).toBe('da buttare');
  exam = OTHER;
  click('Abbandona e comincia una nuova prova');
  click('Sì, comincia una nuova prova');
  await screen.findByRole('heading', { level: 2, name: 'Esercizio: Un lavoro' });
  await waitFor(() => expect(JSON.parse(localStorage.getItem('fisica:orale:prova')!).exam.exercise.id).toBe('lavoro'));
  expect(Object.keys(Object.fromEntries(Array.from({ length: localStorage.length }, (_, i) => [localStorage.key(i), 1]))).filter((k) => k.endsWith(':o02-coulomb'))).toEqual([]);
});

test('riepilogo riaperto giorni dopo: dice il giorno dell’esito, non «domani»', async () => {
  const day = new Date(Date.now() - 5 * DAY);
  const [question] = EXAM.questions;
  localStorage.setItem('fisica:orale:prova', JSON.stringify({ run: 'vecchia', exam: { exercise: null, questions: [question] }, at: 0, exerciseMs: 0, finished: true }));
  const draft = { run: 'a-b-c-d', text: '', elapsedMs: 1000, said: [1], open: [], card: card('o02-coulomb'), outcome: { passed: false, nextInDays: 1 } };
  localStorage.setItem('fisica:orale:prova:vecchia:o02-coulomb', JSON.stringify({ ...draft, day: day.toDateString() }));
  open('/fisica/orale/prova');
  await screen.findByRole('heading', { level: 1, name: 'Com’è andata la prova' });
  expect(document.querySelector('main')!.textContent).not.toMatch(/domani/);
  expect(document.querySelector('main')!.textContent).toContain(`Esito del ${day.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}`);
  localStorage.setItem('fisica:orale:prova:vecchia:o02-coulomb', JSON.stringify({ ...draft, day: new Date().toDateString() }));
  reload();
  await screen.findByRole('heading', { level: 1, name: 'Com’è andata la prova' });
  expect(document.querySelector('main')!.textContent).toMatch(/torna domani nel ripasso/);
});

test('prova ripresa giorni dopo: la risposta già scoperta e non registrata non è in vista, l’esito registrato resta', async () => {
  const day = new Date(Date.now() - 2 * DAY).toDateString();
  localStorage.setItem('fisica:orale:prova', JSON.stringify({ run: 'vecchia', exam: { ...EXAM, exercise: null }, at: 0, exerciseMs: 0, finished: false }));
  const draft = { run: 'a-b-c-d', text: '', elapsedMs: 1000, said: [1], open: [], day };
  localStorage.setItem('fisica:orale:prova:vecchia:o02-coulomb', JSON.stringify({ ...draft, card: card('o02-coulomb'), outcome: { passed: false, nextInDays: 1 } }));
  localStorage.setItem('fisica:orale:prova:vecchia:o03-gauss', JSON.stringify({ ...draft, card: card('o03-gauss') }));
  open('/fisica/orale/prova');
  expect((await result()).textContent).toMatch(/Esito del/);
  click('Avanti: seconda domanda');
  await screen.findByRole('heading', { level: 2, name: 'Domanda o03-gauss?' });
  expect(screen.queryByText(/Risposta modello di/)).toBeNull();
});

/** L'inizio della prova: in cima, con il focus sul titolo dell'esercizio. */
const atStart = async (scroll: ReturnType<typeof vi.fn>, name: string) => {
  const title = await screen.findByRole('heading', { level: 2, name });
  await waitFor(() => expect(document.activeElement).toBe(title));
  expect(title.hasAttribute('data-inizio')).toBe(true);
  expect(scroll.mock.contexts).toContain(document.documentElement);
};

test('prova nuova, dopo aver abbandonato o dal riepilogo: si riparte dall’alto, sul titolo', async () => {
  const scroll = vi.fn();
  await beginExam();
  Element.prototype.scrollIntoView = scroll;
  exam = OTHER;
  click('Abbandona e comincia una nuova prova');
  click('Sì, comincia una nuova prova');
  await atStart(scroll, 'Esercizio: Un lavoro');

  localStorage.setItem('fisica:orale:prova', JSON.stringify({ run: 'finita', exam: OTHER, at: 0, exerciseMs: 0, finished: true }));
  open('/fisica/orale/prova');
  await screen.findByRole('heading', { level: 1, name: 'Com’è andata la prova' });
  scroll.mockClear();
  exam = EXAM;
  click('Nuova prova');
  await atStart(scroll, 'Esercizio: Una forza');
});

test('stessa domanda ricominciata in un’altra scheda: ripartono cronometro e pulsanti', async () => {
  const key = 'fisica:orale:o02-coulomb';
  localStorage.setItem(key, JSON.stringify({ run: 'primo-giro', text: '', elapsedMs: 200_000, said: [0], open: [], card: card('o02-coulomb'), day: new Date().toDateString(), outcome: { passed: false, nextInDays: 1 } }));
  open('/fisica/orale/o02-coulomb');
  await result();
  expect(await screen.findByRole('button', { name: 'Un’altra domanda' })).toBeTruthy();
  await act(() => {
    const newValue = JSON.stringify({ run: 'altra-scheda', text: 'di là', elapsedMs: 0, said: [], open: [] });
    localStorage.setItem(key, newValue);
    window.dispatchEvent(new StorageEvent('storage', { key, newValue }));
  });
  await waitFor(() => expect(notes().value).toBe('di là'));
  expect(screen.getByRole('timer').textContent).toMatch(/^0:0\d$/);
  expect(screen.queryByRole('button', { name: 'Rispondi di nuovo' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Un’altra domanda' })).toBeNull();
  await toCompare();
  expect(JSON.parse(localStorage.getItem(key)!)).toMatchObject({ run: 'altra-scheda' });
  expect(JSON.parse(localStorage.getItem(key)!).elapsedMs).toBeLessThan(10_000);
});

test('ricominciata mentre l’altra scheda conta: il suo tempo non passa al giro nuovo', async () => {
  const key = 'fisica:orale:o02-coulomb';
  localStorage.setItem(key, JSON.stringify({ run: 'primo-giro', text: 'a metà', elapsedMs: 200_000, said: [], open: [] }));
  open('/fisica/orale/o02-coulomb');
  await waitFor(() => expect(screen.getByRole('timer').textContent).toMatch(/^3:2[1-9]/)); // conta, quindi ascolta già l'altra scheda
  await act(() => {
    const newValue = JSON.stringify({ run: 'altra-scheda', text: '', elapsedMs: 0, said: [], open: [] });
    localStorage.setItem(key, newValue);
    window.dispatchEvent(new StorageEvent('storage', { key, newValue }));
  });
  await waitFor(() => expect(screen.getByRole('timer').textContent).toMatch(/^0:0\d$/));
  expect(JSON.parse(localStorage.getItem(key)!).elapsedMs).toBeLessThan(10_000);
});

test('«Rispondi di nuovo» si salva subito: l’altra scheda lo viene a sapere', async () => {
  open('/fisica/orale/o02-coulomb');
  await screen.findByRole('heading', { level: 1 });
  await toCompare();
  const { run } = JSON.parse(localStorage.getItem('fisica:orale:o02-coulomb')!);
  click('Rispondi di nuovo');
  const now = JSON.parse(localStorage.getItem('fisica:orale:o02-coulomb') ?? 'null');
  expect(now?.run).toMatch(/.{8,}/);
  expect(now.run).not.toBe(run);
  expect(now.card).toBeUndefined();
});
