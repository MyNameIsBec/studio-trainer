/** Le rotte comuni montate per materia: stessi indirizzi sotto il prefisso, dati separati. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { SUBJECTS, type SubjectId, type SubjectOverview } from '@so/shared';
import { buildApp } from '../../src/app.ts';
import { loadConfig, type Config } from '../../src/config.ts';
import type { CodeExerciseModule } from '../../src/exercises/types.ts';
import { openStore, type ProgressStore } from '../../src/store/db.ts';
import { openSubject, progressFile, type SubjectContext } from '../../src/subjects/context.ts';
import { loadTheoryBank } from '../../src/theory/bank.ts';

let tmp: string;
let config: Config;
let soStore: ProgressStore;
let subjects: SubjectContext[];
let app: FastifyInstance;

const question = (id: string, sezione: string, over: object = {}) => ({
  id, type: 'mcq', sezione, origine: 'sezione', stem: `Domanda ${id}?`, options: ['A', 'B', 'C', 'D'], correct: [1], spiegazione: 'Una spiegazione abbastanza lunga.', ...over,
});
const writeTheory = (dir: string, note: string, questions: object[], chapter = 3) => {
  fs.mkdirSync(path.join(dir, 'theory'), { recursive: true });
  fs.writeFileSync(path.join(dir, `theory/cap0${chapter}.json`), JSON.stringify({ chapter, title: 'Capitolo', note, questions }));
};
/** Un esercizio con lo stesso id in ogni materia. */
const fakeModule = (outcome: 'pass' | 'fail'): CodeExerciseModule => {
  const summary = { id: 'e1', kind: 'script' as const, title: 'Esercizio', chapter: 3, family: 'bash', study: ['3.5'] };
  return {
    kind: 'script', list: () => [summary],
    view: (id) => (id === 'e1' ? { ...summary, trace: '', originalTrace: '', starter: '', language: 'bash', fileName: 'x.sh', source: { note: '', section: '', link: '' }, hintCount: 1 } : null),
    grade: async (exerciseId) => ({ exerciseId, kind: 'script', outcome, checks: [], warnings: [], notices: [], durationMs: 1 }),
    solution: () => ({ code: '', notes: [], errata: [] }), hint: () => 'idea', chapterOf: (id) => (id === 'e1' ? 3 : null),
  };
};

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'so-subjects-'));
  config = { ...loadConfig({ SO_DATA_DIR: path.join(tmp, 'data'), SO_CONTENT_DIR: path.join(tmp, 'content') }), webDist: path.join(tmp, 'nope') };
  writeTheory(config.contentDir, SUBJECTS.so.chapters[2]!.note, [question('c03-q001', '3')]);
  writeTheory(path.join(config.contentDir, 'statistica'), SUBJECTS.statistica.chapters[2]!.note, [question('c03-q001', '3.5'), question('c03-q002', '3.6')]);
  soStore = openStore(':memory:');
  subjects = [openSubject(config, SUBJECTS.statistica, [fakeModule('fail')]), openSubject(config, SUBJECTS.fisica)];
  app = buildApp({ config, store: soStore, bank: loadTheoryBank(path.join(config.contentDir, 'theory')), modules: [fakeModule('pass')], subjects });
});
afterEach(async () => {
  await app.close();
  for (const s of subjects) s.store.close();
  soStore.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});

const get = (url: string) => app.inject(url);
const post = (url: string, payload: object) => app.inject({ method: 'POST', url, payload });
const overview = async (id: SubjectId) => ((await get('/api/subjects')).json() as SubjectOverview[]).find((s) => s.id === id)!;

test('percorso e lezione di Statistica, con sezioni numerate per capitolo', async () => {
  const paths = (await get('/api/statistica/study')).json();
  expect(paths.map((p: { title: string }) => p.title)).toEqual(SUBJECTS.statistica.chapters.map((c) => c.title));
  const lesson = (await get('/api/statistica/study/3/3.6')).json();
  expect(lesson).toMatchObject({ chapter: 3, sezione: '3.6', title: 'Stima Puntuale' });
  // La 3.7 è esclusa: dopo la 3.6 viene la 3.8, e chiederla non la mostra.
  expect(lesson.next).toBe('3.8');
  expect((await get('/api/statistica/study/3/3.7')).statusCode).toBe(404);
  // Il laboratorio del capitolo 3 è di Sistemi Operativi.
  expect(JSON.stringify(paths)).not.toContain('lab.');
  expect((await get('/api/statistica/study/6/6.1')).json().error).toContain('da 1 a 5');
});

test('stesso capitolo e stessi id in due materie: progressi separati', async () => {
  await post('/api/statistica/theory/answer', { questionId: 'c03-q001', selected: [1] });
  await post('/api/statistica/study/3/3.6/status', { status: 'fatta' });
  await post('/api/statistica/exercises/script/e1/grade', { source: 'x' });
  await get('/api/statistica/exercises/script/e1/hints/1');
  await post('/api/statistica/theory/flag', { questionId: 'c03-q001', reason: 'ambigua' });
  expect([soStore.listAttempts(), soStore.listLessons(), soStore.listHelp(), soStore.listFlags(), [...soStore.allBoxes()]]).toEqual([[], [], [], [], []]);

  await post('/api/exercises/script/e1/grade', { source: 'x' });
  const [statistica, fisica] = subjects.map((s) => s.store);
  expect(soStore.listAttempts().map((a) => a.outcome)).toEqual(['pass']);
  expect(statistica!.listAttempts().map((a) => [a.exerciseId, a.outcome])).toEqual([['c03-q001', 'pass'], ['e1', 'fail']]);
  expect(statistica!.listLessons()).toMatchObject([{ chapter: 3, sezione: '3.6', status: 'fatta' }]);
  expect(fisica!.listAttempts()).toEqual([]);
  expect(fs.existsSync(path.join(config.dataDir, 'statistica/progress.sqlite'))).toBe(true);
  expect(progressFile(config, 'so')).toBe(path.join(config.dataDir, 'progress.sqlite'));
});

test('ogni collegamento composto dal server porta nella sua materia', async () => {
  const s = (await get('/api/statistica/progress/summary')).json();
  expect(s.byChapter).toHaveLength(5);
  expect(s.today.length).toBeGreaterThan(0);
  for (const t of s.today) {
    expect(t.link).toMatch(/^\/statistica\/studia\//);
    expect(decodeURIComponent(t.noteLink)).toContain('file=Statistica/');
  }
  // Provato ma debole: l'altro ramo del link.
  await post('/api/statistica/theory/answer', { questionId: 'c03-q001', selected: [0] });
  const again = (await get('/api/statistica/progress/summary')).json();
  expect(again.today.find((t: { chapter: number }) => t.chapter === 3).link).toBe('/statistica/studia/3');
  expect((await get('/api/statistica/exercises/script/e1')).json().studyLinks).toMatchObject([{ chapter: 3, sezione: '3.5', title: expect.stringContaining('Riepilogo') }]);
});

test('limiti dei capitoli dal profilo della materia', async () => {
  const attempt = { kind: 'numeric', exerciseId: 'x', chapter: 6, outcome: 'pass', durationMs: 0, simulationId: null };
  expect((await post('/api/statistica/attempts', attempt)).statusCode).toBe(400);
  expect((await post('/api/fisica/attempts', attempt)).statusCode).toBe(201);
  expect((await get('/api/statistica/theory/quiz?chapter=6')).statusCode).toBe(400);
  expect((await get('/api/statistica/theory/quiz?chapter=3')).json()).toHaveLength(2);
});

test('piano e simulazione sono solo di Sistemi Operativi', async () => {
  for (const url of ['/plan', '/simulations']) {
    expect((await get(`/api${url}`)).statusCode, url).toBe(200);
    expect((await get(`/api/statistica${url}`)).statusCode, url).toBe(404);
  }
});

test('senza contenuti la materia si apre lo stesso e dice che cosa manca', async () => {
  for (const url of ['/study', '/theory/chapters', '/exercises', '/progress/summary']) expect((await get(`/api/fisica${url}`)).statusCode, url).toBe(200);
  const fisica = await overview('fisica');
  expect(fisica.missing).toEqual(['Manca la cartella dei contenuti: content/fisica.', 'Non ci sono ancora domande di teoria.', 'Non ci sono ancora esercizi.']);
  expect(fisica).toMatchObject({ examDate: null, started: false, resume: { chapter: 1, sezione: '1.1' }, questions: false, exercises: false });
  expect(await overview('statistica')).toMatchObject({ missing: [], questions: true, exercises: true });
  // La Dashboard propone un quiz solo dove c'è.
  expect((await get('/api/fisica/progress/summary')).json().noQuiz).toBe(true);
  for (const base of ['/api', '/api/statistica']) expect((await get(`${base}/progress/summary`)).json(), base).not.toHaveProperty('noQuiz');
});

test('un file di domande guasto non ferma l’app: la materia si apre senza domande e dice quale file', async () => {
  const theory = path.join(config.contentDir, 'fisica/theory');
  fs.mkdirSync(theory, { recursive: true });
  const cases: [string, string][] = [['{guasta', 'JSON non leggibile'], [JSON.stringify({ chapter: 99, title: 'X', note: 'x', questions: [] }), 'chapter']];
  for (const [text, reason] of cases) {
    fs.writeFileSync(path.join(theory, 'cap01.json'), text);
    const broken = openSubject({ ...config, dataDir: path.join(tmp, 'altri-dati') }, SUBJECTS.fisica);
    const other = buildApp({ config, store: soStore, bank: subjects[0]!.bank, subjects: [broken] });
    const { missing, questions, resume } = ((await other.inject('/api/subjects')).json() as SubjectOverview[]).find((s) => s.id === 'fisica')!;
    expect(missing).toEqual([expect.stringContaining('cap01.json'), 'Non ci sono ancora esercizi.']);
    expect(missing[0]).toContain(reason);
    expect(missing[0]).not.toContain(tmp);
    expect({ questions, chapter: resume?.chapter }).toEqual({ questions: false, chapter: 1 });
    expect((await other.inject('/api/fisica/theory/chapters')).statusCode).toBe(200);
    expect((await other.inject('/api/study')).statusCode).toBe(200);
    await other.close();
    broken.store.close();
  }
});

test('pagina iniziale: avanzamento, da dove continuare e data d’esame, senza creare il piano del giorno', async () => {
  await post('/api/statistica/study/1/1.1/status', { status: 'fatta' });
  subjects[0]!.store.setSetting('study', JSON.stringify({ examDate: '2027-01-20', minutesPerDay: 60 }));
  subjects[1]!.store.setSetting('study', '{guasta');
  expect(await overview('statistica')).toMatchObject({ examDate: '2027-01-20', started: true, steps: { done: 1 }, resume: { chapter: 1, sezione: '1.2' } });
  expect((await overview('fisica')).examDate).toBeNull();
  expect(soStore.getSetting('plan-day')).toBeNull();
});

test('note introvabili: la pagina iniziale risponde per ogni materia e lo dice', async () => {
  const other = buildApp({ config: { ...config, vaultDir: path.join(tmp, 'senza-note') }, store: soStore, bank: subjects[0]!.bank, subjects });
  const all = (await other.inject('/api/subjects')).json() as SubjectOverview[];
  expect(all.map((s) => s.id)).toEqual(['so', 'statistica', 'fisica']);
  for (const s of all) expect(s).toMatchObject({ resume: null, steps: { done: 0, total: 0 }, missing: expect.arrayContaining([expect.stringContaining('Cartella delle note non trovata')]) });
  await other.close();
});

test('banca di una materia: argomenti, sezioni e laboratorio sono quelli del suo profilo', () => {
  const load = (questions: object[]) => {
    const dir = fs.mkdtempSync(path.join(tmp, 'banca-'));
    writeTheory(dir, 'Statistica/x.md', questions);
    return () => loadTheoryBank(path.join(dir, 'theory'), SUBJECTS.statistica);
  };
  expect(load([question('c03-q001', '3.5', { topic: 'intervalli-test' })])().get('c03-q001')?.topic).toBe('intervalli-test');
  expect(load([question('c03-q001', '3.5', { topic: 'deadlock' })])).toThrow('argomento sconosciuto');
  expect(load([question('c03-q001', '3.5', { topic: 'anova' })])).toThrow('anova è del capitolo 5, non 3');
  expect(load([question('c03-q001', 'lab.1')])).toThrow('sezione non valida');
  expect(load([question('c03-q001', '3.5', { monitor: 'm01' })])).toThrow('domande di coda');
});

const erratum = (over: object = {}) => ({ voce: 'v1', tipo: 'errore', capitolo: 3, sezioni: ['3.6'], nota: 'scrive «a»', giusto: 'è b', ...over });
const reopen = async (errata: string) => {
  fs.writeFileSync(path.join(config.contentDir, 'statistica/errata.json'), errata);
  await app.close();
  subjects[0]!.store.close();
  subjects[0] = openSubject(config, SUBJECTS.statistica, [fakeModule('fail')]);
  app = buildApp({ config, store: soStore, bank: loadTheoryBank(path.join(config.contentDir, 'theory')), modules: [fakeModule('pass')], subjects });
};

test('gli errori della nota arrivano con la loro lezione, prima delle precisazioni, e solo lì', async () => {
  await reopen(JSON.stringify({ voci: [
    erratum({ voce: 'p', tipo: 'precisazione', nota: 'scrive «c»' }), erratum(), erratum({ voce: 'v2', sezioni: ['3.5'] }),
    erratum({ voce: 'esame svolto', capitolo: undefined, sezioni: undefined }),
  ] }));
  expect((await get('/api/statistica/study/3/3.6')).json().errata).toEqual([
    { tipo: 'errore', sezioni: ['3.6'], nota: 'scrive «a»', giusto: 'è b' },
    { tipo: 'precisazione', sezioni: ['3.6'], nota: 'scrive «c»', giusto: 'è b' },
  ]);
  for (const url of ['/api/statistica/study/3/3.8', '/api/study/3/3.1']) {
    const lesson = (await get(url)).json();
    expect(lesson.markdown, url).toBeTruthy();
    expect(lesson, url).not.toHaveProperty('errata');
  }
});

test('un errata.json guasto toglie solo gli avvisi, e lo si dice', async () => {
  await reopen(JSON.stringify({ voci: [erratum({ sezioni: ['4.1'] })] }));
  const lesson = (await get('/api/statistica/study/3/3.6')).json();
  expect(lesson.markdown).toBeTruthy();
  expect(lesson).not.toHaveProperty('errata');
  expect((await get('/api/statistica/theory/quiz?chapter=3')).json()).toHaveLength(2);
  const { missing } = await overview('statistica');
  expect(missing.filter((m) => m.includes('errata.json'))).toEqual([expect.stringMatching(/^Avvisi sugli errori delle note non caricati: errata\.json: /)]);
  expect(missing.join()).not.toContain(config.contentDir);
});

test('un errata.json guasto non nasconde che mancano le domande', async () => {
  fs.rmSync(path.join(config.contentDir, 'statistica/theory'), { recursive: true });
  await reopen('{ rotto');
  expect((await overview('statistica')).missing).toContain('Non ci sono ancora domande di teoria.');
});
