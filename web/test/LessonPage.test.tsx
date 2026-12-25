import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { SUBJECTS, type ChapterPath, type LessonView, type PathStep, type PracticeItem, type SectionRef, type TheoryQuestionView } from '@so/shared';
import { App } from '../src/App.tsx';
import { LessonPage } from '../src/pages/LessonPage.tsx';
import { StudyIndexPage } from '../src/pages/StudyIndexPage.tsx';
import { SubjectProvider } from '../src/subject.ts';
import { memoryStorage } from './storage.ts';

const q = (id: string): TheoryQuestionView => ({
  id, chapter: 7, type: 'mcq', sezione: '7.5.3', stem: `Domanda ${id}`, options: ['uno', 'due', 'tre', 'quattro'], multiple: false, extra: false,
});
const exercise = (id: string, passed = false, after: SectionRef | null = null): PracticeItem => ({ id, kind: 'script', title: `Esercizio ${id}`, chapter: 12, family: 'bash', passed, after });
const RIGHT = 1;

let view: LessonView;
let calls: { url: string; body: Record<string, unknown> | null }[];
const json = (b: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(b), { status }));
const posts = (part: string) => calls.filter((c) => c.body && c.url.includes(part)).map((c) => c.body);

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  view = {
    chapter: 7, sezione: '7.5.3', sezioni: ['7.5', '7.5.3'], title: 'Strategia · Belady', minutes: 3, link: 'obsidian://x', status: 'da-fare',
    markdown: '## 7.5 Strategia\n\nIntro.\n\n### 7.5.3 Belady\n\nCon **FIFO** i fault crescono.',
    pretest: q('q1'), check: [q('q1'), q('q2')], practice: [exercise('a'), exercise('b', true)], prev: '7.4', next: '7.6', optional: false, nextOptional: false,
  };
  calls = [];
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('sessionStorage', memoryStorage());
  window.history.replaceState(null, '', '/studia/7/7.5.3');
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null;
    calls.push({ url, body });
    if (url.endsWith('/pretest')) return json({ correct: (body!.selected as number[])[0] === RIGHT });
    if (url.endsWith('/status')) return json({ status: body!.status });
    if (url.endsWith('/api/theory/answer')) {
      return json({
        questionId: body!.questionId, correct: (body!.selected as number[])[0] === RIGHT, correctIndices: [RIGHT],
        spiegazione: `Perché ${String(body!.questionId)}.`, sezione: '7.5.3', link: 'obsidian://x', box: 1,
      });
    }
    return json(view);
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const button = (name: string | RegExp) => screen.findByRole('button', { name });
const answer = async (option: string) => {
  fireEvent.click(await screen.findByRole('radio', { name: new RegExp(option) }));
  fireEvent.click(await button('Conferma'));
};
const open = (passo?: string) => render(<LessonPage chapter="7" sezione="7.5.3" passo={passo} />);
const toCheck = async () => { open('leggi'); fireEvent.click(await button('Passa alla verifica')); };

test('prova prima: l’errore è normale, la risposta giusta non si vede, nulla va in Leitner', async () => {
  const { container } = open();
  expect(await screen.findByRole('heading', { name: 'Strategia · Belady' })).toBeTruthy();
  expect(container.textContent).not.toContain('fault crescono');
  await answer('tre');
  expect(await screen.findByText(/Cercala nel testo/)).toBeTruthy();
  expect(container.textContent).not.toMatch(/risposta corretta/);
  expect(posts('/pretest')).toEqual([{ questionId: 'q1', selected: [2] }]);
  expect(posts('/answer')).toEqual([]);
  const next = await button('Leggi il testo');
  await waitFor(() => expect(document.activeElement).toBe(next));
  fireEvent.click(next);
  expect(await screen.findByText(/i fault crescono/)).toBeTruthy();
  // la domanda resta in vista mentre si legge
  expect(screen.getByText(/Mentre leggi, cerca/).parentElement!.textContent).toContain('Domanda q1');
});

test('percorso intero: verifica con lo stesso invio del quiz, poi tappa fatta ed esercizi', async () => {
  open();
  fireEvent.click(await button('Salta e leggi'));
  fireEvent.click(await button('Passa alla verifica'));
  expect(await screen.findByText('Domanda 1 di 2')).toBeTruthy();
  await answer('due');
  expect(posts('/status')).toEqual([{ status: 'iniziata' }]);
  fireEvent.click(await button('Avanti'));
  await answer('due');
  expect(await screen.findByText('Perché q2.')).toBeTruthy();
  expect(posts('/answer')).toEqual([{ questionId: 'q1', selected: [1] }, { questionId: 'q2', selected: [1] }]);
  // salvata alla risposta, non al clic dopo: chi chiude qui non perde la tappa
  await waitFor(() => expect(posts('/status').at(-1)).toEqual({ status: 'fatta' }));
  fireEvent.click(await button('Concludi'));
  expect(await screen.findByText(/2 su 2 alla prima/)).toBeTruthy();
  const now = screen.getByRole('link', { name: 'Fai ora' });
  expect(now.getAttribute('href')).toBe('/script/a?tappa=7%2F7.5.3');
  await waitFor(() => expect(document.activeElement).toBe(now)); // Invio fa l'esercizio, non lo salta
  expect(screen.getByRole('link', { name: /Più tardi/ }).getAttribute('href')).toBe('/studia/7/7.6');
  expect(screen.getByText('già superato')).toBeTruthy();
});

test('"Rifai la tappa" ricarica le domande e riparte dalla prova iniziale', async () => {
  view = { ...view, check: [q('q1')], practice: [] };
  await toCheck();
  await answer('due');
  fireEvent.click(await button('Concludi'));
  view = { ...view, pretest: q('q3'), check: [q('q3')], status: 'fatta' };
  fireEvent.click(await button('Rifai la tappa'));
  expect(await screen.findByText('Domanda q3')).toBeTruthy();
  expect(await button('Salta e leggi')).toBeTruthy();
  expect(location.pathname + location.search).toBe('/studia/7/7.5.3'); // ricaricando si resta all'inizio
  expect(screen.getByText(/già fatta/)).toBeTruthy();
});

test('errore: la domanda torna una volta sola in fondo, senza un nuovo tentativo', async () => {
  await toCheck();
  await answer('tre');
  expect(await screen.findByText('Perché q1.')).toBeTruthy();
  fireEvent.click(await button('Avanti'));
  await answer('due');
  expect(posts('/status').some((s) => s!.status === 'fatta')).toBe(false);
  fireEvent.click(await button('Avanti'));
  expect(await screen.findByText(/Di nuovo: l’avevi sbagliata/)).toBeTruthy();
  await answer('quattro'); // sbagliata ancora: non torna una terza volta
  expect(await screen.findByText('Risposta sbagliata')).toBeTruthy();
  fireEvent.click(await button('Concludi'));
  expect(await screen.findByText(/1 su 2 alla prima/)).toBeTruthy();
  expect(posts('/answer')).toHaveLength(2);
  expect(posts('/status').at(-1)).toEqual({ status: 'fatta' });
});

test('"Rileggi il passaggio" apre il testo in chiaro e torna alla stessa domanda', async () => {
  await toCheck();
  await answer('tre');
  fireEvent.click(await button('Rileggi il passaggio'));
  expect(await button('Torna alla verifica')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Termine \d+ coperto/ })).toBeNull();
  await waitFor(() => expect(document.activeElement?.textContent).toBe('7.5.3 Belady'));
  fireEvent.click(await button('Torna alla verifica'));
  expect(await screen.findByText('Perché q1.')).toBeTruthy();
  expect(screen.getByText('Domanda 1 di 3')).toBeTruthy();
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Avanti' })));
  expect(screen.queryByRole('link', { name: /Ripassa/ })).toBeNull(); // porterebbe via dalla verifica
});

test('tastiera: frecce e Invio avanzano, ma non dai campi e non per ripetizione', async () => {
  open('leggi');
  await waitFor(() => expect(document.activeElement?.textContent).toBe('7.5.3 Belady'));
  fireEvent.keyDown(document.body, { key: 'ArrowRight', repeat: true });
  fireEvent.keyDown(document.body, { key: 'ArrowRight', ctrlKey: true });
  fireEvent.keyDown(screen.getByRole('checkbox'), { key: 'Enter' });
  fireEvent.keyDown(screen.getByRole('button', { name: /Termine \d+ coperto/ }), { key: 'Enter' });
  expect(screen.queryByText('Domanda 1 di 2')).toBeNull();
  fireEvent.keyDown(document.body, { key: 'ArrowRight' });
  const first = (await screen.findAllByRole('radio'))[0]!; // la prima in vista
  await waitFor(() => expect(document.activeElement).toBe(first));
  fireEvent.keyDown(first, { key: 'ArrowRight' }); // qui la freccia sceglie l'opzione
  expect(screen.getByText('Domanda 1 di 2')).toBeTruthy();
  fireEvent.keyDown(document.body, { key: 'ArrowLeft' }); // avanzato per sbaglio: si torna al testo
  await button('Passa alla verifica');
  fireEvent.keyDown(document.body, { key: 'Enter' });
  await answer('due');
  const next = await button('Avanti');
  await waitFor(() => expect(document.activeElement).toBe(next));
  fireEvent.keyDown(next, { key: 'ArrowRight' });
  expect(await screen.findByText('Domanda 2 di 2')).toBeTruthy();
});

test('sezione senza domande né esercizi: si legge e la tappa è fatta', async () => {
  view = { ...view, pretest: null, check: [], practice: [], next: null };
  open();
  fireEvent.click(await button('Letto, continua'));
  expect(await screen.findByText('Tappa completata')).toBeTruthy();
  expect(posts('/status').at(-1)).toEqual({ status: 'fatta' });
  expect(screen.queryByText('Metti in pratica')).toBeNull();
  expect(screen.getByRole('link', { name: /percorso del capitolo 7/ }).getAttribute('href')).toBe('/studia/7');
});

test('aperta per rileggere un passaggio: niente prova iniziale e non diventa "iniziata"', async () => {
  open('leggi');
  await button('Passa alla verifica');
  expect(screen.queryByText('Domanda q1')).toBeNull();
  expect(posts('/status')).toEqual([]);
});

test('vault assente o sezione rinominata: il messaggio del server e una via d’uscita', async () => {
  vi.stubGlobal('fetch', vi.fn(() => json({ error: 'Cartella delle note non trovata: /x' }, 503)));
  open();
  expect((await screen.findByRole('alert')).textContent).toContain('Cartella delle note non trovata: /x');
  expect(screen.getByRole('link', { name: /percorso/ }).getAttribute('href')).toBe('/studia');
});

test('stato non salvato: lo si dice e si può riprovare', async () => {
  view = { ...view, pretest: null, check: [], practice: [] };
  open('leggi');
  const ok = fetch as ReturnType<typeof vi.fn>;
  await button('Letto, continua');
  vi.stubGlobal('fetch', vi.fn(() => json({}, 500)));
  fireEvent.click(await button('Letto, continua'));
  expect((await screen.findByRole('alert')).textContent).toContain('non salvata');
  vi.stubGlobal('fetch', ok);
  fireEvent.click(await button('Riprova a salvare'));
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  expect(posts('/status')).toEqual([{ status: 'fatta' }]);
});

test('esercizi: prima quelli pronti, gli altri dopo la loro sezione e mai in primo piano', async () => {
  view = { ...view, check: [], pretest: null, practice: [exercise('a'), exercise('b'), exercise('c', false, { chapter: 12, sezione: '12.6' })] };
  open();
  fireEvent.click(await button('Letto, continua'));
  expect(screen.getAllByRole('link', { name: 'Fai ora' })).toHaveLength(1);
  expect(screen.getByRole('link', { name: 'Fai ora' }).getAttribute('href')).toContain('/script/a');
  expect(screen.getByText('Esercizio c').closest('li')!.textContent).toBe('Dopo §12.6: Esercizio c');
});

test('nessun esercizio pronto: si va avanti nel percorso, e Invio non apre un esercizio', async () => {
  view = { ...view, check: [], pretest: null, practice: [exercise('c', false, { chapter: 3, sezione: 'lab.8' })] };
  open();
  fireEvent.click(await button('Letto, continua'));
  expect(screen.queryByRole('link', { name: 'Fai ora' })).toBeNull();
  expect(screen.getByRole('link', { name: 'Vai alla prossima tappa (§7.6)' }).className).toBe('primary');
  await waitFor(() => expect(document.activeElement?.textContent).toBe('Tappa completata'));
  expect(screen.getByText('Esercizio c').closest('li')!.textContent).toBe('Dopo Laboratorio 8: Esercizio c');
  // l'ultima fase è evidenziata anche qui
  expect(document.querySelector('.phases [aria-current]')!.textContent).toBe('Completata');
});

test('un esercizio da parte per la prova finale sta in fondo, lo dice e non è il passo da fare', async () => {
  view = { ...view, check: [], pretest: null, practice: [{ ...exercise('a'), held: true }] };
  open();
  fireEvent.click(await button('Letto, continua'));
  expect(screen.queryByRole('link', { name: 'Fai ora' })).toBeNull();
  expect(screen.getByText('Un esercizio tenuto da parte per la prova finale').tagName).toBe('SUMMARY');
  expect(screen.getByRole('link', { name: 'Esercizio a', hidden: true }).getAttribute('href')).toContain('/script/a');
  expect(screen.getByRole('link', { name: 'Vai alla prossima tappa (§7.6)' }).className).toBe('primary');
  expect(document.querySelector('.phases [aria-current]')!.textContent).toBe('Completata');
});

test('la fase sta nell’indirizzo: tornando da un esercizio si ritrova "Metti in pratica"', async () => {
  await toCheck();
  expect(location.search).toBe('?passo=verifica');
  await answer('due');
  fireEvent.click(await button('Avanti'));
  await answer('tre');
  fireEvent.click(await button('Avanti'));
  await answer('due');
  fireEvent.click(await button('Concludi'));
  expect(location.pathname + location.search).toBe('/studia/7/7.5.3?passo=pratica');
  cleanup();
  view = { ...view, status: 'fatta', check: [q('q8'), q('q9')] };
  open('pratica');
  expect(await screen.findByText('Tappa completata')).toBeTruthy();
  expect(screen.getByText(/1 su 2 alla prima/)).toBeTruthy();
  expect(posts('/answer')).toHaveLength(2);
});

test('?passo=pratica o verifica senza nulla di iniziato: si parte dal testo', async () => {
  for (const passo of ['pratica', 'verifica']) {
    open(passo);
    expect(await button('Passa alla verifica')).toBeTruthy();
    cleanup();
  }
});

test('ricaricando durante la verifica restano domande, posizione, esito e ripetizione; nulla si registra due volte', async () => {
  await toCheck();
  await answer('tre');
  await screen.findByText('Perché q1.');
  cleanup();
  view = { ...view, check: [q('q8'), q('q9')], pretest: q('q8') }; // il server ora sceglierebbe altro
  open('verifica');
  expect(await screen.findByText('Perché q1.')).toBeTruthy();
  expect(screen.getByText('Domanda 1 di 3')).toBeTruthy();
  expect((screen.getByRole('radio', { name: /tre/ }) as HTMLInputElement).checked).toBe(true);
  fireEvent.click(await button('Avanti'));
  cleanup();
  open('verifica');
  expect(await screen.findByText('Domanda q2')).toBeTruthy();
  await answer('due');
  fireEvent.click(await button('Avanti'));
  expect(await screen.findByText(/Di nuovo: l’avevi sbagliata/)).toBeTruthy();
  await answer('due');
  fireEvent.click(await button('Concludi'));
  expect(await screen.findByText(/1 su 2 alla prima/)).toBeTruthy();
  expect(posts('/answer').map((b) => b!.questionId)).toEqual(['q1', 'q2']);
});

test('ricaricando mentre si rilegge un passaggio si torna alla domanda, senza registrarla di nuovo', async () => {
  await toCheck();
  await answer('tre');
  fireEvent.click(await button('Rileggi il passaggio'));
  await button('Torna alla verifica');
  cleanup();
  open(new URLSearchParams(location.search).get('passo') ?? undefined);
  expect(await screen.findByText('Perché q1.')).toBeTruthy();
  expect(screen.getByText('Domanda 1 di 3')).toBeTruthy();
  expect(posts('/answer')).toHaveLength(1);
});

test('una lezione riaperta dal percorso riparte da capo', async () => {
  await toCheck();
  await answer('due');
  cleanup();
  open();
  expect(await button('Salta e leggi')).toBeTruthy();
  cleanup();
  open('verifica');
  expect(await button('Passa alla verifica')).toBeTruthy();
});

test('dopo aver scoperto un termine, Invio e frecce non saltano alla verifica', async () => {
  open('leggi');
  fireEvent.click(await button(/Termine 1 coperto/));
  await waitFor(() => expect(document.activeElement?.textContent).toBe('FIFO'));
  for (const key of ['Enter', 'ArrowRight']) fireEvent.keyDown(document.activeElement!, { key });
  expect(screen.queryByText('Domanda 1 di 2')).toBeNull();
});

test('il suggerimento su Tab c’è solo mentre si legge', async () => {
  open();
  await button('Salta e leggi');
  expect(screen.queryByText('Tab')).toBeNull();
  fireEvent.click(await button('Salta e leggi'));
  expect(await screen.findByText('Tab')).toBeTruthy();
  fireEvent.click(await button('Passa alla verifica'));
  await waitFor(() => expect(screen.queryByText('Tab')).toBeNull());
});

test('approfondimenti: facoltativi solo se nessun esercizio li richiede', async () => {
  view = { ...view, sezione: 'approfondimenti', sezioni: ['approfondimenti'], next: 'approfondimenti', check: [], pretest: null, practice: [] };
  open();
  fireEvent.click(await button('Letto, continua'));
  expect(document.body.textContent).not.toContain('facoltativ');
  cleanup();
  view = { ...view, optional: true, nextOptional: true };
  open();
  fireEvent.click(await button('Letto, continua'));
  expect(document.body.textContent).toContain('facoltativa');
  expect(screen.getByRole('link', { name: /prossima tappa \(approfondimenti, facoltativi\)/ })).toBeTruthy();
});

const step = (sezione: string, status: PathStep['status'], at?: string): PathStep =>
  ({ sezione, sezioni: [sezione], title: `Titolo ${sezione}`, minutes: 3, status, optional: sezione === 'approfondimenti', questions: 2, practice: 1, ...(at && { at }) });
const paths: ChapterPath[] = [
  { chapter: 6, title: 'Organizzazione', steps: [step('6.1', 'fatta', '2026-01-01'), step('approfondimenti', 'da-fare')] },
  { chapter: 7, title: 'Gestione', steps: [step('7.1', 'fatta', '2026-01-02'), step('7.2', 'iniziata', '2026-01-03'), step('7.3', 'da-fare')] },
  { chapter: 8, title: 'Linux', steps: [step('8.1', 'da-fare')], problem: 'Nota non leggibile: «08»' },
];

test('percorso: avanzamento per capitolo, si riprende da dove si era', async () => {
  vi.stubGlobal('fetch', vi.fn(() => json(paths)));
  render(<StudyIndexPage />);
  const resume = await screen.findByRole('link', { name: /Riprendi da dove eri.*7\.2 Titolo 7\.2/ });
  expect(resume.getAttribute('href')).toBe('/studia/7/7.2');
  await waitFor(() => expect(document.activeElement).toBe(resume));
  const groups = screen.getAllByRole('group') as HTMLDetailsElement[];
  expect(groups.map((g) => g.open)).toEqual([false, true, false]);
  // gli approfondimenti sono facoltativi: il capitolo 6 è completo
  expect(groups[0]!.textContent).toContain('1 di 1');
  expect(groups[1]!.textContent).toContain('1 di 3');
  expect(within(groups[1]!).getByRole('link', { name: /Titolo 7\.3/ }).getAttribute('href')).toBe('/studia/7/7.3');
  expect(screen.getByText(/Nota non leggibile/)).toBeTruthy();
});

test('rotte: la home propone Studia per prima, /studia e la lezione si aprono', async () => {
  vi.stubGlobal('fetch', vi.fn((url: string) => json(url.endsWith('/api/study') ? paths : view)));
  window.history.pushState(null, '', '/so');
  const home = render(<App />);
  expect(within(screen.getByRole('main')).getAllByRole('link')[0]!.getAttribute('href')).toBe('/studia');
  expect(within(screen.getByRole('navigation')).getAllByRole('link')[0]!.textContent).toBe('Studia');
  home.unmount();
  window.history.pushState(null, '', '/studia/7');
  const one = render(<App />);
  expect(await screen.findByText(/Titolo 7\.3/)).toBeTruthy();
  expect(screen.queryByText(/Organizzazione/)).toBeNull();
  one.unmount();
  window.history.pushState(null, '', '/studia/7/7.5.3?passo=leggi');
  render(<App />);
  expect(await button('Passa alla verifica')).toBeTruthy();
  window.history.pushState(null, '', '/');
});

test('verifica: opzioni mescolate, stesso ordine dopo il ricaricamento; una verifica salvata prima resta com’era', async () => {
  const texts = () => [...document.querySelectorAll('[data-passo="verifica"] .option .rich-text')].map((e) => e.textContent);
  let first!: ReturnType<typeof render>;
  const orders = new Set<string>();
  for (let i = 0; i < 6; i++) {
    sessionStorage.clear();
    first = open('leggi');
    fireEvent.click(await button('Passa alla verifica'));
    await screen.findByText('Domanda 1 di 2');
    orders.add(texts().join());
    if (i < 5) first.unmount();
  }
  expect(orders.size).toBeGreaterThan(1);
  await answer('due');
  await screen.findByText('Perché q1.');
  const order = texts().join();
  first.unmount();
  open('verifica');
  await screen.findByText('Perché q1.');
  expect(texts().join()).toBe(order);
  expect((screen.getByRole('radio', { name: /due/ }) as HTMLInputElement).checked).toBe(true);
  expect(posts('/answer').at(-1)).toEqual({ questionId: 'q1', selected: [1] });

  cleanup();
  const key = sessionStorage.key(0)!;
  const saved = JSON.parse(sessionStorage.getItem(key)!);
  delete saved.seed;
  sessionStorage.setItem(key, JSON.stringify(saved));
  open('verifica');
  await screen.findByText('Perché q1.');
  expect(texts()).toEqual(['uno', 'due', 'tre', 'quattro']);
});

const ERRATA: NonNullable<LessonView['errata']> = [
  { tipo: 'errore', sezioni: ['7.5.3'], nota: 'dice che è «respinto»', giusto: 'è risucchiato' },
  { tipo: 'precisazione', sezioni: ['7.5'], nota: 'non pone condizioni', giusto: 'vale solo da fermi' },
];

test('errori della nota: non si vedono nella prova iniziale, si vedono in testa alla lettura', async () => {
  view = { ...view, errata: ERRATA };
  const { container } = open();
  await answer('tre');
  expect(container.textContent).not.toMatch(/respinto|risucchiato|contiene un errore/);
  fireEvent.click(await button('Leggi il testo'));
  const box = await screen.findByRole('complementary', { name: 'In questa sezione la nota contiene un errore' });
  expect(box.textContent).toContain('dice che è «respinto»');
  expect(box.textContent).toContain('è risucchiato');
  expect(box.textContent).not.toContain('vale solo da fermi');
  const softer = screen.getByRole('complementary', { name: 'In questa sezione la nota va precisata' });
  expect(softer.textContent).toContain('vale solo da fermi');
  expect(softer.textContent).toContain('§7.5'); // la tappa unisce più sezioni: si dice quale
  const note = container.querySelector('.note')!;
  for (const b of [box, softer]) expect(b.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test('errori della nota: più d’uno, con le formule disegnate', async () => {
  view = { ...view, sezioni: ['7.5.3'], errata: [ERRATA[0]!, { ...ERRATA[0]!, nota: 'scrive $x^2$', giusto: 'è $x^3$' }] };
  const { container } = render(<SubjectProvider value={SUBJECTS.fisica}><LessonPage chapter="7" sezione="7.5.3" passo="leggi" /></SubjectProvider>);
  const box = await screen.findByRole('complementary', { name: 'In questa sezione la nota contiene 2 errori' });
  await waitFor(() => expect(box.querySelectorAll('.katex')).toHaveLength(2));
  expect(box.textContent).not.toContain('§');
  expect(container.querySelectorAll('.errata')).toHaveLength(1);
});

test('senza voci nessun riquadro', async () => {
  const { container } = open('leggi');
  expect(await screen.findByText(/i fault crescono/)).toBeTruthy();
  expect(container.querySelector('.errata')).toBeNull();
});
