import { expect, test } from 'vitest';
import type { CodeKind, GradeReport, Outcome, SimulationSpec, TheoryAnswerResult } from '@so/shared';
import { buildReport } from '../../src/simulation/report.ts';

const spec: SimulationSpec = {
  id: 'sim-completo-1-x', seed: 1, mode: 'completo', startedAt: '2026-12-23T10:00:00.000Z', deadline: '2026-12-23T12:30:00.000Z',
  durationMin: 150, script: 's1', programs: ['f1'], monitor: 'm1', monitorFollowUp: [], theoryBlocks: [],
};
const graded = (kind: CodeKind, exerciseId: string, outcome: Outcome): GradeReport =>
  ({ kind, exerciseId, outcome, checks: [], warnings: [], notices: [], durationMs: 1 });
const code = { script: graded('script', 's1', 'pass'), programs: [graded('program', 'f1', 'fail')], monitor: graded('monitor', 'm1', 'pass') };
const ans = (questionId: string, correct: boolean): TheoryAnswerResult =>
  ({ questionId, correct, correctIndices: [0], spiegazione: 'x', sezione: '1.1', link: '', box: 1 });
const chapterOf = (kind: CodeKind): number => ({ script: 12, program: 3, monitor: 11, r: 1 })[kind];
const thCh = (id: string): number => Number(id.slice(1, 3));
const plus = (iso: string, s: number) => new Date(Date.parse(iso) + s * 1000).toISOString();

test('capitoli e tipi: un esercizio conta 1 su 1, weak sotto 0.6 ordinati per rapporto', () => {
  const r = buildReport(spec, code, [ans('c07-q001', false), ans('c07-q002', false), ans('c03-q001', true)], chapterOf, thCh, spec.startedAt);
  expect(r).toMatchObject({ id: spec.id, mode: 'completo', late: false });
  expect(r.byChapter.map((c) => [c.chapter, c.passed, c.total])).toEqual([[3, 1, 2], [7, 0, 2], [11, 1, 1], [12, 1, 1]]);
  expect(r.byChapter[0]!.title).toBe('Processi');
  expect(r.weak.map((w) => [w.chapter, w.ratio])).toEqual([[7, 0], [3, 0.5]]);
  expect(r.weak[0]!.link).toContain('07%20-%20Gestione%20della%20Memoria%20Virtuale');
  expect(r.byKind).toEqual([
    { kind: 'script', passed: 1, total: 1 }, { kind: 'program', passed: 0, total: 1 },
    { kind: 'monitor', passed: 1, total: 1 }, { kind: 'theory', passed: 1, total: 3 },
  ]);
});

test('weak: a pari rapporto conta il capitolo, 0.6 non è debole; le parti assenti non compaiono', () => {
  const five = [true, true, true, false, false].map((ok, i) => ans(`c05-q00${i}`, ok));
  const r = buildReport(spec, { script: null, programs: [], monitor: null }, [ans('c09-q001', false), ans('c02-q001', false), ...five], chapterOf, thCh, spec.startedAt);
  expect(r.weak.map((w) => w.chapter)).toEqual([2, 9]);
  expect(r.byKind).toEqual([{ kind: 'theory', passed: 3, total: 7 }]);
});

test('late solo oltre deadline + 30 s', () => {
  const at = (s: number) => buildReport(spec, code, [], chapterOf, thCh, plus(spec.deadline, s)).late;
  expect([at(-1), at(30), at(31)]).toEqual([false, false, true]);
});

test('una parte non corretta per un guasto del computer non è né al numeratore né al denominatore', () => {
  const broken = { ...code, script: { ...graded('script', 's1', 'error'), infrastructure: true } };
  const r = buildReport(spec, broken, [], chapterOf, thCh, spec.startedAt);
  expect(r.byKind.map((k) => [k.kind, k.passed, k.total])).toEqual([['program', 0, 1], ['monitor', 1, 1]]);
  expect(r.byChapter.map((c) => c.chapter)).toEqual([3, 11]);
  expect(r.code.script).toBe(broken.script);
});

test('scheduling: un punto del capitolo 13, superato solo con tutti i campi giusti; assente se non c’era', () => {
  const none = { script: null, programs: [], monitor: null };
  const field = (ok: boolean) => ({ field: 'timeline[0]', expected: 'P1', actual: ok ? 'P1' : '', ok });
  const wrong = buildReport(spec, none, [], chapterOf, thCh, spec.startedAt, [field(true), field(false)]);
  expect(wrong.byChapter).toMatchObject([{ chapter: 13, passed: 0, total: 1 }]);
  expect(wrong.byKind).toEqual([{ kind: 'numeric', passed: 0, total: 1 }]);
  expect(wrong.weak.map((w) => w.chapter)).toEqual([13]);
  expect(wrong.scheduling).toEqual([field(true), field(false)]);
  expect(buildReport(spec, none, [], chapterOf, thCh, spec.startedAt, [field(true)]).byKind).toEqual([{ kind: 'numeric', passed: 1, total: 1 }]);
  expect('scheduling' in buildReport(spec, code, [], chapterOf, thCh, spec.startedAt)).toBe(false);
});

test('le domande extra contano nel totale e nella teoria, ma non nel capitolo a cui sono appese (come sulla dashboard)', () => {
  const none = { script: null, programs: [], monitor: null };
  const chapter = (id: string) => (id.startsWith('x') ? 8 : thCh(id));
  const extra = [ans('x01-q001', false), ans('x01-q002', false)];
  const r = buildReport(spec, none, [...extra, ans('c08-q001', true)], chapterOf, chapter, spec.startedAt);
  expect(r.byChapter).toMatchObject([{ chapter: 8, passed: 1, total: 1 }]);
  expect(r.weak).toEqual([]);
  expect(r.byKind).toEqual([{ kind: 'theory', passed: 1, total: 3 }]);
  expect(buildReport(spec, none, extra, chapterOf, chapter, spec.startedAt).byChapter).toEqual([]);
});
