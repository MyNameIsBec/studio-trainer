/**
 * L'elenco di oggi per le materie insieme: si compone una volta e poi resta quello, con le voci fatte segnate. Si rifà il
 * giorno dopo o se cambiano date o minuti. Funzione pura: chi la chiama salva `save`.
 */
import { z } from 'zod';
import { SUBJECTS, type OralTodayItem, type PlanItem, type PlannedSubject, type RehearsalItem, type TodayItem, type TodayView } from '@so/shared';
import { itemKey, lessonKeys, markDone, progress, reachable, workOf, type DayWork, type Existing } from '../progress/daily.ts';
import { keyOf } from '../progress/plan-context.ts';
import { Item } from '../progress/saved-day.ts';
import { oralRecordId } from '../oral/bank.ts';
import { daysBetween, romeDay } from '../rome.ts';
import { openExam, oralExamItem } from './rehearsal.ts';
import { isEve, splitMinutes } from './split.ts';
import { composeSubject, neededMinutes, type Composed, type Options, type SubjectInput, type Turns } from './subject.ts';

const Turn = z.object({ day: z.string(), again: z.boolean() });
const Rehearsal = z.object({ type: z.literal('rehearsal'), title: z.string(), path: z.string(), minutes: z.number(), reason: z.string(), done: z.boolean().optional() });
const Oral = z.object({
  type: z.literal('oral'), id: z.string(), title: z.string(), chapter: z.number(), review: z.boolean(), minutes: z.number(), reason: z.string(), done: z.boolean().optional(),
});
const Saved = z.object({
  day: z.string(),
  minutesPerDay: z.number(),
  subjects: z.record(z.string(), z.object({
    examDate: z.string().nullable(),
    items: z.array(z.union([Rehearsal, Oral, Item])),
    /** Quando è toccato a ogni tipo di esercizio, prima di questo elenco. */
    turns: z.object({ r: Turn.optional(), calc: Turn.optional(), rehearsal: Turn.optional() }),
    /** Note che non si leggevano quando l'elenco è stato composto. */
    lessonProblems: z.array(z.string()),
    borrowed: z.number().optional(),
  })),
});

interface SavedSubject {
  examDate: string | null;
  items: TodayItem[];
  turns: Turns;
  lessonProblems: string[];
  /** Minuti della voce per cui oggi la materia ha avuto più della sua parte. */
  borrowed?: number;
}
export interface SavedToday { day: string; minutesPerDay: number; subjects: Partial<Record<PlannedSubject, SavedSubject>> }

/** `null` se non c'è o non è leggibile: l'elenco si rifà. */
export function parseSavedToday(row: string | null): SavedToday | null {
  try {
    const parsed = Saved.safeParse(JSON.parse(row ?? 'null'));
    return parsed.success ? (parsed.data as SavedToday) : null;
  } catch {
    return null;
  }
}

const isRehearsal = (i: TodayItem): i is RehearsalItem => i.type === 'rehearsal';
type Listed = Exclude<TodayItem, RehearsalItem | OralTodayItem> & PlanItem;
const keyOfItem = (i: TodayItem): string | null => (isRehearsal(i) ? 'rehearsal' : i.type === 'oral' ? oralRecordId(i.id) : itemKey(i));

/** Le funzioni dell'elenco di Sistemi Operativi, applicate alle voci che hanno in comune. Prove e domande d'orale valgono da qualunque pagina si siano aperte. */
function mark(items: TodayItem[], input: SubjectInput, work: DayWork, today: string): TodayItem[] {
  const exists: Existing = {
    keys: new Set([...input.r.map((e) => keyOf('r', e.id)), ...input.calc.map((e) => keyOf('numeric', `calc:${e.id}`)), ...lessonKeys(input.lessons)]),
    questions: new Set(input.questions.map((q) => q.id)),
  };
  const { exams, oral } = input;
  const spoken = new Set(input.attempts.filter((a) => a.outcome !== 'error' && romeDay(a.at) === today).map((a) => a.exerciseId));
  return items.flatMap((item): TodayItem[] => {
    if (isRehearsal(item)) {
      if ((exams ?? oral?.exams)?.lastDay === today) return [{ ...item, done: true }];
      const { prefix } = SUBJECTS[input.id];
      const going = openExam(exams, prefix) ?? (oral?.exams.halfway ? oralExamItem(prefix, true, 'mancano ancora degli esiti') : null);
      if (going) return [going];
      // Una prova ripresa e poi abbandonata non porta più da nessuna parte.
      return (exams && !item.path.includes('/prove/')) || oral ? [item] : [];
    }
    if (item.type === 'oral') return spoken.has(oralRecordId(item.id)) ? [{ ...item, done: true }] : oral?.questions.some((q) => q.id === item.id) ? [item] : [];
    return progress(reachable(markDone([item as Listed], work), exists), work);
  });
}

/** I turni all'inizio di oggi: quelli di prima, più ciò che l'ultimo elenco proponeva. */
function turnsFor(saved: SavedSubject | undefined, savedDay: string | undefined, today: string): Turns {
  if (!saved || savedDay === undefined) return {};
  if (savedDay === today) return saved.turns;
  const turns = { ...saved.turns };
  for (const i of saved.items) {
    const kind = isRehearsal(i) ? 'rehearsal' : i.type === 'code' ? 'r' : i.type === 'numeric' ? 'calc' : null;
    if (kind) turns[kind] = { day: savedDay, again: i.reason.startsWith('da rifare') };
  }
  return turns;
}

/** Sotto questi minuti ciò che avanza a una materia non vale un cambio di quote. */
const SPILL = 10;

interface Day { composed: Composed[]; borrowed: (number | undefined)[]; rule: string | null }

function composeDay(inputs: SubjectInput[], total: number, turns: Turns[], now: string): Day {
  const today = romeDay(now);
  const days = inputs.map((i) => (i.examDate === null ? null : daysBetween(today, i.examDate)));
  const { minutes: usual, only, rule } = splitMinutes(total, inputs.map((i, n) => ({ label: SUBJECTS[i.id].label, daysLeft: days[n]! })));
  const plays = days.map((d) => (d === null || d >= 0) && (!only || isEve(d)));
  const eve = days.some(isEve);
  /** La materia che oggi ha una voce più lunga della sua parte: all'altra resta ciò che avanza. */
  let first: number | undefined;
  const options = (n: number, minutes: number): Options => ({
    now, minutes, turns: turns[n]!, usual: usual[n]!, leftover: (eve && !isEve(days[n]!)) || (first !== undefined && first !== n),
  });
  const compose = (n: number, minutes: number): Composed => {
    const c = composeSubject(inputs[n]!, options(n, minutes));
    return plays[n] ? c : { ...c, items: [], reread: [], notices: [] };
  };

  const shares = [...usual];
  const borrowed: Day['borrowed'] = inputs.map(() => undefined);
  const needs = inputs.map((i, n) => (plays[n] ? neededMinutes(i, options(n, usual[n]!)) : { minutes: 0, big: undefined }));
  // Una sola materia al giorno può prendere più della sua parte: prima chi ha un esercizio o una prova.
  const short = eve ? undefined : needs.map((need, n) => ({ ...need, n })).filter((x) => x.minutes > usual[x.n]!).sort((a, b) => (b.big ?? 0) - (a.big ?? 0))[0];
  if (short) {
    first = short.n;
    for (const n of shares.keys()) shares[n] = n === short.n ? short.minutes : Math.min(shares[n]!, Math.max(0, total - short.minutes));
    if (short.big && (plays.filter(Boolean).length > 1 || short.big > total)) borrowed[short.n] = short.big;
  }

  const composed = inputs.map((_, n) => compose(n, shares[n]!));
  if (!only) {
    const used = (n: number): number => composed[n]!.spent + composed[n]!.items.reduce((m, i) => m + i.minutes, 0);
    // Due passaggi: ciò che la seconda non usa può servire alla prima.
    for (const n of [...inputs.keys()].reverse()) {
      const free = total - inputs.reduce((m, _, k) => m + used(k), 0);
      if (free >= SPILL && plays[n]) composed[n] = compose(n, used(n) + free);
    }
  }
  return { composed, borrowed, rule };
}

/** Una voce che riempie la giornata: la regola con cui si dividono i minuti oggi non dice niente. */
const aloneRule = (minutes: number, perDay: number): string =>
  `Oggi c’è una voce da ${minutes} minuti, ${minutes > perDay ? `più dei ${perDay} che hai scelto` : 'tutto il tuo tempo'}: sta da sola, il resto riprende domani.`;

export function todayPlan(inputs: SubjectInput[], minutesPerDay: number, saved: SavedToday | null, now: string): { view: TodayView; save: SavedToday } {
  const today = romeDay(now);
  const turns = inputs.map((i) => turnsFor(saved?.subjects[i.id], saved?.day, today));
  const works = inputs.map((i) => workOf(i, today, (a) => a.exerciseId));
  const day = composeDay(inputs, minutesPerDay, turns, now);

  const same = saved !== null && saved.day === today && saved.minutesPerDay === minutesPerDay && inputs.every((i) => {
    const s = saved.subjects[i.id];
    // Composto senza note che ora si leggono: mancano le loro tappe.
    return s !== undefined && s.examDate === i.examDate && s.lessonProblems.every((p) => i.lessonProblems.includes(p));
  });
  const save: SavedToday = same ? saved : {
    day: today, minutesPerDay,
    subjects: Object.fromEntries(inputs.map((input, n): [string, SavedSubject] => {
      const before = saved?.day === today ? saved.subjects[input.id]?.items ?? [] : [];
      // Del vecchio elenco di oggi resta ciò che è fatto; i suoi minuti sono già fra quelli usati.
      const kept = before.filter((i) => mark([i], input, works[n]!, today)[0]?.done);
      const keys = new Set(kept.map(keyOfItem));
      const fresh = day.composed[n]!.items.filter((i) => keyOfItem(i) === null || !keys.has(keyOfItem(i)));
      const borrowed = day.borrowed[n];
      return [input.id, {
        examDate: input.examDate, items: [...kept, ...fresh], turns: turns[n]!, lessonProblems: input.lessonProblems, ...(borrowed !== undefined && { borrowed }),
      }];
    })),
  };

  const alone = Object.values(save.subjects).map((s) => s.borrowed).find((n) => n !== undefined && n >= minutesPerDay);
  return {
    save,
    view: {
      day: today, minutesPerDay, rule: alone === undefined ? day.rule : aloneRule(alone, minutesPerDay),
      subjects: inputs.map((input, n) => {
        const { items, borrowed } = save.subjects[input.id]!;
        const { spent, notices, reread } = day.composed[n]!;
        const label = SUBJECTS[input.id].label;
        return {
          id: input.id, examDate: input.examDate,
          daysLeft: input.examDate === null ? null : daysBetween(today, input.examDate),
          items: mark(items, input, works[n]!, today), doneMinutes: spent, reread,
          notices: [...notices, ...(borrowed === undefined || borrowed >= minutesPerDay ? []
            : [`Oggi c’è una voce da ${borrowed} minuti: a ${label} va più tempo del solito, all’altra materia quello che resta.`])],
        };
      }).sort((a, b) => Number(isEve(b.daysLeft)) - Number(isEve(a.daysLeft))),
    },
  };
}
