/** Riepilogo dei progressi: funzione pura sui tentativi, senza orologio né I/O. */
import {
  CHAPTERS, lessonPath, obsidianLink,
  type Attempt, type ExerciseKind, type ProgressSummary,
} from '@so/shared';

export type { ProgressSummary };

const KINDS: readonly ExerciseKind[] = ['script', 'program', 'monitor', 'theory', 'numeric'];
/** Quanti tentativi recenti di un capitolo contano per decidere cosa ripassare. */
const RECENT = 20;
const MOST_FAILED = 5;
const TODAY = 3;

const passedOf = (attempts: Attempt[]): number => attempts.filter((a) => a.outcome === 'pass').length;
const count = (attempts: Attempt[]) => ({ attempts: attempts.length, passed: passedOf(attempts) });

/** Ogni esito diverso da `pass` è un fallimento: anche un errore di compilazione (`error`). */
function mostFailed(attempts: Attempt[], titles: (kind: string, id: string) => string): ProgressSummary['mostFailed'] {
  const groups = new Map<string, ProgressSummary['mostFailed'][number]>();
  for (const { kind, exerciseId, outcome } of attempts) {
    if (kind === 'theory') continue;
    const key = `${kind}/${exerciseId}`;
    const group = groups.get(key) ?? { kind, exerciseId, title: '', fails: 0, attempts: 0 };
    group.attempts++;
    if (outcome !== 'pass') group.fails++;
    groups.set(key, group);
  }
  return [...groups.values()]
    .filter((g) => g.fails > 0)
    .sort((a, b) => b.fails - a.fails || b.fails / b.attempts - a.fails / a.attempts
      || a.exerciseId.localeCompare(b.exerciseId) || a.kind.localeCompare(b.kind))
    .slice(0, MOST_FAILED)
    .map((g) => ({ ...g, title: titles(g.kind, g.exerciseId) }));
}

/**
 * `attempts` in ordine di tempo crescente (come `listAttempts`). `dueByChapter`: domande di teoria da ripassare.
 * `unstudied`: per i capitoli con le tappe tutte da fare, la sezione della prima.
 */
export function computeSummary(
  attempts: Attempt[],
  dueByChapter: Map<number, number>,
  titles: (kind: string, id: string) => string,
  unstudied: Map<number, string> = new Map(),
): ProgressSummary {
  const chapters = CHAPTERS.map((c) => ({ ...c, mine: attempts.filter((a) => a.chapter === c.n) }));

  const today = chapters.map(({ n, title, note, mine }) => {
    const recent = mine.slice(-RECENT);
    const rate = recent.length === 0 ? null : passedOf(recent) / recent.length;
    const due = dueByChapter.get(n) ?? 0;
    const priority = Math.round(((rate === null ? 0.5 : 1 - rate) + Math.min(0.5, 0.05 * due)) * 100) / 100;
    const first = rate === null ? unstudied.get(n) : undefined;
    const why = rate !== null ? `Superato il ${Math.round(rate * 100)}% degli ultimi tentativi`
      : first !== undefined ? 'Da studiare' : 'Mai esercitato';
    return {
      chapter: n, title, priority, due,
      recentAttempts: recent.length, recentPassed: passedOf(recent),
      reason: due > 0 ? `${why} · ${due} ${due === 1 ? 'domanda' : 'domande'} da ripassare` : why,
      link: first === undefined ? `/studia/${n}` : lessonPath(n, first),
      noteLink: obsidianLink(note),
    };
  });

  return {
    byChapter: chapters.map(({ n, title, mine }) => {
      const c = count(mine);
      return { chapter: n, title, ...c, passRate: c.attempts === 0 ? null : c.passed / c.attempts };
    }),
    byKind: KINDS.map((kind) => ({ kind, ...count(attempts.filter((a) => a.kind === kind)) })),
    mostFailed: mostFailed(attempts, titles),
    today: today.filter((t) => t.priority > 0)
      .sort((a, b) => b.priority - a.priority || a.chapter - b.chapter)
      .slice(0, TODAY),
  };
}
