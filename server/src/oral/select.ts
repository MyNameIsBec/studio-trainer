/** Quali domande d'orale proporre: funzioni pure, il caso arriva da fuori. */
import { parseStudyRef, shuffle, type CalcSummary, type ChapterPath, type OralExam, type OralQuestion, type OralView } from '@so/shared';
import { romeDay } from '../rome.ts';
import { dueQuestions, selectQuiz, type LeitnerState } from '../theory/leitner.ts';
import { oralRecordId, type OralItem } from './bank.ts';

type Rng = () => number;
type Boxes = Map<string, LeitnerState>;

/** Anche un capitolo che va benissimo può uscire. */
const MIN_WEIGHT = 0.1;
export const QUESTIONS = 3;

export const oralBrief = ({ id, question, minutes, outside }: OralQuestion) => ({ id, question, minutes, ...(outside && { outside }) });
export const oralView = (q: OralItem): OralView => ({ ...oralBrief(q), chapter: q.chapter });

/** Le domande d'orale da ripetere oggi, nell'ordine del ripasso. */
export function dueOral<T extends { id: string }>(items: readonly T[], boxes: Boxes, now: string): T[] {
  const byRecord = new Map(items.map((q) => [oralRecordId(q.id), q]));
  return dueQuestions([...byRecord.keys()], boxes, now).map((record) => byRecord.get(record)!);
}

/** Ciò di cui si sono fatte le tappe; tutto, se così i capitoli non bastano per una prova. */
export function studied<T extends { chapter: number; study: string[] }>(items: readonly T[], paths: ChapterPath[], chapters: number): readonly T[] {
  const open = new Set(paths.flatMap((p) => p.steps.filter((s) => s.status !== 'fatta').flatMap((s) => s.sezioni.map((x) => `${p.chapter}/${x}`))));
  const known = new Set(paths.filter((p) => p.steps.length > 0).map((p) => p.chapter));
  const ready = items.filter((q) => q.study.every((ref) => {
    const r = parseStudyRef(ref);
    return r !== null && known.has(r.chapter) && !open.has(`${r.chapter}/${r.sezione}`);
  }));
  return new Set(ready.map((q) => q.chapter)).size >= chapters ? ready : items;
}

/**
 * Prima quelle andate male nei giorni scorsi, poi le mai provate, poi quelle non fatte da più tempo; a caso fra pari.
 * Quelle fatte oggi solo se non resta altro, e mai `not`, a meno che sia l'unica.
 */
export function pickNext(items: readonly OralItem[], boxes: Boxes, now: string, rng: Rng, { chapter, not }: { chapter?: number; not?: string } = {}): OralItem | null {
  const all = items.filter((q) => chapter === undefined || q.chapter === chapter);
  const others = all.filter((q) => q.id !== not);
  const doneToday = (q: OralItem) => {
    const box = boxes.get(oralRecordId(q.id));
    return box !== undefined && romeDay(box.lastReview) === romeDay(now);
  };
  const pool = [others.filter((q) => !doneToday(q)), others, all].find((p) => p.length > 0) ?? [];
  const byRecord = new Map(shuffle(rng, pool).map((q) => [oralRecordId(q.id), q]));
  const [first] = selectQuiz([...byRecord.keys()], boxes, now, 1);
  return first === undefined ? null : byRecord.get(first)!;
}

/** Capitoli diversi, estratti con probabilità proporzionale al peso. */
function drawChapters(chapters: number[], weights: Map<number, number>, rng: Rng, size: number): number[] {
  const left = [...new Set(chapters)];
  const drawn: number[] = [];
  while (drawn.length < size && left.length > 0) {
    const w = left.map((c) => Math.max(MIN_WEIGHT, weights.get(c) ?? 0));
    let x = rng() * w.reduce((a, b) => a + b, 0);
    const at = w.findIndex((v) => (x -= v) < 0);
    drawn.push(...left.splice(at < 0 ? left.length - 1 : at, 1));
  }
  return drawn;
}

export interface ExamInput {
  items: readonly OralItem[];
  boxes: Boxes;
  exercises: readonly CalcSummary[];
  /** Quando ogni esercizio è stato fatto l'ultima volta; chi manca non è mai stato fatto. */
  lastTry: Map<string, string>;
  /** Quanto serve riprendere ogni capitolo: i deboli pesano di più. */
  weights: Map<number, number>;
  now: string;
  rng: Rng;
}

/** Tre domande di capitoli diversi e un esercizio, se si può di un capitolo ancora diverso. */
export function pickExam({ items, boxes, exercises, lastTry, weights, now, rng }: ExamInput): OralExam {
  const chapters = drawChapters(items.map((q) => q.chapter), weights, rng, QUESTIONS);
  const questions = chapters.flatMap((chapter) => pickNext(items, boxes, now, rng, { chapter }) ?? []).map(oralView);

  const elsewhere = exercises.filter((e) => !chapters.includes(e.chapter));
  const pool = elsewhere.length > 0 ? elsewhere : exercises;
  const [chapter] = drawChapters(pool.map((e) => e.chapter), weights, rng, 1);
  const last = (id: string) => lastTry.get(id) ?? '';
  const [exercise] = shuffle(rng, pool.filter((e) => e.chapter === chapter)).sort((a, b) => (last(a.id) < last(b.id) ? -1 : last(a.id) > last(b.id) ? 1 : 0));
  return {
    exercise: exercise ? { id: exercise.id, title: exercise.title, chapter: exercise.chapter, study: exercise.study, seed: Math.floor(rng() * 2 ** 32) } : null,
    questions,
  };
}
