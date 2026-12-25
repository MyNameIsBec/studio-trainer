/** Le pagine comuni in una materia con prefisso: nessun link, chiamata o chiave salvata deve finire in Sistemi Operativi. */
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import type { ComponentChildren } from 'preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import {
  SUBJECTS, type ChapterPath, type CodeExerciseView, type GradeReport, type LessonView, type PathStep, type PracticeItem, type ProgressSummary,
  type SubjectOverview, type TheoryChaptersView, type TheoryQuestionView, type TodayView,
} from '@so/shared';

vi.mock('../src/components/CodeEditor', () => ({
  CodeEditor: (p: { value: string; onChange(v: string): void; readOnly?: boolean }) =>
    <textarea value={p.value} readOnly={p.readOnly} onInput={(e) => p.onChange((e.target as HTMLTextAreaElement).value)} />,
}));

import { App } from '../src/App.tsx';
import { subjectApi } from '../src/api.ts';
import { parseNote, wikilinkHref } from '../src/note-markdown.ts';
import { CodeExercisePage } from '../src/pages/CodeExercisePage.tsx';
import { TodayBrief } from '../src/pages/DashboardPage.tsx';
import { ExerciseList } from '../src/pages/ExerciseList.tsx';
import { SubjectProvider } from '../src/subject.ts';
import { memoryStorage } from './storage.ts';

const question = (id: string): TheoryQuestionView => ({
  id, chapter: 3, type: 'mcq', sezione: '3.5', stem: `Domanda ${id}`, options: ['uno', 'due', 'tre', 'quattro'], multiple: false, extra: false,
});
const practice = (id: string, over: Partial<PracticeItem> = {}): PracticeItem => ({ id, kind: 'script', title: `Esercizio ${id}`, chapter: 3, family: 'bash', passed: false, after: null, ...over });
const step = (sezione: string, over: Partial<PathStep> = {}): PathStep => ({ sezione, sezioni: [sezione], title: `Titolo ${sezione}`, minutes: 3, status: 'da-fare', optional: false, questions: 1, practice: 1, ...over });

let lesson: LessonView;
let paths: ChapterPath[];
let quiz: TheoryQuestionView[];
let chapters: TheoryChaptersView;
let summary: ProgressSummary;
let overviews: SubjectOverview[];
let urls: string[];
const today: TodayView = {
  day: '2026-12-25', minutesPerDay: 120, rule: null,
  subjects: [{ id: 'statistica', examDate: null, daysLeft: null, doneMinutes: 0, notices: [], reread: [], items: [{ type: 'theory', chapter: 3, review: true, count: 2, ids: [], minutes: 2, reason: 'in scadenza' }] }],
};
const exercise: CodeExerciseView = {
  id: 'e1', kind: 'script', title: 'Esercizio', chapter: 3, family: 'bash', trace: 'Traccia', originalTrace: 'Originale', starter: 'inizio', language: 'bash',
  fileName: 'x.sh', source: { note: 'Nota', section: '3.5', link: 'obsidian://x' }, hintCount: 1, studyLinks: [{ chapter: 3, sezione: '3.5', title: 'Riepilogo' }],
};
const report: GradeReport = { exerciseId: 'e1', kind: 'script', outcome: 'fail', checks: [], warnings: [], notices: [], durationMs: 1 };

/** Risponde a qualunque materia: il test guarda poi a quale si è chiesto. */
function answer(url: string): unknown {
  if (url === '/api/subjects') return overviews;
  if (url === '/api/today') return today;
  const route = url.replace(/^\/api(\/statistica|\/fisica)?/, '');
  if (route === '/study') return paths;
  if (route.endsWith('/pretest')) return { correct: false };
  if (route.endsWith('/status')) return { status: 'fatta' };
  if (route.startsWith('/study/')) return lesson;
  if (route === '/theory/chapters') return chapters;
  if (route.startsWith('/theory/quiz')) return quiz;
  if (route === '/theory/answer') return { questionId: 'q1', correct: false, correctIndices: [1], spiegazione: 'Perché.', sezione: '3.5', link: 'obsidian://x', box: 1 };
  if (route === '/progress/summary') return summary;
  if (route.startsWith('/exercises?')) return [practice('e1')];
  if (route.endsWith('/grade')) return report;
  if (route.endsWith('/solution')) return { code: 'fine', notes: [], errata: [] };
  if (route.includes('/hints/')) return { n: 1, text: 'idea' };
  if (route.startsWith('/exercises/')) return exercise;
  throw new Error(`indirizzo inatteso: ${url}`);
}

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('sessionStorage', memoryStorage());
  lesson = {
    chapter: 3, sezione: '3.5', sezioni: ['3.5'], title: 'Riepilogo', minutes: 3, link: 'obsidian://x', status: 'da-fare',
    markdown: 'La **varianza** è un indice. Vedi [[Statistica/ANOVA con R]], [[Statistica/ANOVA con R#2. ANOVA a Una Via|una via]] e [[Statistica/Indice]].',
    pretest: question('q1'), check: [question('q1')], practice: [practice('e1'), practice('e2'), practice('e3', { after: { chapter: 3, sezione: '3.9' } })],
    prev: '3.4', next: '3.6', optional: false, nextOptional: false,
  };
  paths = [{ chapter: 3, title: 'Test', steps: [step('3.5', { status: 'fatta', at: '2026-12-24T10:00:00Z' }), step('3.6')] }, { chapter: 4, title: 'Regressione', steps: [], problem: 'Nota non leggibile' }];
  quiz = [question('q1')];
  chapters = { chapters: [{ chapter: 3, title: 'Test', count: 1, correctPct: null }], extraSets: [{ key: 'extra', chapter: 3, title: 'Oltre', count: 1, correctPct: 50 }] };
  summary = {
    byChapter: [{ chapter: 3, title: 'Test', attempts: 2, passed: 1, passRate: 0.5, due: 2 }], byKind: [{ kind: 'theory', attempts: 2, passed: 1 }],
    mostFailed: [{ kind: 'script', exerciseId: 'e1', title: 'Esercizio', fails: 1, attempts: 1, recovered: false }],
    today: [{ chapter: 3, title: 'Test', priority: 1, reason: 'Superato: 50%', link: '/statistica/studia/3', noteLink: 'obsidian://x', due: 2, recentAttempts: 2, recentPassed: 1 }],
    extraDue: [{ key: 'extra', title: 'Oltre', due: 1 }],
  };
  overviews = [
    { id: 'so', examDate: null, steps: { done: 0, total: 9 }, resume: { chapter: 1, sezione: '1.1', title: 'Inizio' }, started: false, questions: true, exercises: true, missing: [] },
    { id: 'statistica', examDate: '2027-01-20', steps: { done: 1, total: 9 }, resume: { chapter: 3, sezione: '3.6', title: 'Stima' }, started: true, questions: true, exercises: false, missing: ['Non ci sono ancora esercizi.'] },
    { id: 'fisica', examDate: null, steps: { done: 8, total: 8 }, resume: null, started: true, questions: true, exercises: true, missing: [] },
  ];
  urls = [];
  vi.stubGlobal('fetch', vi.fn((url: string) => { urls.push(url); return Promise.resolve(new Response(JSON.stringify(answer(url)))); }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); window.history.pushState(null, '', '/'); });

const open = (url: string) => { cleanup(); window.history.pushState(null, '', url); render(<App />); };
const inStatistica = (children: ComponentChildren) => { cleanup(); render(<SubjectProvider value={SUBJECTS.statistica}>{children}</SubjectProvider>); };
const hrefs = (): string[] => [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')!);
const click = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }));

let seen: Set<string>;
/** Da chiamare in ogni stato della pagina: tutti i link interni sono di Statistica, tranne quello alle materie. */
function check(where: string): void {
  const internal = hrefs().filter((h) => h.startsWith('/') && h !== '/');
  expect(internal.filter((h) => !/^\/statistica(\/|$)/.test(h)), where).toEqual([]);
  internal.forEach((h) => seen.add(h));
}

test('pagine comuni in Statistica: ogni link interno, chiamata e chiave salvata è di Statistica', async () => {
  seen = new Set();
  open('/statistica');
  await screen.findByText(/Continua: Stima/);
  await screen.findByText(/Ripasso: 2 domande/); check('pagina iniziale');

  open('/statistica/studia');
  await screen.findByText(/Riprendi da dove eri/); check('percorso');
  open('/statistica/studia/3');
  await screen.findByText('Tutti i capitoli'); check('capitolo');
  open('/statistica/studia/9');
  await screen.findByText(/non esiste/); check('capitolo che non esiste');

  open('/statistica/studia/3/3.5');
  await screen.findByText('Prova prima di leggere');
  fireEvent.click(await screen.findByRole('radio', { name: /uno/ }));
  await click('Conferma');
  await click('Leggi il testo');
  await screen.findByRole('button', { name: 'Passa alla verifica' }); check('lezione: testo');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Copri i termini chiave' }));
  await click('Passa alla verifica');
  for (const last of ['Avanti', 'Concludi']) {
    const panel = document.querySelector<HTMLElement>('[data-passo="verifica"]')!;
    fireEvent.click(await within(panel).findByRole('radio', { name: /uno/ }));
    fireEvent.click(await within(panel).findByRole('button', { name: 'Conferma' }));
    fireEvent.click(await within(panel).findByRole('button', { name: last }));
  }
  await screen.findByText('Tappa completata'); check('lezione: pratica');
  lesson = { ...lesson, next: null, practice: [] };
  open('/statistica/studia/3/3.5?passo=pratica');
  await screen.findByText(/percorso del capitolo 3/); check('ultima tappa del capitolo');
  const answering = vi.mocked(fetch).getMockImplementation()!;
  // Per indirizzo, non «la prossima chiamata»: anche l'intestazione ne fa una, per il menu.
  vi.mocked(fetch).mockImplementation((url, init) => (String(url).endsWith('/study/3/3.99')
    ? Promise.resolve(new Response('{"error":"tappa assente"}', { status: 404 })) : answering(url, init)));
  open('/statistica/studia/3/3.99');
  await screen.findByText('tappa assente'); check('tappa che non esiste');

  open('/statistica/teoria');
  await screen.findByText('Oltre'); check('elenco dei quiz');
  chapters = { chapters: [], extraSets: [] };
  open('/statistica/teoria');
  await screen.findByText(/Per Statistica non ci sono ancora domande di teoria/); check('banca vuota');
  open('/statistica/teoria/capitolo/3');
  fireEvent.click(await screen.findByRole('radio', { name: /uno/ }));
  await click('Conferma');
  await screen.findByRole('link', { name: /Ripassa: Sezione 3\.5/ }); check('risposta sbagliata');
  await click('Avanti');
  await screen.findByText('Quiz completato'); check('quiz finito');
  quiz = [];
  open('/statistica/teoria/capitolo/3?ripasso=1');
  await screen.findByText('Fai il quiz normale'); check('ripasso vuoto');
  open('/statistica/teoria/extra/extra?nuove=1');
  await screen.findByText('Fai il quiz normale'); check('insieme extra già visto');

  open('/statistica/dashboard');
  await screen.findByText('Più sbagliati'); check('progressi');
  inStatistica(<TodayBrief />);
  await screen.findByText('Tutti i tuoi progressi'); check('riepilogo breve');
  summary = { ...summary, byKind: [], today: [], extraDue: [] };
  open('/statistica/dashboard');
  await screen.findByText('segui il percorso di studio'); check('nessun tentativo');

  // Le pagine degli esercizi di codice non sono ancora nel menu della materia, ma sono già pronte.
  inStatistica(<ExerciseList kind="script" />);
  await screen.findByText('Esercizio e1'); check('elenco degli esercizi');
  inStatistica(<CodeExercisePage kind="script" id="e1" step="3/3.5" />);
  fireEvent.input(await screen.findByRole('textbox'), { target: { value: 'mio' } });
  await screen.findByRole('link', { name: /Continua il percorso/ });
  await click(/Suggerimento 1/);
  await click('Esegui e correggi');
  await screen.findByText(/Prima di riprovare/); check('esercizio non superato');
  await click('Ricomincia da capo');
  await click('Sì, ricomincia');
  paths = [];
  inStatistica(<CodeExercisePage kind="script" id="e1" step="3/3.5" />);
  await screen.findByText('Torna al percorso'); check('percorso finito');

  // Il test non deve passare a vuoto: i link più a rischio ci sono stati davvero.
  expect([...seen]).toEqual(expect.arrayContaining([
    '/statistica/studia/3/3.6', '/statistica/studia/3', '/statistica/studia/5', '/statistica/studia/5/5.2?passo=leggi', '/statistica/studia/3/3.5?passo=leggi',
    '/statistica/script/e1?tappa=3%2F3.5', '/statistica/script/e3?tappa=3%2F3.5', '/statistica/script/e1', '/statistica/teoria/capitolo/3?ripasso=1',
    '/statistica/teoria/extra/extra?ripasso=1', '/statistica/teoria/extra/extra', '/statistica/dashboard',
  ]));
  expect(urls.filter((u) => u !== '/api/subjects' && u !== '/api/today' && !u.startsWith('/api/statistica/'))).toEqual([]);
  const keys = [localStorage, sessionStorage].flatMap((s) => Array.from({ length: s.length }, (_, i) => s.key(i)!));
  expect(keys.sort()).toEqual(['statistica:draft:script:e1', 'statistica:draft:script:e1:prima', 'statistica:so:presentazioni', 'statistica:studia:copri-termini', 'statistica:studia:verifica:3/3.5']);
}, 30_000);

test('nelle pagine comuni nessun indirizzo interno è scritto senza prefisso', () => {
  const src = path.resolve(import.meta.dirname, '../src');
  for (const f of ['components/QuestionCard', 'components/NoteText', 'components/HintPanel', 'pages/CodeExercisePage', 'pages/DashboardPage', 'pages/ExerciseList',
    'pages/LessonPage', 'pages/StudyIndexPage', 'pages/SubjectsHome', 'pages/TheoryPage', 'components/Today']) {
    const text = fs.readFileSync(path.join(src, `${f}.tsx`), 'utf8');
    const lines = text.split('\n').filter((l) => /href="\/|["'`]\/(studia|teoria|dashboard)|lessonPath\((?![^\n]*prefix)/.test(l));
    // «prova uno script» e i numerici si vedono solo in Sistemi Operativi.
    expect(lines.filter((l) => !l.includes("id === 'so' && <> o <a href=\"/script\">") && !l.trim().startsWith('*') && !l.trim().startsWith('/**')), f).toEqual([]);
  }
});

test('materie: data d’esame, avanzamento, Continua, e l’avviso per Sistemi Operativi', async () => {
  open('/');
  await screen.findByText(/Continua: Stima/);
  const section = (name: string) => within(screen.getByRole('region', { name }));
  expect(section('Sistemi Operativi').getByText("I progressi dell'app Sistemi Operativi non sono qui.")).toBeTruthy();
  expect(section('Sistemi Operativi').getByRole('link', { name: 'Sistemi Operativi' }).getAttribute('href')).toBe('/so');
  expect(section('Sistemi Operativi').getByRole('link', { name: 'Comincia: Inizio' }).getAttribute('href')).toBe('/studia/1/1.1');
  expect(section('Statistica').getByRole('link', { name: 'Continua: Stima' }).getAttribute('href')).toBe('/statistica/studia/3/3.6');
  expect(section('Statistica').getByText('Esame: 20 gennaio 2027')).toBeTruthy();
  expect(section('Statistica').getByText(/1 tappa fatta su 9/)).toBeTruthy();
  expect(section('Statistica').getByText('Non ci sono ancora esercizi.')).toBeTruthy();
  expect(section('Fisica II').queryByText(/Esame:/)).toBeNull();
  expect(section('Fisica II').getByText(/Percorso completato/)).toBeTruthy();
  expect(screen.queryByRole('navigation')).toBeNull();
});

test('si annunciano solo le domande, gli esercizi e i quiz che ci sono', async () => {
  const [so, statistica, fisica] = overviews as [SubjectOverview, SubjectOverview, SubjectOverview];
  const home = async (over: Partial<SubjectOverview>) => {
    overviews = [so, { ...statistica, missing: [], ...over }, fisica];
    open('/statistica');
    await screen.findByText(/Continua: Stima/);
    return document.querySelector('main')!.textContent!;
  };
  expect(await home({ questions: true, exercises: true })).toMatch(/domanda, testo, verifica, esercizio\..*Quiz di teoria/);
  expect(await home({ questions: true, exercises: false })).toMatch(/domanda, testo, verifica\..*Quiz di teoria/);
  expect(await home({ questions: false, exercises: true })).toMatch(/testo, esercizio\./);
  expect(await home({ questions: false, exercises: false })).not.toMatch(/domanda|verifica|esercizio|[Qq]uiz/);

  const hint = async (over: Partial<PathStep>) => {
    paths = [{ chapter: 3, title: 'Test', steps: [step('3.5', over), step('3.6', over)] }];
    open('/statistica/studia');
    return (await screen.findByText(/^Ogni tappa:/)).textContent;
  };
  expect(await hint({})).toBe('Ogni tappa: una domanda prima di leggere, il testo con i termini coperti, la verifica e, quando hai letto tutto quello che serve, un esercizio.');
  expect(await hint({ practice: 0 })).toBe('Ogni tappa: una domanda prima di leggere, il testo con i termini coperti e la verifica.');
  expect(await hint({ questions: 0 })).toBe('Ogni tappa: il testo con i termini coperti e, quando hai letto tutto quello che serve, un esercizio.');
  expect(await hint({ questions: 0, practice: 0 })).toBe('Ogni tappa: il testo con i termini coperti.');

  const dashboard = async (over: Partial<ProgressSummary>) => {
    summary = { ...summary, today: [], extraDue: [], ...over };
    open('/statistica/dashboard');
    await screen.findByText('Come stai andando');
    return document.querySelector('main')!.textContent!;
  };
  expect(await dashboard({ byKind: [] })).toContain('segui il percorso di studio o fai un quiz di teoria.');
  expect(await dashboard({ byKind: [], noQuiz: true })).toMatch(/segui il percorso di studio\.$/);
  expect(await dashboard({ noQuiz: true })).not.toMatch(/quiz/);
});

test('materie: se il server non risponde restano i link, con la spiegazione', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
  open('/');
  expect((await screen.findByRole('alert')).textContent).toContain('Studio Trainer sia avviato');
  expect(hrefs()).toEqual(expect.arrayContaining(['/so', '/statistica', '/fisica']));
});

test('menu: quello della materia, senza piano né simulazione nelle nuove', async () => {
  const menu = () => within(screen.getByRole('navigation')).getAllByRole('link').map((a) => `${a.textContent} ${a.getAttribute('href')}`);
  open('/fisica/teoria');
  expect(menu()).toEqual(['Studia /fisica/studia', 'Teoria /fisica/teoria', 'Dashboard /fisica/dashboard']);
  open('/teoria');
  expect(menu()).toContain('Simulazione /simulazione');
  open('/statistica/simulazione');
  expect(screen.getByText('Pagina non trovata')).toBeTruthy();
});

test('dallo stesso capitolo di una materia a quello di un’altra: la pagina si ricarica', async () => {
  open('/studia/3');
  await screen.findByText('Tutti i capitoli');
  expect(urls).toEqual(['/api/study']);
  const link = document.createElement('a');
  link.href = '/statistica/studia/3';
  document.body.append(link);
  link.click();
  link.remove();
  // Entrando in una materia nuova il menu chiede anche `/api/subjects`.
  await waitFor(() => expect(urls.filter((u) => u !== '/api/subjects')).toEqual(['/api/study', '/api/statistica/study']));
  await waitFor(() => expect(hrefs()).toContain('/statistica/studia/3/3.6'));
  expect(hrefs()).not.toContain('/studia/3/3.6');
});

test('wikilink: note della materia in lezione, le altre in Obsidian', () => {
  const href = (target: string) => wikilinkHref(target, target, SUBJECTS.fisica);
  expect(href('Fisica II/04 - Corrente Elettrica e Circuiti RC')).toBe('/fisica/studia/4');
  expect(href('Fisica II/04 - Corrente Elettrica e Circuiti RC#7. Circuito RC')).toBe('/fisica/studia/4/4.7?passo=leggi');
  expect(href('Statistica/ANOVA con R')).toMatch(/^obsidian:/);
  expect(href('Sistemi Operativi/Laboratorio/Programmazione dei Processi in C')).toMatch(/^obsidian:/);
});

test('tabelle: la barra dentro una formula non taglia la cella, le altre sì', () => {
  const rows = (md: string) => (parseNote(md)[0] as unknown as { rows: { text: string }[][] }).rows.map((r) => r.map((c) => c.text));
  expect(rows('| a | b | c |\n|---|---|---|\n| $2 P(T > |t|)$ | $|t| > t_1$ | x |')).toEqual([['$2 P(T > |t|)$', '$|t| > t_1$', 'x']]);
  expect(rows('| a | b |\n|---|---|\n| `$a` | `$b` |')).toEqual([['`$a`', '`$b`']]);
  expect(rows('| a | b |\n|---|---|\n| costa $5 | o $6 |')).toEqual([['costa $5', 'o $6']]);
});

test('tabelle: nemmeno la barra dentro il codice taglia la cella, se la riga ha celle in più', () => {
  const rows = (md: string) => (parseNote(md)[0] as unknown as { rows: { text: string }[][] }).rows.map((r) => r.map((c) => c.text));
  expect(rows('| Elemento | Significato |\n|---|---|\n| `Pr(>|t|)` | p-value: se < 0.05 |\n| `t value` | statistica |')).toEqual([['`Pr(>|t|)`', 'p-value: se < 0.05'], ['`t value`', 'statistica']]);
  expect(rows('| a | b |\n|---|---|\n| ``x|`y`` | $|t|$ e `p|q` |')).toEqual([['``x|`y``', '$|t|$ e `p|q`']]);
  // Una tabella dentro una citazione è una tabella come le altre.
  const quote = parseNote('> | a | b |\n> |---|---|\n> | `x|y` | z |')[0] as unknown as { tokens: { rows: { text: string }[][] }[] };
  expect(quote.tokens[0]!.rows[0]!.map((c) => c.text)).toEqual(['`x|y`', 'z']);
});

test('tabelle: codice e righe già giuste non si toccano', () => {
  const rows = (md: string) => (parseNote(md)[0] as unknown as { rows: { text: string }[][] }).rows.map((r) => r.map((c) => c.text));
  expect(rows('| a | b |\n|---|---|\n| df$a | df$b |\n| $5 | 6$ |')).toEqual([['df$a', 'df$b'], ['$5', '6$']]);
  for (const code of ['ps aux \\\n| awk \'{print $1"|"$NF}\'', '| df$b > 2 | df$c > 3', '| a | b |\n|---|---|\n| `x|y` | $|t|$ | z |']) {
    expect(parseNote(`\`\`\`bash\n${code}\n\`\`\``)[0]).toMatchObject({ type: 'code', text: code });
  }
  // Fuori da una tabella la barra resta com'è.
  expect(parseNote('| $P(|t|)$ da solo')[0]).toMatchObject({ type: 'paragraph', text: '| $P(|t|)$ da solo' });
});

test('le funzioni di una materia sono sempre le stesse', () => {
  expect(subjectApi('statistica')).toBe(subjectApi('statistica'));
  expect(Object.keys(subjectApi('fisica'))).toEqual(Object.keys(subjectApi('so')));
});
