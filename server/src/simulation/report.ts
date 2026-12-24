/** Report di una simulazione: punteggi per capitolo e per tipo, capitoli da ripassare. */
import {
  CHAPTERS, chapterTitle, obsidianLink, scheduling as schedulingModule,
  type CodeKind, type ExerciseKind, type FieldResult, type GradeReport, type SimulationReport, type SimulationSpec, type TheoryAnswerResult,
} from '@so/shared';
import { isExtraQuestion } from '../theory/bank.ts';

const LATE_TOLERANCE_MS = 30_000;
const WEAK_RATIO = 0.6;
const KIND_ORDER: ExerciseKind[] = ['script', 'program', 'monitor', 'r', 'theory', 'numeric'];

export function buildReport(
  spec: SimulationSpec,
  code: SimulationReport['code'],
  theory: TheoryAnswerResult[],
  chapterOf: (kind: CodeKind, id: string) => number,
  theoryChapter: (qid: string) => number,
  submittedAt: string,
  scheduling?: FieldResult[],
): SimulationReport {
  // Un punto per ogni esercizio e per ogni domanda; ciò che il computer non ha potuto correggere non conta.
  // `chapter: null`: le domande extra contano nel totale ma in nessun capitolo, come sulla dashboard.
  const points: { kind: ExerciseKind; chapter: number | null; passed: boolean }[] = [
    ...[code.script, ...code.programs, code.monitor].filter((r): r is GradeReport => r !== null && !r.infrastructure)
      .map((r) => ({ kind: r.kind, chapter: chapterOf(r.kind, r.exerciseId), passed: r.outcome === 'pass' })),
    ...theory.map((t) => ({ kind: 'theory' as const, chapter: isExtraQuestion(t.questionId) ? null : theoryChapter(t.questionId), passed: t.correct })),
    ...(scheduling ? [{ kind: 'numeric' as const, chapter: schedulingModule.chapter, passed: scheduling.every((f) => f.ok) }] : []),
  ];
  const score = (ps: typeof points) => ({ passed: ps.filter((p) => p.passed).length, total: ps.length });

  const chapters = [...new Set(points.flatMap((p) => p.chapter ?? []))].sort((a, b) => a - b);
  const byChapter = chapters.map((chapter) => ({ chapter, title: chapterTitle(chapter), ...score(points.filter((p) => p.chapter === chapter)) }));
  return {
    id: spec.id, mode: spec.mode,
    late: Date.parse(submittedAt) > Date.parse(spec.deadline) + LATE_TOLERANCE_MS,
    code, theory, ...(scheduling && { scheduling }), byChapter,
    byKind: KIND_ORDER.map((kind) => ({ kind, ...score(points.filter((p) => p.kind === kind)) })).filter((k) => k.total > 0),
    weak: byChapter
      .map(({ chapter, title, passed, total }) => ({ chapter, title, ratio: passed / total, link: obsidianLink(CHAPTERS[chapter - 1]!.note) }))
      .filter((w) => w.ratio < WEAK_RATIO)
      .sort((a, b) => a.ratio - b.ratio || a.chapter - b.chapter),
  };
}
