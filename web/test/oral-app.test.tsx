/** L'orale dentro l'app: elenco, allenamento, prova, bozze, tappa e Dashboard. */
import { cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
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
beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('sessionStorage', memoryStorage());
  sent = []; urls = []; broken = false;
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    urls.push(url);
    const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status });
    if (broken) throw new TypeError('Failed to fetch');
    if (url === '/api/subjects') return json([overview('so', false), overview('statistica', false), overview('fisica', true)]);
    if (url === '/api/fisica/oral') return json(LIST);
    if (url === '/api/fisica/oral/exam') return json(EXAM);
    if (url.startsWith('/api/fisica/oral/next')) return json(LIST[url.includes('o03-gauss') ? 2 : 1]);
    const outcome = /^\/api\/fisica\/oral\/([^/]+)\/outcome$/.exec(url);
    if (outcome) {
      const body = JSON.parse(init!.body as string) as OralOutcomeRequest;
      sent.push({ id: outcome[1]!, body });
      return json({ passed: body.said.includes(0) && body.said.length > 1, nextInDays: body.said.includes(0) ? 3 : 1 });
    }
    const one = /^\/api\/fisica\/oral\/([^/]+?)(\/card)?$/.exec(url);
    if (one) return one[2] ? json(card(one[1]!)) : json(LIST.find((x) => x.id === one[1]) ?? { error: 'domanda non trovata' }, LIST.some((x) => x.id === one[1]) ? 200 : 404);
    if (url.startsWith('/api/fisica/calc/forza?')) return json(calcView);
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
  expect(document.activeElement?.textContent).toMatch(/Confronta/);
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
  await waitFor(() => expect(screen.getByRole('timer').textContent).toBe('0:01'), { timeout: 3000 });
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
  await waitFor(() => expect(sent[0]!.body.durationMs).toBeGreaterThan(195_000));
});

test('riaperta il giorno dopo per il ripasso: si ricomincia, anche col tempo', async () => {
  localStorage.setItem('fisica:orale:o02-coulomb', JSON.stringify({
    run: 'ieri', text: 'vecchia', elapsedMs: 200_000, said: [1], open: [0], card: card('o02-coulomb'), outcome: { passed: false, nextInDays: 1 }, day: new Date(Date.now() - 86_400_000).toDateString(),
  }));
  open('/fisica/orale/o02-coulomb');
  await screen.findByRole('heading', { level: 1 });
  await waitFor(() => expect(notes().value).toBe(''));
  expect(screen.getByRole('timer').textContent).toBe('0:00');
  expect(screen.queryByRole('region', { name: 'Esito' })).toBeNull();
  await toCompare();
  click('Registra l’esito');
  await waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]!.body.durationMs).toBeLessThan(10_000);
  expect(sent[0]!.body.run).not.toBe('ieri');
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
