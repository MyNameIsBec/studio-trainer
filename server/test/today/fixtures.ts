/** Due materie in piccolo, con la forma di quelle vere: Statistica (R e calcolo) e Fisica (solo calcolo). */
import type { Attempt, CalcSummary, ChapterPath, ExerciseSummary, PathStep } from '@so/shared';
import type { OralExams } from '../../src/oral/exams.ts';
import type { OralQuestionInfo } from '../../src/today/context.ts';
import type { WrittenExams } from '../../src/today/rehearsal.ts';
import type { SubjectInput } from '../../src/today/subject.ts';

export const NOW = '2027-01-04T09:00:00.000Z';
export const TODAY = '2027-01-04';
export const day = (n: number): string => new Date(Date.parse(TODAY) + n * 86_400_000).toISOString().slice(0, 10);
export const at = (n: number): string => `${day(n)}T10:00:00.000Z`;

export const step = (sezione: string, over: Partial<PathStep> = {}): PathStep =>
  ({ sezione, sezioni: [sezione], title: `T${sezione}`, minutes: 5, status: 'da-fare', optional: false, questions: 2, practice: 0, ...over });
export const paths = (chapters: number, steps: number, done = false): ChapterPath[] => Array.from({ length: chapters }, (_, c) => ({
  chapter: c + 1, title: `Capitolo ${c + 1}`,
  steps: Array.from({ length: steps }, (_x, s) => step(`${c + 1}.${s + 1}`, done ? { status: 'fatta', at: at(-9) } : {})),
}));
const APPELLI = ['2026-01-22', '2026-02-05', '2026-04-10', '2026-06-25', '2026-07-06'];
export const CHAPTER = [1, 2, 5, 3];
export const rExercises: ExerciseSummary[] = APPELLI.flatMap((d) => CHAPTER.map((chapter, i) => ({
  id: `${d}-e${i + 1}`, kind: 'r' as const, title: `${d} E${i + 1}`, chapter, family: `f${i + 1}`, exam: `Appello ${d}`, study: [`${chapter}.4`, `${chapter}.2`],
})));
export const calcExercises = (chapters: number): CalcSummary[] => Array.from({ length: chapters * 3 }, (_, i) => {
  const chapter = (i % chapters) + 1;
  return { id: `k${i}`, title: `Calcolo ${i}`, chapter, study: [`${chapter}.3`] };
});
export const questions = (chapters: number) => Array.from({ length: chapters * 20 }, (_, i) => ({ id: `q${i}`, chapter: (i % chapters) + 1, sezione: `${(i % chapters) + 1}.1` }));
/** Domande scadute. */
export const due = (n: number): SubjectInput['boxes'] => new Map(Array.from({ length: n }, (_, i) => [`q${i}`, { box: 1 as const, lastReview: at(-3) }]));

export const exams = (over: Partial<WrittenExams> = {}): WrittenExams => ({
  held: ['2026-06-25', '2026-07-06'].map((key) => ({ key, label: `Appello ${key}` })), mixed: true, lastDay: null, lastStart: over.lastDay ?? null, open: null, ...over,
});
/** Due domande d'orale per capitolo. */
export const oralQuestions = (chapters: number): OralQuestionInfo[] => Array.from({ length: chapters * 2 }, (_, i) => {
  const chapter = Math.floor(i / 2) + 1;
  return { id: `o${i}`, question: `Orale ${i}?`, chapter, study: [`${chapter}.${(i % 2) + 1}`] };
});
export const oral = (over: Partial<OralExams> = {}): SubjectInput['oral'] => ({ questions: oralQuestions(8), exams: { lastDay: null, halfway: false, ...over } });

export const statistica = (over: Partial<SubjectInput> = {}): SubjectInput => ({
  id: 'statistica', examDate: null, attempts: [], help: [], r: rExercises, calc: calcExercises(3), questions: questions(5), boxes: new Map(), lessons: paths(5, 10), lessonProblems: [], exams: exams(), ...over,
});
export const fisica = (over: Partial<SubjectInput> = {}): SubjectInput => ({
  id: 'fisica', examDate: null, attempts: [], help: [], r: [], calc: calcExercises(8), questions: questions(8), boxes: new Map(), lessons: paths(8, 6), lessonProblems: [], ...over,
});
export const attempt = (over: Partial<Attempt> = {}): Attempt =>
  ({ kind: 'r', exerciseId: '2026-01-22-e2', chapter: 2, outcome: 'pass', durationMs: 0, at: at(-1), simulationId: null, ...over });
