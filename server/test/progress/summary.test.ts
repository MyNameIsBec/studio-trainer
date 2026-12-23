import os from 'node:os';
import Fastify from 'fastify';
import { expect, test } from 'vitest';
import type { Attempt, ChapterPath, ExerciseKind, Outcome, ProgressSummary } from '@so/shared';
import { buildApp } from '../../src/app.ts';
import { loadConfig } from '../../src/config.ts';
import { computeSummary } from '../../src/progress/summary.ts';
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
  expect(s.mostFailed.map((m) => [m.exerciseId, m.fails])).toEqual([['s01', 2], ['m01-aeroporto', 1]]);
  expect(s.mostFailed[0]).toEqual({ kind: 'script', exerciseId: 's01', title: 'script:s01', fails: 2, attempts: 3 });
});

test('byKind: i cinque tipi, anche quelli mai provati', () => {
  const s = computeSummary([a('script', 's01', 12, 'pass'), a('theory', 'q', 7, 'fail')], new Map(), title);
  expect(s.byKind).toEqual([
    { kind: 'script', attempts: 1, passed: 1 }, { kind: 'program', attempts: 0, passed: 0 }, { kind: 'monitor', attempts: 0, passed: 0 },
    { kind: 'theory', attempts: 1, passed: 0 }, { kind: 'numeric', attempts: 0, passed: 0 },
  ]);
});

test('mostFailed: un errore di compilazione è un fallimento; ordine per fails, poi quota, poi id; al massimo 5', () => {
  const at = [
    a('program', 'b', 3, 'error'), a('program', 'b', 3, 'error'),
    a('program', 'a', 3, 'fail'), a('program', 'a', 3, 'fail'), a('program', 'a', 3, 'pass'),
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
  expect(s.today[0]).toMatchObject({ chapter: 7, priority: 0.7, due: 4, reason: 'Superato il 50% degli ultimi tentativi · 4 domande da ripassare' });
  expect(s.today[1]).toMatchObject({ chapter: 1, priority: 0.5, reason: 'Mai esercitato', link: '/studia/1' });
  expect(s.today[1]!.noteLink).toMatch(/^obsidian:\/\/open\?vault=AppuntiObsidian&file=/);
  expect(s.today).toHaveLength(3);
  expect(s.today.map((t) => t.chapter)).not.toContain(3);
});

test('today guarda gli ultimi 20 tentativi del capitolo, byChapter tutti', () => {
  // Gli altri capitoli tutti superati, così in `today` resta solo il 7.
  const others = Array.from({ length: 13 }, (_, i) => i + 1).filter((n) => n !== 7).flatMap((n) => many(1, n, 'pass'));
  const s = computeSummary([...others, ...many(20, 7, 'fail'), ...many(15, 7, 'pass'), ...many(5, 7, 'fail')], new Map(), title);
  expect(chapterOf(s, 7)).toMatchObject({ attempts: 40, passed: 15 });
  expect(s.today).toEqual([expect.objectContaining({
    chapter: 7, priority: 0.25, reason: 'Superato il 75% degli ultimi tentativi', recentAttempts: 20, recentPassed: 15,
  })]);
});

test('today: il contributo delle domande dovute si ferma a 0.5, una sola si scrive al singolare, tutto superato = vuoto', () => {
  const all = Array.from({ length: 13 }, (_, i) => i + 1).flatMap((n) => many(1, n, 'pass'));
  expect(computeSummary(all, new Map(), title).today).toEqual([]);
  const s = computeSummary(all, new Map([[2, 40], [9, 1]]), title);
  expect(s.today.map((t) => [t.chapter, t.priority, t.reason])).toEqual([
    [2, 0.5, 'Superato il 100% degli ultimi tentativi · 40 domande da ripassare'],
    [9, 0.05, 'Superato il 100% degli ultimi tentativi · 1 domanda da ripassare'],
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
  const bank = { byChapter: (n: number) => (n === 5 ? [{ id: 'due' }, { id: 'non-due' }, { id: 'mai' }] : []) } as unknown as ProgressRoutesDeps['bank'];
  const s = await summaryWith({ bank }, (store) => {
    store.setBox('due', { box: 1, lastReview: new Date().toISOString() });
    store.setBox('non-due', { box: 5, lastReview: new Date().toISOString() });
    store.setBox('coda-monitor', { box: 1, lastReview: new Date().toISOString() });
  });
  expect(s.today[0]).toMatchObject({ chapter: 5, due: 1 });
});

test('route: titoli dai moduli, id se il modulo non lo conosce', async () => {
  const modules = [{ kind: 'script', list: () => [{ id: 's01', title: 'Conta righe' }] }] as unknown as ProgressRoutesDeps['modules'];
  const s = await summaryWith({ modules }, (store) => {
    store.addAttempt(a('script', 's01', 12, 'fail'));
    store.addAttempt(a('script', 'sparito', 12, 'fail'));
  });
  expect(s.mostFailed.map((m) => m.title)).toEqual(['Conta righe', 'sparito']);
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
