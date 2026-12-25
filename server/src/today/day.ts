/**
 * L'elenco di oggi per le materie insieme: si compone una volta e poi resta quello, con le voci fatte segnate. Si rifà il
 * giorno dopo o se cambiano date o minuti. Funzione pura: chi la chiama salva `save`.
 */
import { z } from 'zod';
import { SUBJECTS, type ExamChoice, type OralTodayItem, type PlanItem, type PlannedSubject, type RehearsalItem, type TodayItem, type TodayView } from '@so/shared';
import { itemKey, lessonKeys, markDone, progress, reachable, workOf, type DayWork, type Existing } from '../progress/daily.ts';
import { keyOf } from '../progress/plan-context.ts';
import { Item } from '../progress/saved-day.ts';
import { oralRecordId } from '../oral/bank.ts';
import { daysBetween, romeDay } from '../rome.ts';
import { subjectState } from './context.ts';
import { isTight, lessonNotice } from './lessons.ts';
import { openExam, oralExamItem, startedItem } from './rehearsal.ts';
import { sum } from './review.ts';
import { isEve, splitMinutes } from './split.ts';
import { composeReview, composeSubject, neededMinutes, type Composed, type Options, type SubjectInput, type Turns } from './subject.ts';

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
    /** Le voci che sono rifacimenti. */
    retries: z.array(z.string()).default([]),
    /** Minuti avuti in prestito dall'altra materia e non ancora restituiti: prima di questo elenco e dopo. */
    owed: z.object({ before: z.number(), after: z.number() }).default({ before: 0, after: 0 }),
    /** Note che non si leggevano quando l'elenco è stato composto. */
    lessonProblems: z.array(z.string()),
    borrowed: z.number().optional(),
    /** L'avviso sulle tappe è già uscito senza numero: con le stesse date e gli stessi minuti il numero non torna. */
    plain: z.boolean().optional(),
  })),
  alone: z.object({ subject: z.string(), minutes: z.number(), exam: z.boolean(), review: z.boolean() }).optional(),
  /** Chi oggi riprende i minuti prestati, e da chi. */
  repaid: z.object({ to: z.string(), from: z.string() }).optional(),
  /** La scelta dello studente sulla prova con cui l'elenco è composto. */
  exam: z.enum(['today', 'later']).optional(),
  /** La prova di oggi è stata abbandonata: fino a domani niente altre. */
  gaveUp: z.boolean().optional(),
});

interface Owed { before: number; after: number }
/** Una voce che riempie la giornata. `review`: accanto c'è il ripasso in scadenza dell'altra materia. */
interface Alone { subject: PlannedSubject; minutes: number; exam: boolean; review: boolean }
interface Repaid { to: PlannedSubject; from: PlannedSubject }
interface SavedSubject {
  examDate: string | null;
  items: TodayItem[];
  turns: Turns;
  retries: string[];
  owed: Owed;
  lessonProblems: string[];
  /** Minuti della voce per cui oggi la materia ha avuto più della sua parte. */
  borrowed?: number;
  /** L'avviso sulle tappe è già uscito senza numero. */
  plain?: boolean;
}
export interface SavedToday { day: string; minutesPerDay: number; subjects: Partial<Record<PlannedSubject, SavedSubject>>; alone?: Alone; repaid?: Repaid; exam?: ExamChoice; gaveUp?: boolean }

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
  // Gli esercizi della prova aperta si fanno lì.
  const inExam = new Set(exams?.open?.exercises.map((id) => keyOf('r', id)));
  return items.flatMap((item): TodayItem[] => {
    if (isRehearsal(item)) {
      if (!exams?.open && (exams ?? oral?.exams)?.lastDay === today) return [{ ...item, done: true }];
      const { prefix } = SUBJECTS[input.id];
      const going = openExam(exams, prefix) ?? (oral?.exams.halfway ? oralExamItem(prefix, true, 'mancano ancora degli esiti') : null);
      if (going) return [going];
      // Una prova abbandonata non porta più da nessuna parte, e per oggi basta così.
      return (exams && !item.path.includes('/prove/') && exams.abandonedOn !== today) || oral ? [item] : [];
    }
    if (item.type === 'oral') return spoken.has(oralRecordId(item.id)) ? [{ ...item, done: true }] : oral?.questions.some((q) => q.id === item.id) ? [item] : [];
    const [marked] = progress(reachable(markDone([item as Listed], work), exists), work);
    return marked && (marked.done || !inExam.has(itemKey(marked) ?? '')) ? [marked] : [];
  });
}

/** Una prova cominciata, da qualunque pagina, sta in cima all'elenco di oggi. */
function withStarted(items: TodayItem[], input: SubjectInput): TodayItem[] {
  const { prefix } = SUBJECTS[input.id];
  const started = input.exams ? startedItem(input.exams, prefix) : input.oral?.exams.halfway ? oralExamItem(prefix, false, 'già cominciata') : null;
  const [top] = items;
  if (!started || (top && isRehearsal(top) && top.title === started.title)) return items;
  return [started, ...items.filter((i) => !isRehearsal(i))];
}

/** I turni all'inizio di oggi: quelli di prima, più ciò che l'ultimo elenco proponeva. */
function turnsFor(saved: SavedSubject | undefined, savedDay: string | undefined, today: string): Turns {
  if (!saved || savedDay === undefined) return {};
  if (savedDay === today) return saved.turns;
  const turns = { ...saved.turns };
  for (const i of saved.items) {
    // Una prova cominciata conta fra le fatte; se poi si abbandona, non conta.
    if (isRehearsal(i) && i.path.includes('/prove/')) continue;
    const kind = isRehearsal(i) ? 'rehearsal' : i.type === 'code' ? 'r' : i.type === 'numeric' ? 'calc' : null;
    if (!kind) continue;
    // Per una prova `again` vuol dire: proposta anche il giorno prima.
    const again = kind === 'rehearsal'
      ? saved.turns.rehearsal !== undefined && daysBetween(saved.turns.rehearsal.day, savedDay) === 1 && !saved.turns.rehearsal.again
      : saved.retries.includes(keyOfItem(i)!);
    turns[kind] = { day: savedDay, again };
  }
  return turns;
}

/** Sotto questi minuti ciò che avanza a una materia non vale un cambio di quote. */
const SPILL = 10;

interface Day {
  composed: Composed[];
  spent: number[];
  borrowed: (number | undefined)[];
  owed: Owed[];
  alone?: Alone;
  repaid?: Repaid;
  rule: string | null;
}

/** Di una prova scritta nuova: la scelta dello studente, e se quella di oggi è stata abbandonata. */
interface ExamDay { choice?: ExamChoice; gaveUp: boolean }

const daysOf = (inputs: SubjectInput[], today: string): (number | null)[] => inputs.map((i) => (i.examDate === null ? null : daysBetween(today, i.examDate)));
const sharesOf = (inputs: SubjectInput[], days: (number | null)[], total: number) => splitMinutes(total, inputs.map((i, n) => ({ label: SUBJECTS[i.id].label, daysLeft: days[n]! })));

function composeDay(inputs: SubjectInput[], total: number, turns: Turns[], before: number[], now: string, { choice, gaveUp }: ExamDay): Day {
  const days = daysOf(inputs, romeDay(now));
  const { minutes: usual, only, rule } = sharesOf(inputs, days, total);
  const plays = days.map((d) => (d === null || d >= 0) && (!only || isEve(d)));
  const eve = days.some(isEve);
  const spent = inputs.map((i) => subjectState(i, now).spent);
  /** Chi ha già usato la sua quota di oggi non chiede altro, se non è lo studente a volerlo. */
  const spentAll = (n: number): boolean => spent[n]! >= usual[n]!;
  const borrowed: Day['borrowed'] = inputs.map(() => undefined);
  const shares = [...usual];

  // Chi ha avuto un prestito lo restituisce prima di chiederne un altro. Vicino a un esame non si fanno più conti.
  const both = !eve && plays.filter(Boolean).length === 2;
  const owed = before.map((n): Owed => ({ before: n, after: both ? n : 0 }));
  if (both) owed.forEach((o, n) => {
    const back = Math.min(o.before, shares[n]!);
    if (back === 0) return;
    o.after -= back;
    for (const k of shares.keys()) shares[k]! += k === n ? -back : back;
  });

  /** La materia che oggi ha una voce più lunga della sua parte: all'altra resta ciò che avanza. */
  let first: number | undefined;
  const options = (n: number, minutes: number, leftover: boolean): Options => ({
    skipExam: gaveUp || choice === 'later' || (spentAll(n) && choice !== 'today'),
    now, minutes, turns: turns[n]!, usual: usual[n]!, leftover, other: days.find((d, k) => k !== n && d !== null && d >= 0) ?? null,
  });
  const compose = (n: number, minutes: number): Composed => (plays[n] ? composeSubject(inputs[n]!, options(n, minutes, n !== first)) : { items: [], reread: [], retries: [] });

  // Una sola materia al giorno può prendere più della sua parte: prima chi ha una prova o un esercizio. Non chi oggi l'ha già usata tutta.
  const needs = eve ? [] : inputs.flatMap((i, n) => {
    if (!plays[n] || (spentAll(n) && !i.exams?.open && choice !== 'today')) return [];
    const need = neededMinutes(i, options(n, shares[n]!, false));
    return need.whole || (need.minutes > shares[n]! && owed[n]!.before === 0) ? [{ ...need, n }] : [];
  }).sort((a, b) => Number(b.whole ?? false) - Number(a.whole ?? false) || (b.big ?? 0) - (a.big ?? 0));
  const [short] = needs;
  first = short?.n;

  if (short?.whole) {
    const room = Math.max(0, total - short.big!);
    const composed = inputs.map((i, n) => (n === short.n ? compose(n, short.minutes) : plays[n] ? composeReview(i, now, room) : compose(n, 0)));
    const review = composed.some((c, n) => n !== short.n && c.items.length > 0);
    return { composed, spent, borrowed, owed, rule, alone: { subject: inputs[short.n]!.id, minutes: short.big!, exam: true, review } };
  }
  let alone: Alone | undefined;
  if (short) {
    for (const n of shares.keys()) {
      if (n === short.n) { shares[n] = short.minutes; continue; }
      const left = Math.min(shares[n]!, Math.max(0, total - short.minutes));
      owed[short.n]!.after += both ? shares[n]! - left : 0;
      shares[n] = left;
    }
    if (short.big && short.big >= total) alone = { subject: inputs[short.n]!.id, minutes: short.big, exam: false, review: false };
    else if (short.big && plays.filter(Boolean).length > 1) borrowed[short.n] = short.big;
  }

  const composed = inputs.map((_, n) => compose(n, shares[n]!));
  if (!only) {
    const used = (n: number): number => spent[n]! + sum(composed[n]!.items);
    // Due passaggi: ciò che la seconda non usa può servire alla prima.
    for (const n of [...inputs.keys()].reverse()) {
      const free = total - inputs.reduce((m, _, k) => m + used(k), 0);
      if (free >= SPILL && plays[n] && !isEve(days[n]!)) composed[n] = compose(n, used(n) + free);
    }
  }
  // Lo si dice solo se chi riprende i minuti ne ha davvero da usare.
  const back = owed.findIndex((o, n) => o.before > 0 && shares[n]! < usual[n]!);
  const to = back < 0 ? -1 : inputs.findIndex((_, n) => n !== back && plays[n] && spent[n]! + sum(composed[n]!.items) > usual[n]!);
  const repaid = to < 0 ? undefined : { to: inputs[to]!.id, from: inputs[back]!.id };
  return { composed, spent, borrowed, owed, rule, ...(alone && { alone }), ...(repaid && { repaid }) };
}

/** Una voce che riempie la giornata: la regola con cui si dividono i minuti oggi non dice niente. */
function aloneRule({ subject, minutes, exam, review }: Alone, perDay: number, inputs: SubjectInput[]): string {
  const { label } = SUBJECTS[subject];
  const much = minutes > perDay ? `, più dei ${perDay} che hai scelto` : '';
  if (!exam) return `Oggi c’è una voce da ${minutes} minuti${much}: sta da sola, il resto riprende domani.`;
  const other = inputs.find((i) => i.id !== subject);
  return `Oggi c’è la prova di ${label}, ${minutes} minuti${much}: sta da sola${review && other ? `, con il solo ripasso in scadenza di ${SUBJECTS[other.id].label}` : ''}. Il resto riprende domani.`;
}

const repaidRule = ({ to, from }: Repaid): string => `Oggi ${SUBJECTS[to].label} recupera i minuti che nei giorni scorsi sono andati a ${SUBJECTS[from].label}.`;

const stepsIn = (items: TodayItem[]): Set<string> => new Set(items.flatMap((i) => (i.type === 'lesson' ? [`${i.chapter}/${i.sezione}`] : [])));
/** Ogni quanti minuti si prova a comporre la giornata, quando il conto a più giorni non basta. */
const TRY_EVERY = 30;

/** Un numero più grande di così lo studente non lo può seguire. */
const realistic = (total: number): number => Math.min(300, 2 * total);

/**
 * Gli avvisi sulle tappe che non ci stanno, e i minuti al giorno con cui ci starebbero, se sono realistici: un numero solo,
 * che va bene per tutte le materie che lo mostrano. `plain`: le materie a cui il numero è già stato tolto, e non torna.
 * `compose`: l'elenco di oggi con altri minuti.
 */
function lessonNotices(inputs: SubjectInput[], total: number, items: TodayItem[][], plain: boolean[], compose: (minutes: number) => Day, now: string): ({ text: string; numbered: boolean } | null)[] {
  const days = daysOf(inputs, romeDay(now));
  const states = inputs.map((i) => subjectState(i, now));
  const tightAt = (minutes: number): boolean[] => {
    const shares = sharesOf(inputs, days, minutes).minutes;
    return states.map((s, n) => (days[n] === null || days[n]! > 1) && shares[n]! > 0 && isTight(s, shares[n]!));
  };
  const covers = (n: number, list: TodayItem[]): boolean => {
    const listed = stepsIn(list);
    return states[n]!.pending.every((s) => listed.has(`${s.chapter}/${s.sezione}`));
  };
  const warn = tightAt(total).map((t, n) => t && !covers(n, items[n]!));
  /** Chi avrebbe ancora l'avviso: le tappe non ci stanno nei giorni rimasti, e nemmeno tutte oggi. */
  const stillAt = (minutes: number): boolean[] => {
    const tight = tightAt(minutes);
    if (!tight.includes(true)) return tight;
    const { composed, alone } = compose(minutes);
    return tight.map((t, n) => t && (alone !== undefined || !covers(n, composed[n]!.items)));
  };
  const max = realistic(total);
  let needs = warn.map((w, n) => w && !plain[n] && max > total);
  if (needs.includes(true)) {
    const still = stillAt(max);
    needs = needs.map((w, n) => w && !still[n]);
  }
  let enough: number | null = null;
  if (needs.includes(true)) {
    const fits = (still: boolean[]): boolean => needs.every((w, n) => !w || !still[n]);
    for (let m = Math.floor(total / 5) * 5 + 5; m <= max && enough === null; m += 5) if (fits(tightAt(m))) enough = m;
    for (let m = Math.floor(total / TRY_EVERY + 1) * TRY_EVERY; m < max && enough === null; m += TRY_EVERY) if (fits(stillAt(m))) enough = m;
    enough ??= max;
  }
  return warn.map((w, n) => (w ? { text: lessonNotice(states[n]!, needs[n]! ? enough : null), numbered: needs[n]! } : null));
}

/** `choice`: ciò che lo studente ha deciso oggi della prova intera. */
export function todayPlan(inputs: SubjectInput[], minutesPerDay: number, saved: SavedToday | null, now: string, choice?: ExamChoice): { view: TodayView; save: SavedToday } {
  const today = romeDay(now);
  const turns = inputs.map((i) => turnsFor(saved?.subjects[i.id], saved?.day, today));
  const works = inputs.map((i) => workOf(i, today, (a) => a.exerciseId));
  const before = inputs.map((i) => {
    const owed = saved?.subjects[i.id]?.owed;
    return owed ? (saved!.day === today ? owed.before : owed.after) : 0;
  });
  // La voce che riempiva la giornata non c'è più (prova abbandonata), o una prova cominciata altrove ne ha preso il posto.
  const { alone: filled } = saved?.day === today ? saved : {};
  const n = inputs.findIndex((i) => i.id === filled?.subject);
  const here = filled && n >= 0 ? mark(saved!.subjects[filled.subject]?.items ?? [], inputs[n]!, works[n]!, today) : [];
  const gone = filled !== undefined && n >= 0 && (filled.exam ? !here.some(isRehearsal) : inputs[n]!.exams?.open != null || !here.some((i) => i.minutes === filled.minutes));
  const gaveUp = saved?.day === today && (saved.gaveUp === true || (gone && filled!.exam));
  const composeWith = (minutes: number, exam = choice): Day => composeDay(inputs, minutes, turns, before, now, { ...(exam && { choice: exam }), gaveUp });
  const day = composeWith(minutesPerDay);

  const same = saved !== null && !gone && saved.exam === choice && saved.day === today && saved.minutesPerDay === minutesPerDay && inputs.every((i) => {
    const s = saved.subjects[i.id];
    // Composto senza note che ora si leggono: mancano le loro tappe.
    return s !== undefined && s.examDate === i.examDate && s.lessonProblems.every((p) => i.lessonProblems.includes(p));
  });
  const save: SavedToday = same ? { ...saved, subjects: { ...saved.subjects } } : {
    day: today, minutesPerDay, ...(day.alone && { alone: day.alone }), ...(day.repaid && { repaid: day.repaid }), ...(choice && { exam: choice }), ...(gaveUp && { gaveUp }),
    subjects: Object.fromEntries(inputs.map((input, n): [string, SavedSubject] => {
      const before = saved?.day === today ? saved.subjects[input.id]?.items ?? [] : [];
      // Del vecchio elenco di oggi resta ciò che è fatto; i suoi minuti sono già fra quelli usati.
      const kept = before.filter((i) => mark([i], input, works[n]!, today)[0]?.done);
      const keys = new Set(kept.map(keyOfItem));
      const fresh = day.composed[n]!.items.filter((i) => keyOfItem(i) === null || !keys.has(keyOfItem(i)));
      const borrowed = day.borrowed[n];
      return [input.id, {
        examDate: input.examDate, items: [...kept, ...fresh], turns: turns[n]!, retries: day.composed[n]!.retries, owed: day.owed[n]!, lessonProblems: input.lessonProblems, ...(borrowed !== undefined && { borrowed }),
      }];
    })),
  };

  for (const i of inputs) {
    const mine = save.subjects[i.id]!;
    if (i.examDate === null || i.examDate >= today) save.subjects[i.id] = { ...mine, items: withStarted(mine.items, i) };
  }

  // Finché date e minuti sono gli stessi; altrimenti si ricomincia.
  const settled = saved !== null && saved.minutesPerDay === minutesPerDay && inputs.every((i) => saved.subjects[i.id]?.examDate === i.examDate);
  const plain = inputs.map((i) => settled && saved.subjects[i.id]!.plain === true);
  const { alone } = save;
  const lists = inputs.map((input, n) => mark(save.subjects[input.id]!.items, input, works[n]!, today));
  const notices = alone ? [] : lessonNotices(inputs, minutesPerDay, lists, plain, (minutes) => composeWith(minutes), now);
  for (const [n, i] of inputs.entries()) {
    const { plain: _, ...mine } = save.subjects[i.id]!;
    save.subjects[i.id] = { ...mine, ...((plain[n] || notices[n]?.numbered === false) && { plain: true }) };
  }
  const subjects = inputs.map((input, n) => {
    const { borrowed } = save.subjects[input.id]!;
    const { reread } = day.composed[n]!;
    return {
      id: input.id, examDate: input.examDate,
      daysLeft: input.examDate === null ? null : daysBetween(today, input.examDate),
      items: lists[n]!, doneMinutes: day.spent[n]!, reread,
      notices: [
        ...input.lessonProblems, ...(notices[n] ? [notices[n]!.text] : []),
        ...(borrowed === undefined ? [] : [`Oggi c’è una voce da ${borrowed} minuti: a ${SUBJECTS[input.id].label} va più tempo del solito, all’altra materia quello che resta.`]),
      ],
    };
  });
  const hasNew = inputs.some((i, k) => i.id === alone?.subject && i.exams?.open === null && lists[k]!.some((x) => isRehearsal(x) && !x.done));
  const exam: ExamChoice | undefined = alone?.exam && hasNew ? 'today'
    : choice === 'later' && inputs.every((i) => !i.exams?.open) && composeWith(minutesPerDay, 'today').alone?.exam ? 'later' : undefined;
  // Prima chi ha l'esame oggi, poi chi l'ha domani.
  const rank = ({ daysLeft }: { daysLeft: number | null }): number => (isEve(daysLeft) ? daysLeft! : 2);
  return {
    save,
    view: {
      day: today, minutesPerDay, rule: alone ? aloneRule(alone, minutesPerDay, inputs) : save.repaid ? repaidRule(save.repaid) : day.rule,
      ...(exam && { exam }),
      subjects: subjects.sort((a, b) => rank(a) - rank(b)),
    },
  };
}
