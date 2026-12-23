import os from 'node:os';
import path from 'node:path';
import Fastify from 'fastify';
import { expect, test } from 'vitest';
import type { Attempt, ChapterPath, ExerciseKind, Outcome, ProgressSummary } from '@so/shared';
import { buildApp } from '../../src/app.ts';
import { loadConfig } from '../../src/config.ts';
import { chapterPriorities, computeSummary, dueByChapter } from '../../src/progress/summary.ts';
import { loadTheoryBank } from '../../src/theory/bank.ts';
import { registerProgressRoutes, type ProgressRoutesDeps } from '../../src/routes/progress.ts';
import { openStore } from '../../src/store/db.ts';
import { StudyError } from '../../src/study/lessons.ts';

let clock = 0;
const a = (kind: ExerciseKind, exerciseId: string, chapter: number, outcome: Outcome): Attempt =>
  ({ kind, exerciseId, chapter, outcome, durationMs: 0, at: new Date(Date.UTC(2026, 11, 1) + 1000 * clock++).toISOString(), simulationId: null });
const many = (n: number, chapter: number, outcome: Outcome): Attempt[] =>
  Array.from({ length: n }, (_, i) => a('theory', `q${chapter}-${i}`, chapter, outcome));
const title = (kind: string, id: string) => `${kind}:${id}`;
const chapterOf = (s: ProgressSummary, n: number) => s.byChapter.find((c) => c.chapter === n);

test('byChapter e mostFailed', () => {
  const at = [a('script', 's01', 12, 'fail'), a('script', 's01', 12, 'fail'), a('script', 's01', 12, 'pass'), a('monitor', 'm01-aeroporto', 11, 'fail'), a('theory', 'c07-q001', 7, 'fail')];
  const s = computeSummary(at, new Map(), title);
  expect(s.byChapter).toHaveLength(13);
  expect(chapterOf(s, 12)).toMatchObject({ title: 'Linux Scripting', attempts: 3, passed: 1, passRate: 1 / 3 });
  expect(chapterOf(s, 1)).toMatchObject({ attempts: 0, passed: 0, passRate: null });
  // s01 è «poi superato»: va dopo quello che fallisce ancora.
  expect(s.mostFailed.map((m) => [m.exerciseId, m.fails])).toEqual([['m01-aeroporto', 1], ['s01', 2]]);
  expect(s.mostFailed[1]).toEqual({ kind: 'script', exerciseId: 's01', title: 'script:s01', fails: 2, attempts: 3, recovered: true });
});

test('byKind: i cinque tipi, anche quelli mai provati', () => {
  const s = computeSummary([a('script', 's01', 12, 'pass'), a('theory', 'q', 7, 'fail')], new Map(), title);
  expect(s.byKind).toEqual([
    { kind: 'script', attempts: 1, passed: 1 }, { kind: 'program', attempts: 0, passed: 0 }, { kind: 'monitor', attempts: 0, passed: 0 },
    { kind: 'theory', attempts: 1, passed: 0 }, { kind: 'numeric', attempts: 0, passed: 0 },
  ]);
});

test('mostFailed: ordine per fails, poi quota, poi id; al massimo 5', () => {
  const at = [
    a('program', 'b', 3, 'fail'), a('program', 'b', 3, 'fail'),
    a('program', 'a', 3, 'pass'), a('program', 'a', 3, 'fail'), a('program', 'a', 3, 'fail'),
    ...['z', 'y', 'x', 'w', 'v'].map((id) => a('script', id, 12, 'fail')),
    a('script', 'ok', 12, 'pass'),
  ];
  const s = computeSummary(at, new Map(), title);
  expect(s.mostFailed.map((m) => m.exerciseId)).toEqual(['b', 'a', 'v', 'w', 'x']);
});

test('lo stesso id in due tipi diversi resta distinto', () => {
  const s = computeSummary([a('script', 'x', 12, 'fail'), a('monitor', 'x', 11, 'fail')], new Map(), title);
  expect(s.mostFailed).toHaveLength(2);
});

test('today: priorità e motivazione', () => {
  const at = [a('theory', 'c07-q001', 7, 'fail'), a('theory', 'c07-q002', 7, 'pass'), ...many(2, 3, 'pass')];
  const s = computeSummary(at, new Map([[7, 4]]), title);
  expect(s.today[0]).toMatchObject({ chapter: 7, priority: 0.7, due: 4, reason: 'Superato: 50% · 4 domande da ripassare' });
  expect(s.today[1]).toMatchObject({ chapter: 1, priority: 0.5, reason: 'Mai esercitato', link: '/studia/1' });
  expect(s.today[1]!.noteLink).toMatch(/^obsidian:\/\/open\?vault=AppuntiObsidian&file=/);
  expect(s.today).toHaveLength(3);
  expect(s.today.map((t) => t.chapter)).not.toContain(3);
});

test('today guarda gli ultimi 20 tentativi del capitolo, byChapter tutti', () => {
  // Gli altri capitoli acquisiti (5 superati), così in `today` resta solo il 7.
  const others = Array.from({ length: 13 }, (_, i) => i + 1).filter((n) => n !== 7).flatMap((n) => many(5, n, 'pass'));
  const s = computeSummary([...others, ...many(20, 7, 'fail'), ...many(15, 7, 'pass'), ...many(5, 7, 'fail')], new Map(), title);
  expect(chapterOf(s, 7)).toMatchObject({ attempts: 40, passed: 15 });
  expect(s.today).toEqual([expect.objectContaining({
    chapter: 7, priority: 0.25, reason: 'Superato: 75%', recentAttempts: 20, recentPassed: 15,
  })]);
});

test('today: il contributo delle domande dovute si ferma a 0.5, una sola si scrive al singolare, tutto superato = vuoto', () => {
  const all = Array.from({ length: 13 }, (_, i) => i + 1).flatMap((n) => many(5, n, 'pass'));
  expect(computeSummary(all, new Map(), title).today).toEqual([]);
  const s = computeSummary(all, new Map([[2, 40], [9, 1]]), title);
  expect(s.today.map((t) => [t.chapter, t.priority, t.reason])).toEqual([
    [2, 0.5, 'Superato: 100% · 40 domande da ripassare'],
    [9, 0.05, 'Superato: 100% · 1 domanda da ripassare'],
  ]);
});

test('database vuoto con le tappe tutte da fare: «Da studiare», link alla prima tappa', () => {
  const s = computeSummary([], new Map(), title, new Map([[1, '1.1'], [2, 'intro']]));
  expect(s.today.map((t) => [t.chapter, t.reason, t.link])).toEqual([
    [1, 'Da studiare', '/studia/1/1.1'],
    [2, 'Da studiare', '/studia/2/intro'],
    [3, 'Mai esercitato', '/studia/3'],
  ]);
});

test('GET /api/progress/summary', async () => {
  const store = openStore(':memory:');
  const app = buildApp({ config: loadConfig({ SO_DATA_DIR: os.tmpdir() }), store });
  expect((await app.inject('/api/progress/summary')).json().byChapter).toHaveLength(13);
  await app.close();
  store.close();
});

// ---- dipendenze della route ----

const step = (sezione: string, status: 'da-fare' | 'fatta' = 'da-fare', optional = false) =>
  ({ sezione, sezioni: [sezione], title: sezione, minutes: 2, status, optional, questions: 0, practice: 0 });
const chapterPath = (chapter: number, ...steps: ReturnType<typeof step>[]): ChapterPath => ({ chapter, title: '', steps });

const summaryWith = async (deps: Partial<ProgressRoutesDeps>, fill?: (store: ReturnType<typeof openStore>) => void): Promise<ProgressSummary> => {
  const store = openStore(':memory:');
  fill?.(store);
  const app = Fastify();
  registerProgressRoutes(app, { store, ...deps });
  const r = await app.inject('/api/progress/summary');
  await app.close();
  store.close();
  expect(r.statusCode).toBe(200);
  return r.json();
};

test('route: conta le domande dovute del quiz del capitolo, non quelle mai viste, né le non dovute, né le altre', async () => {
  const bank = {
    byChapter: (n: number) => (n === 5 ? [{ id: 'due' }, { id: 'non-due' }, { id: 'mai' }] : []), extraSets: () => [],
  } as unknown as ProgressRoutesDeps['bank'];
  const s = await summaryWith({ bank }, (store) => {
    store.setBox('due', { box: 1, lastReview: '2026-01-01T10:00:00.000Z' });
    store.setBox('non-due', { box: 5, lastReview: new Date().toISOString() });
    store.setBox('coda-monitor', { box: 1, lastReview: new Date().toISOString() });
  });
  expect(s.today[0]).toMatchObject({ chapter: 5, due: 1 });
});

test('route: titoli dai moduli; un esercizio che non esiste più non compare', async () => {
  const modules = [{ kind: 'script', list: () => [{ id: 's01', title: 'Conta righe' }] }] as unknown as ProgressRoutesDeps['modules'];
  const s = await summaryWith({ modules }, (store) => {
    store.addAttempt(a('script', 's01', 12, 'fail'));
    store.addAttempt(a('script', 'sparito', 12, 'fail'));
    store.addAttempt(a('numeric', 'modulo-rimosso:x', 7, 'fail'));
    store.addAttempt(a('numeric', 'paging:FIFO', 7, 'fail'));
  });
  expect(s.mostFailed.map((m) => m.title)).toEqual(['paging:FIFO', 'Conta righe']);
});

test('route: «Da studiare» solo se il capitolo ha tappe e sono tutte da fare; porta alla prima non facoltativa', async () => {
  const lessons = {
    paths: () => [
      chapterPath(1),
      chapterPath(2, step('2.1', 'fatta'), step('2.2')),
      chapterPath(3, step('approfondimenti', 'da-fare', true), step('3.1')),
    ],
  } as unknown as ProgressRoutesDeps['lessons'];
  const s = await summaryWith({ lessons });
  expect(s.today.map((t) => [t.reason, t.link])).toEqual([
    ['Mai esercitato', '/studia/1'], ['Mai esercitato', '/studia/2'], ['Da studiare', '/studia/3/3.1'],
  ]);
});

test('route: senza il vault il riepilogo risponde lo stesso', async () => {
  const lessons = { paths: () => { throw new StudyError(503, 'niente vault'); } } as unknown as ProgressRoutesDeps['lessons'];
  expect((await summaryWith({ lessons })).today[0]).toMatchObject({ reason: 'Mai esercitato' });
});

// ---- priorità ----

const priorityOf = (attempts: Attempt[], chapter = 7, due = 0) =>
  chapterPriorities(attempts, new Map([[chapter, due]])).find((c) => c.chapter === chapter)!.priority;

test('stima con poche prove: 0, 1 su 1, 0 su 1, 0 su 20, 5 su 5', () => {
  expect(priorityOf([])).toBe(0.5);
  expect(priorityOf(many(1, 7, 'pass'))).toBe(0.4);
  expect(priorityOf(many(1, 7, 'fail'))).toBe(0.6);
  expect(priorityOf(many(20, 7, 'fail'))).toBe(1);
  expect(priorityOf(many(5, 7, 'pass'))).toBe(0);
  expect(priorityOf(many(1, 7, 'pass'), 7, 4)).toBe(0.6);
});

test('chapterPriorities: tutti i 13 capitoli, con i conteggi degli ultimi 20', () => {
  const all = chapterPriorities([...many(10, 7, 'fail'), ...many(20, 7, 'pass')], new Map([[2, 3]]));
  expect(all.map((c) => c.chapter)).toEqual(Array.from({ length: 13 }, (_, i) => i + 1));
  expect(all[6]).toMatchObject({ attempts: 20, passed: 20, priority: 0, due: 0 });
  expect(all[1]).toMatchObject({ attempts: 0, passed: 0, priority: 0.65, due: 3 });
});

test('un solo superato non basta per il «tutto a posto»', () => {
  const once = Array.from({ length: 13 }, (_, i) => i + 1).flatMap((n) => many(1, n, 'pass'));
  expect(computeSummary(once, new Map(), title).today.map((t) => [t.chapter, t.priority])).toEqual([[1, 0.4], [2, 0.4], [3, 0.4]]);
});

const order = (attempts: Attempt[], due = new Map<number, number>()) =>
  computeSummary(attempts, due, title).today.map((t) => t.chapter);

test('pari priorità: prima più fallimenti, poi meno tentativi, poi il numero del capitolo', () => {
  // 0 su 1 e 2 su 5 valgono 0.6: il secondo ha 3 fallimenti
  expect(order([...many(1, 2, 'fail'), ...many(2, 8, 'pass'), ...many(3, 8, 'fail')]).slice(0, 2)).toEqual([8, 2]);
  // 0 fallimenti e 0.4 entrambi: 1 tentativo prima di 5 con 8 domande dovute
  expect(order([...many(5, 2, 'pass'), ...many(1, 8, 'pass')], new Map([[2, 8]])).filter((n) => n === 2 || n === 8)).toEqual([8, 2]);
  expect(order([...many(1, 9, 'fail'), ...many(1, 4, 'fail')]).slice(0, 2)).toEqual([4, 9]);
});

test('i capitoli mai provati occupano al massimo una riga se due provati superano 0.3', () => {
  // 4 (2 su 5 falliti = 0.4) e 9 (1 su 1 = 0.4) stanno sotto i mai provati (0.5)
  const two = [...many(3, 4, 'pass'), ...many(2, 4, 'fail'), ...many(1, 9, 'pass')];
  expect(order(two)).toEqual([1, 4, 9]);
  // un solo provato sopra 0.3: l'elenco resta quello normale
  expect(order(many(1, 9, 'pass'))).toEqual([1, 2, 3]);
  // due provati, ma uno solo sopra 0.3 (l'altro 1 su 5 = 0.2)
  expect(order([...many(1, 9, 'pass'), ...many(4, 4, 'pass'), ...many(1, 4, 'fail')])).toEqual([1, 2, 3]);
});

test('percentuali: mai 100% se qualcosa è fallito, mai 0% se qualcosa è passato', () => {
  const reason = (attempts: Attempt[]) => computeSummary(attempts, new Map(), title).today.find((t) => t.chapter === 7)?.reason;
  const rest = Array.from({ length: 13 }, (_, i) => i + 1).filter((n) => n !== 7).flatMap((n) => many(5, n, 'pass'));
  expect(reason([...rest, ...many(7, 7, 'fail')])).toBe('Superato: 0%');
  expect(reason([...rest, ...many(2, 7, 'pass'), ...many(1, 7, 'fail')])).toBe('Superato: 67%');
});

// ---- esiti «error» e domande dovute ----

test('un «error» salvato non dice se è colpa dello studente: non conta', () => {
  const s = computeSummary([a('script', 's01', 12, 'error'), a('program', 'p', 3, 'error'), a('monitor', 'm', 11, 'error')], new Map(), title);
  expect(s.byChapter.every((c) => c.attempts === 0)).toBe(true);
  expect(s.byKind.every((k) => k.attempts === 0)).toBe(true);
  expect(s.mostFailed).toEqual([]);
  expect(priorityOf([a('program', 'p', 3, 'error')], 3)).toBe(0.5);
});

const content = loadTheoryBank(path.join(import.meta.dirname, '../../../content/theory'));
const DAY = 86_400_000;

test('dueByChapter prende l’ora da chi la chiama', () => {
  const [q] = content.byChapter(4);
  const boxes = new Map([[q!.id, { box: 2 as const, lastReview: '2026-12-01T00:00:00Z' }]]);
  expect(dueByChapter(content, boxes, '2026-12-01T12:00:00Z').get(4)).toBe(0);
  expect(dueByChapter(content, boxes, '2026-12-03T00:00:00Z').get(4)).toBe(1);
});

test('ripasso, sulla route vera: serve proprio le domande contate, scatola 1 poi le più basse poi le più vecchie', async () => {
  const store = openStore(':memory:');
  const app = buildApp({ config: loadConfig({ SO_DATA_DIR: os.tmpdir(), SO_VAULT_DIR: '/nessun/vault' }), store, bank: content });
  const ids = content.byChapter(4).map((q) => q.id);
  expect(ids.length).toBeGreaterThan(30);
  const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
  // in fondo al file, così nel quiz ordinario restano dietro alle mai viste
  const due: [string, 1 | 2 | 3, number][] = [
    [ids.at(-1)!, 2, 4], [ids.at(-2)!, 3, 30], [ids.at(-3)!, 2, 9], [ids.at(-4)!, 1, 1], [ids.at(-5)!, 1, 2],
    ...ids.slice(-12, -5).map((id): [string, 2, number] => [id, 2, 2]),
  ];
  for (const [id, box, days] of due) store.setBox(id, { box, lastReview: ago(days) });
  store.setBox(ids[0]!, { box: 5, lastReview: ago(1) }); // non dovuta
  const get = async (url: string) => (await app.inject(url)).json();
  const served = async (query: string): Promise<string[]> => (await get(`/api/theory/quiz?${query}`)).map((q: { id: string }) => q.id);

  expect((await get('/api/progress/summary')).today.find((t: { chapter: number }) => t.chapter === 4).due).toBe(12);
  const all = await served('chapter=4&size=100&ripasso=1');
  expect([...all].sort()).toEqual(due.map((d) => d[0]).sort());
  // prima gli argomenti d’esame, poi scatola e anzianità
  const topical = new Map(content.byChapter(4).map((q) => [q.id, q.topic !== undefined]));
  expect(all).toEqual([...due].sort((a, b) => Number(topical.get(b[0])) - Number(topical.get(a[0])) || a[1] - b[1] || b[2] - a[2]).map((d) => d[0]));
  expect(await served('chapter=4&size=10&ripasso=1')).toEqual(all.slice(0, 10));
  // il quiz ordinario non cambia: le mai viste prima delle dovute in scatola 2
  expect((await served('chapter=4&size=10')).slice(2)).toEqual(ids.slice(1, 9));
  expect(await served('chapter=5&size=10&ripasso=1')).toEqual([]);
  await app.close();
  store.close();
});

test('l’insieme extra: le dovute hanno la loro voce e non cambiano la priorità del capitolo 8', async () => {
  const store = openStore(':memory:');
  const app = buildApp({ config: loadConfig({ SO_DATA_DIR: os.tmpdir(), SO_VAULT_DIR: '/nessun/vault' }), store, bank: content });
  const [x, y] = content.byExtra('extra');
  for (const q of [x!, y!]) store.setBox(q.id, { box: 1, lastReview: '2026-01-01T10:00:00.000Z' });
  const s: ProgressSummary = (await app.inject('/api/progress/summary')).json();
  expect(s.extraDue).toEqual([{ key: 'extra', title: content.extraSets()[0]!.title, due: 2 }]);
  expect(chapterPriorities([], new Map(s.today.map((t) => [t.chapter, t.due]))).every((c) => c.priority === 0.5)).toBe(true);
  expect(s.today.every((t) => t.due === 0 && t.priority === 0.5)).toBe(true);
  expect((await app.inject('/api/theory/quiz?set=extra&size=10&ripasso=1')).json().map((q: { id: string }) => q.id)).toEqual([x!.id, y!.id]);
  await app.close();
  store.close();
});

test('le risposte all’insieme extra non muovono il capitolo 8, ma il dovuto si vede', async () => {
  const store = openStore(':memory:');
  const app = buildApp({ config: loadConfig({ SO_DATA_DIR: os.tmpdir(), SO_VAULT_DIR: '/nessun/vault' }), store, bank: content });
  for (const q of content.byExtra('extra').slice(0, 3)) {
    const wrong = [0, 1, 2, 3].find((i) => !q.correct.includes(i) && i < q.options.length)!;
    const r = await app.inject({ method: 'POST', url: '/api/theory/answer', payload: { questionId: q.id, selected: [wrong] } });
    expect(r.json().correct).toBe(false);
  }
  const s: ProgressSummary = (await app.inject('/api/progress/summary')).json();
  expect(chapterOf(s, 8)).toMatchObject({ attempts: 0, passRate: null });
  expect(chapterPriorities(store.listAttempts(), new Map())[7]).toMatchObject({ chapter: 8, attempts: 0, priority: 0.5 });
  expect(s.today.map((t) => t.chapter)).toEqual([1, 2, 3]);
  expect(s.byKind.find((k) => k.kind === 'theory')).toMatchObject({ attempts: 3, passed: 0 });
  // le sbagliate di oggi tornano da domani
  expect(s.extraDue).toEqual([]);
  await app.close();
  store.close();
});
