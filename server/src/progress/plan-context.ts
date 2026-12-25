/** Ciò che tutte le parti del piano guardano: l'input ripulito, lo stato degli esercizi, il tempo di oggi. */
import {
  EXAM_MODES, parseStudyRef,
  type Attempt, type ChapterPath, type CodeKind, type ExamMode, type ExamTopicId, type ExerciseSummary, type HelpEvent, type Mastery,
  type PathStep, type PlanItem, type StudyArea, type StudyPlan, type StudySettings,
} from '@so/shared';
import { daysBetween, romeDay } from '../rome.ts';
import type { LeitnerState } from '../theory/leitner.ts';
import { monitorRank } from '../study/monitor-order.ts';

export interface PlanQuestion {
  id: string;
  chapter: number;
  sezione?: string;
  topic?: ExamTopicId;
  /** Chiave dell'insieme extra («non nel PDF»), se la domanda è di uno di quelli. */
  set?: string;
}

export interface PlanSimulation {
  mode: ExamMode;
  durationMin: number;
  submittedAt: string | null;
}

export interface PlanInput {
  settings: StudySettings;
  attempts: Attempt[];
  help: HelpEvent[];
  exercises: ExerciseSummary[];
  /** Senza le domande di coda dei monitor. */
  questions: PlanQuestion[];
  boxes: Map<string, LeitnerState>;
  /** Le tappe di «Studia»; vuoto se le note non si leggono. */
  lessons: ChapterPath[];
  simulations: PlanSimulation[];
  /** Falso se ai contenuti manca qualcosa per comporre la prova della modalità scelta: `simulationMissing` dice cosa. */
  simulationAvailable: boolean;
  simulationMissing?: string[];
  /** Note che non si leggono, da dire allo studente. */
  lessonProblems?: string[];
}

export const CODE_MINUTES: Record<CodeKind, number> = { script: 15, program: 25, monitor: 35, r: 40 };
export const NUMERIC_MINUTES = 15;
const THEORY_SHARE = 0.25;
/** Negli ultimi giorni si apre solo materiale d'esame. */
const FINAL_DAYS = 5;
export const REVIEW_AFTER: Record<'con-aiuto' | 'padroneggiato', number> = { 'con-aiuto': 2, padroneggiato: 7 };
const HELP_WINDOW_MS = 24 * 3_600_000;
/** Quanto pesa ciascuna area nella prova. */
export const WEIGHT: Record<ExamMode, Record<StudyArea, number>> = {
  itinere: { theory: 2, c: 3, script: 0, monitor: 0 },
  finale: { theory: 3, script: 4, monitor: 3, c: 2 },
  completo: { theory: 3, script: 4, monitor: 3, c: 2 },
};
export const AREAS: readonly StudyArea[] = ['script', 'c', 'monitor', 'theory'];

export const byTime = (a: { at: string }, b: { at: string }): number => Date.parse(a.at) - Date.parse(b.at);

/** Quanto è acquisito un esercizio, dai suoi tentativi e dagli aiuti chiesti (tutti dello stesso esercizio). */
export function masteryOf(attempts: Attempt[], help: HelpEvent[]): Mastery {
  const last = attempts.filter((a) => a.outcome !== 'error').sort(byTime).at(-1);
  if (!last) return 'nuovo';
  if (last.outcome !== 'pass') return 'da-rifare';
  const before = help.filter((h) => {
    const gap = Date.parse(last.at) - Date.parse(h.at);
    return gap >= 0 && gap <= HELP_WINDOW_MS;
  });
  if (before.some((h) => h.what === 'solution')) return 'da-rifare';
  return before.length > 0 ? 'con-aiuto' : 'padroneggiato';
}

/** Aree del piano di Sistemi Operativi, che non ha esercizi in R. */
export const areaOf = (kind: CodeKind): StudyArea => {
  if (kind === 'r') throw new Error('il piano di Sistemi Operativi non ha esercizi in R');
  return kind === 'program' ? 'c' : kind;
};
export const keyOf = (kind: string, id: string): string => `${kind}/${id}`;
export const isCode = (kind: Attempt['kind']): kind is CodeKind => kind === 'script' || kind === 'program' || kind === 'monitor' || kind === 'r';
export const numericModule = (a: Attempt): string => a.exerciseId.split(':')[0]!;

/** Gli esercizi che la prova della modalità può chiedere. I thread Java non escono: restano in fondo al compito completo. */
function inMode(e: ExerciseSummary, mode: ExamMode): boolean {
  if (mode === 'completo') return true;
  if (e.kind === 'program') return e.family === 'fork-pipe' || e.family === 'pthread';
  return mode === 'finale';
}

/** Prima quelli usciti a un esame, a parità le famiglie si alternano; nella finale i pthread dopo i fork/pipe. I monitor no: vedi MONITOR_ORDER. */
function examFirst(list: ExerciseSummary[], mode: ExamMode): ExerciseSummary[] {
  const sorted = [...list].sort((a, b) => a.id.localeCompare(b.id));
  const seen = new Map<string, number>();
  const turn = new Map(sorted.map((e) => {
    const group = `${e.family}/${e.exam !== undefined}`;
    const n = seen.get(group) ?? 0;
    seen.set(group, n + 1);
    return [e, n];
  }));
  const late = (e: ExerciseSummary) => (e.family === 'java-thread' ? 2 : Number(mode === 'finale' && e.family === 'pthread'));
  sorted.sort((a, b) =>
    late(a) - late(b) || Number(a.exam === undefined) - Number(b.exam === undefined) || turn.get(a)! - turn.get(b)!);
  // I monitor tengono i loro posti nell'elenco, ma li occupano nell'ordine esplicito.
  const monitors = sorted.filter((e) => e.kind === 'monitor').sort((a, b) => monitorRank(a.id) - monitorRank(b.id));
  let next = 0;
  return sorted.map((e) => (e.kind === 'monitor' ? monitors[next++]! : e));
}

export interface Step extends PathStep { chapter: number; order: number }

export type Context = ReturnType<typeof createContext>;
export type ExerciseState = Context['states'][number];

export function createContext(input: PlanInput, now: string) {
  const { settings, boxes } = input;
  const { mode, minutesPerDay: budget } = settings;
  const today = romeDay(now);
  const daysLeft = settings.examDate === null ? null : daysBetween(today, settings.examDate);
  const inChapters = (chapter: number): boolean => chapter <= EXAM_MODES[mode].maxTopicChapter;

  const attempts = input.attempts.filter((a) => a.outcome !== 'error').sort(byTime);
  const questions = input.questions.filter((q) => inChapters(q.chapter));
  const topical = new Set(questions.filter((q) => q.topic).map((q) => q.id));
  const steps: Step[] = input.lessons.flatMap((p) => p.steps.map((s, i) => ({ ...s, chapter: p.chapter, order: p.chapter * 1000 + i })));
  const done = (s: PathStep) => s.status === 'fatta';

  const history = new Map<string, Attempt[]>();
  for (const a of attempts) {
    const key = keyOf(a.kind, a.exerciseId);
    (history.get(key) ?? history.set(key, []).get(key)!).push(a);
  }
  const states = examFirst(input.exercises.filter((e) => inMode(e, mode)), mode).map((e) => {
    const mine = history.get(keyOf(e.kind, e.id)) ?? [];
    const help = input.help.filter((h) => h.kind === e.kind && h.exerciseId === e.id);
    const last = mine.at(-1);
    return {
      e, last, first: mine[0],
      mastery: masteryOf(mine, help),
      since: last ? daysBetween(romeDay(last.at), today) : 0,
      // Chi ha appena visto la soluzione ci ritorna domani.
      solutionToday: help.some((h) => h.what === 'solution' && romeDay(h.at) === today),
    };
  });

  // Quello che è già stato fatto oggi non è più tempo libero. Le consegne contano per la loro durata.
  const todays = attempts.filter((a) => a.simulationId === null && romeDay(a.at) === today);
  const lessonsToday = steps.filter((s) => done(s) && s.at !== undefined && romeDay(s.at) === today);
  // Un esercizio provato oggi conta una volta, riuscito o no: ogni «Correggi» lascia un tentativo.
  const codeToday = new Map(todays.flatMap((a): [string, number][] => (isCode(a.kind) ? [[keyOf(a.kind, a.exerciseId), CODE_MINUTES[a.kind]]] : [])));
  const numericToday = new Set(todays.filter((a) => a.kind === 'numeric').map(numericModule));
  // Le domande di verifica di una lezione sono già nei minuti della lezione.
  const theoryToday = Math.max(0, todays.filter((a) => a.kind === 'theory').length
    - lessonsToday.reduce((n, s) => n + Math.min(5, s.questions), 0));
  const simulatedToday = input.simulations.filter((s) => s.submittedAt !== null && romeDay(s.submittedAt) === today)
    .reduce((n, s) => n + s.durationMin, 0);
  const sum = (list: Iterable<number>) => [...list].reduce((n, m) => n + m, 0);
  const spent = sum(codeToday.values()) + numericToday.size * NUMERIC_MINUTES + theoryToday
    + sum(lessonsToday.map((s) => s.minutes)) + simulatedToday;

  const items: PlanItem[] = [];
  const ctx = {
    input, now, today, daysLeft, mode, budget, boxes, attempts, questions, steps, states, history, done, inChapters,
    todays, codeToday, numericToday, simulatedToday, spent, items,
    /** Vigilia e giorno dell'esame: solo ripasso. */
    reviewOnly: daysLeft === 0 || daysLeft === 1,
    finalDays: daysLeft !== null && daysLeft >= 0 && daysLeft <= FINAL_DAYS,
    isExam: (id: string): boolean => topical.has(id),
    theoryCap: Math.floor(budget * THEORY_SHARE) - theoryToday,
    left: budget - spent,
    used: 0,
    add(item: PlanItem): void {
      items.push(item);
      ctx.used += item.minutes;
    },
    fits: (minutes: number): boolean => ctx.used + minutes <= ctx.left,
    readiness: (): StudyPlan['readiness'] => AREAS.filter((area) => WEIGHT[mode][area] > 0).map((area) => {
      if (area === 'theory') return { area, done: questions.filter((q) => (boxes.get(q.id)?.box ?? 0) >= 3).length, total: questions.length };
      const mine = states.filter((s) => areaOf(s.e.kind) === area);
      return { area, done: mine.filter((s) => s.mastery === 'padroneggiato').length, total: mine.length };
    }),
    /** Le tappe non fatte che l'esercizio chiede, nell'ordine del percorso. Un riferimento che non si trova non lo blocca. */
    lessonsFor: (e: ExerciseSummary, pending: (s: Step) => boolean): Step[] => [...new Set((e.study ?? []).flatMap((ref) => {
      const r = parseStudyRef(ref);
      const found = r && steps.find((s) => s.chapter === r.chapter && s.sezioni.includes(r.sezione));
      return found && pending(found) ? [found] : [];
    }))].sort((a, b) => a.order - b.order),
  };
  return ctx;
}
