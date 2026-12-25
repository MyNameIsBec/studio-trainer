/** Quiz e domande d'orale: ripasso in scadenza e domande nuove. Funzioni pure. */
import { SUBJECTS, type TodayItem } from '@so/shared';
import { chapterPriorities } from '../progress/summary.ts';
import { dueQuestions, unseenQuestions } from '../theory/leitner.ts';
import { groupBy, ORAL_MINUTES, type OralQuestionInfo, type SubjectState } from './context.ts';

export const QUIZ_SIZE = 10;

/** Quante domande d'orale nuove al giorno: una mentre si studia, di più quando le tappe sono finite o l'esame è vicino. */
export const spokenPerDay = (minutes: number, phase: 'studying' | 'finished' | 'final'): number =>
  (phase === 'studying' ? Math.max(1, Math.floor(minutes / 60)) : Math.max(1, Math.floor(minutes / (phase === 'final' ? 3 : 4) / ORAL_MINUTES)));

/** Domande in scadenza per capitolo, il capitolo che ne ha più bisogno per primo. Sono quelle che serve `?ripasso=1`. */
export function dueQuizzes({ input, now }: SubjectState): { chapter: number; ids: string[] }[] {
  const topical = new Set(input.questions.filter((q) => q.topic).map((q) => q.id));
  const due = [...groupBy(input.questions, (q) => q.chapter)]
    .map(([chapter, list]) => ({ chapter, ids: dueQuestions(list.map((q) => q.id), input.boxes, now, (id) => topical.has(id)) }));
  const priority = new Map(chapterPriorities(input.attempts, new Map(due.map((g) => [g.chapter, g.ids.length])), SUBJECTS[input.id]).map((c) => [c.chapter, c.priority]));
  return due.filter((g) => g.ids.length > 0).sort((a, b) => priority.get(b.chapter)! - priority.get(a.chapter)! || a.chapter - b.chapter);
}

export function newQuizzes({ input, pending }: SubjectState): { chapter: number; ids: string[] }[] {
  const topical = new Set(input.questions.filter((q) => q.topic).map((q) => q.id));
  const open = new Set(pending.map((s) => s.chapter));
  return [...groupBy(input.questions, (q) => q.chapter)].filter(([chapter]) => !open.has(chapter))
    .map(([chapter, list]) => ({ chapter, ids: unseenQuestions(list.map((q) => q.id), input.boxes, (id) => topical.has(id)).slice(0, QUIZ_SIZE) }))
    .filter((g) => g.ids.length > 0);
}

/** Tanti quiz quanti ne stanno in `minutes`, un minuto a domanda. */
export function quizItems(groups: { chapter: number; ids: string[] }[], minutes: number, review: boolean): TodayItem[] {
  let room = minutes;
  return groups.flatMap(({ chapter, ids }): TodayItem[] => {
    const count = Math.min(ids.length, room);
    if (count <= 0) return [];
    room -= count;
    const reason = review ? `ripasso: ${ids.length} ${ids.length === 1 ? 'domanda in scadenza' : 'domande in scadenza'}` : 'domande che non hai ancora visto';
    return [{ type: 'theory', chapter, review, count, ids: ids.slice(0, count), minutes: count, reason }];
  });
}

/** Il ripasso in scadenza, quiz e orale, in al più `minutes`: le domande d'orale ne prendono metà, o ciò che i quiz non usano. */
export function reviewItems(state: SubjectState, quizzes: { chapter: number; ids: string[] }[], minutes: number): TodayItem[] {
  const { due } = state.oral;
  const quiz = quizzes.reduce((n, g) => n + g.ids.length, 0);
  const wanted = Math.max(1, Math.floor(minutes / 2 / ORAL_MINUTES), Math.floor((minutes - quiz) / ORAL_MINUTES));
  const spoken = due.slice(0, Math.min(wanted, Math.floor(minutes / ORAL_MINUTES)));
  return [
    ...quizItems(quizzes, minutes - spoken.length * ORAL_MINUTES, true),
    ...spoken.map((q) => oralItem(q, true)),
  ];
}

export const oralItem = ({ id, question, chapter }: OralQuestionInfo, review: boolean): TodayItem => ({
  type: 'oral', id, title: question, chapter, review, minutes: ORAL_MINUTES,
  reason: review ? 'ripasso: domanda d’orale da ripetere' : 'domanda d’orale su una tappa già fatta',
});
export const sum = (items: TodayItem[]): number => items.reduce((n, i) => n + i.minutes, 0);

/** Vigilia e giorno dell'esame: ciò che è in scadenza, poi le domande d'orale già viste, prima le meno sicure. */
export function lightReview(state: SubjectState, minutes: number): TodayItem[] {
  const due = reviewItems(state, dueQuizzes(state), minutes);
  const room = Math.floor((minutes - sum(due)) / ORAL_MINUTES);
  const listed = new Set(due.flatMap((i) => (i.type === 'oral' ? [i.id] : [])));
  return [...due, ...state.oral.seen.filter((q) => !listed.has(q.id)).slice(0, Math.max(0, room)).map((q) => ({ ...oralItem(q, true), reason: 'già vista: rispondi ancora una volta' }))];
}
