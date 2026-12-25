/** Riepilogo dei progressi: funzioni pure sui tentativi, senza orologio né I/O. */
import {
  lessonPath, MIN_EVIDENCE, obsidianLink, passPercent, SUBJECTS,
  type Attempt, type ExerciseKind, type ProgressSummary, type SubjectProfile,
} from '@so/shared';
import { isExtraQuestion, type TheoryBank } from '../theory/bank.ts';
import { dueQuestions, type LeitnerState } from '../theory/leitner.ts';

export type { ProgressSummary };

const KINDS: readonly ExerciseKind[] = ['script', 'program', 'monitor', 'theory', 'numeric'];
/** Quanti tentativi recenti di un capitolo contano per decidere cosa ripassare. */
const RECENT = 20;
const MOST_FAILED = 5;
const TODAY = 3;
/** Sopra questa priorità un capitolo provato è da riprendere prima di aprirne altri. */
const WEAK = 0.3;

/**
 * Un `error` salvato non dice se è colpa del codice o del computer, quindi non conta. La route degli esercizi salva
 * come `fail` gli errori dello studente (compilazione) e non salva quelli del computer.
 */
const counted = (attempts: Attempt[]): Attempt[] => attempts.filter((a) => a.outcome !== 'error');
/** I capitoli per cui conta un tentativo: di solito il suo, ma un esercizio può toccarne altri. */
export type ChaptersOf = (attempt: Attempt) => readonly number[];
const ownChapter: ChaptersOf = (a) => [a.chapter];
const inChapters = (attempts: Attempt[]): Attempt[] => attempts.filter((a) => !(a.kind === 'theory' && isExtraQuestion(a.exerciseId)));
const passedOf = (attempts: Attempt[]): number => attempts.filter((a) => a.outcome === 'pass').length;
const count = (attempts: Attempt[]) => ({ attempts: attempts.length, passed: passedOf(attempts) });

/** Le domande che il quiz di ripasso di ogni capitolo serve: non quelle extra né le code dei monitor. */
export function dueByChapter(bank: TheoryBank, boxes: Map<string, LeitnerState>, now: string, { chapters } = SUBJECTS.so): Map<number, number> {
  return new Map(chapters.map(({ n }) => [n, dueQuestions(bank.byChapter(n).map((q) => q.id), boxes, now).length]));
}

export interface ChapterPriority {
  chapter: number;
  /** Tentativi e superati fra gli ultimi 20 del capitolo. */
  attempts: number;
  passed: number;
  priority: number;
  due: number;
}

/**
 * Quanto serve riprendere ciascun capitolo della materia. La quota di fallimenti è stimata come se i tentativi che mancano
 * a 5 fossero per metà falliti (nessuno: 0,5; un superato: 0,4), più 0,05 per domanda dovuta fino a 0,5.
 * `attempts` in ordine di tempo crescente.
 */
export function chapterPriorities(attempts: Attempt[], due: Map<number, number>, { chapters } = SUBJECTS.so, chaptersOf = ownChapter): ChapterPriority[] {
  const all = inChapters(counted(attempts));
  return chapters.map(({ n }) => {
    const recent = all.filter((a) => chaptersOf(a).includes(n)).slice(-RECENT);
    const { attempts: tries, passed } = count(recent);
    const estimate = (tries - passed + 0.5 * Math.max(0, MIN_EVIDENCE - tries)) / Math.max(tries, MIN_EVIDENCE);
    const questions = due.get(n) ?? 0;
    const priority = Math.round((estimate + Math.min(0.5, 0.05 * questions)) * 100) / 100;
    return { chapter: n, attempts: tries, passed, priority, due: questions };
  });
}

/** I tre da fare oggi. I mai provati ne occupano al massimo uno se almeno due capitoli provati sono deboli. */
function pickToday(chapters: ChapterPriority[]): ChapterPriority[] {
  const sorted = chapters.filter((c) => c.priority > 0).sort((a, b) =>
    b.priority - a.priority || (b.attempts - b.passed) - (a.attempts - a.passed) || a.attempts - b.attempts || a.chapter - b.chapter);
  let untried = sorted.filter((c) => c.attempts > 0 && c.priority > WEAK).length >= 2 ? 1 : TODAY;
  return sorted.filter((c) => c.attempts > 0 || untried-- > 0).slice(0, TODAY);
}

/** Ogni esito diverso da `pass` è un fallimento. `titles` dà `null` per un esercizio che non esiste più. */
function mostFailed(attempts: Attempt[], titles: (kind: string, id: string) => string | null): ProgressSummary['mostFailed'] {
  type Group = Omit<ProgressSummary['mostFailed'][number], 'title'>;
  const groups = new Map<string, Group>();
  for (const { kind, exerciseId, outcome, simulationId } of attempts) {
    if (kind === 'theory') continue;
    const key = `${kind}/${exerciseId}`;
    const group = groups.get(key) ?? { kind, exerciseId, fails: 0, attempts: 0, recovered: false };
    group.attempts++;
    if (outcome !== 'pass') group.fails++;
    // Solo R: il riepilogo di Sistemi Operativi non cambia.
    if (outcome !== 'pass' && kind === 'r' && simulationId !== null) group.inExam = (group.inExam ?? 0) + 1;
    group.recovered = outcome === 'pass';
    groups.set(key, group);
  }
  return [...groups.values()]
    .filter((g) => g.fails > 0)
    .flatMap((g) => {
      const title = titles(g.kind, g.exerciseId);
      return title === null ? [] : [{ ...g, title }];
    })
    .sort((a, b) => Number(a.recovered) - Number(b.recovered) || b.fails - a.fails || b.fails / b.attempts - a.fails / a.attempts
      || a.exerciseId.localeCompare(b.exerciseId) || a.kind.localeCompare(b.kind))
    .slice(0, MOST_FAILED);
}

/**
 * `attempts` in ordine di tempo crescente (come `listAttempts`). `due`: domande di teoria da ripassare per capitolo.
 * `unstudied`: per i capitoli con le tappe tutte da fare, la sezione della prima.
 */
export function computeSummary(
  attempts: Attempt[],
  due: Map<number, number>,
  titles: (kind: string, id: string) => string | null,
  unstudied: Map<number, string> = new Map(),
  extraDue: ProgressSummary['extraDue'] = [],
  subject: SubjectProfile = SUBJECTS.so,
  chaptersOf: ChaptersOf = ownChapter,
): ProgressSummary {
  const all = counted(attempts);
  const chapters = inChapters(all);

  const today = pickToday(chapterPriorities(all, due, subject, chaptersOf)).map((c) => {
    const { title, note } = subject.chapters[c.chapter - 1]!;
    const first = c.attempts === 0 ? unstudied.get(c.chapter) : undefined;
    const why = c.attempts > 0 ? `Superato: ${passPercent(c.passed, c.attempts)}%`
      : first !== undefined ? 'Da studiare' : 'Mai esercitato';
    return {
      chapter: c.chapter, title, priority: c.priority, due: c.due,
      recentAttempts: c.attempts, recentPassed: c.passed,
      reason: c.due > 0 ? `${why} · ${c.due} ${c.due === 1 ? 'domanda' : 'domande'} da ripassare` : why,
      link: first === undefined ? `${subject.prefix}/studia/${c.chapter}` : lessonPath(c.chapter, first, false, subject.prefix),
      noteLink: obsidianLink(note),
    };
  });

  return {
    byChapter: subject.chapters.map(({ n, title }) => {
      const c = count(chapters.filter((a) => chaptersOf(a).includes(n)));
      return { chapter: n, title, ...c, passRate: c.attempts === 0 ? null : c.passed / c.attempts, due: due.get(n) ?? 0 };
    }),
    byKind: [...KINDS, ...(all.some((a) => a.kind === 'r') ? ['r' as const] : [])].map((kind) => ({ kind, ...count(all.filter((a) => a.kind === kind)) })),
    mostFailed: mostFailed(all, titles),
    today,
    extraDue,
  };
}
