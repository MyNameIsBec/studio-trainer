/**
 * Piano di studio del giorno: funzioni pure e deterministiche, senza orologio né I/O.
 * I giorni sono giorni di calendario a Roma; le 24 ore contano solo per gli aiuti e per la scadenza Leitner.
 */
import {
  EXAM_MODES, EXAM_TOPICS, parseStudyRef,
  type Attempt, type ChapterPath, type CodeKind, type ExamMode, type ExamTopicId, type ExerciseSummary, type HelpEvent, type Mastery,
  type PathStep, type PlanItem, type StudyArea, type StudyPlan, type StudySettings,
} from '@so/shared';
import { isDue, type LeitnerState } from '../theory/leitner.ts';
import { chapterPriorities } from './summary.ts';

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
  /** Falso se ai contenuti manca qualcosa per comporre la prova della modalità scelta. */
  simulationAvailable: boolean;
}

const CODE_MINUTES: Record<CodeKind, number> = { script: 15, program: 25, monitor: 35 };
const NUMERIC_MINUTES = 15;
const THEORY_SHARE = 0.25;
/** Quota massima del tempo per rifare e ripassare il codice, finché c'è materiale nuovo. */
const REVIEW_SHARE = 0.5;
const QUIZ_SIZE = 10;
/** I numerici non sono nelle prove: ogni tanto, e solo se la giornata è abbastanza lunga da non togliere il resto. */
const NUMERIC_EVERY = 5;
const NUMERIC_FROM_BUDGET = 60;
/** Quanti minuti di lezioni prende la teoria a ogni giro. */
const THEORY_TURN = 10;
/** Dopo quanti giorni senza attività un'area passa davanti alle altre. */
const STALE_DAYS = 3;
/** Per le aree che nella prova pesano meno. */
const STALE_DAYS_MINOR = 6;
const REVIEW_AFTER: Record<'con-aiuto' | 'padroneggiato', number> = { 'con-aiuto': 2, padroneggiato: 7 };
const SIMULATION_FROM = 14;
const SIMULATION_EVERY = 3;
const HELP_WINDOW_MS = 24 * 3_600_000;
/** I numerici, dal più legato a un argomento d'esame. */
const NUMERIC: readonly { module: string; chapter: number; title: string }[] = [
  { module: 'scheduling', chapter: 13, title: 'Scheduling della CPU' },
  { module: 'banker', chapter: 10, title: 'Algoritmo del banchiere' },
  { module: 'placement', chapter: 5, title: 'Strategie di posizionamento' },
  { module: 'translation', chapter: 6, title: 'Traduzione degli indirizzi' },
  { module: 'paging', chapter: 7, title: 'Sostituzione delle pagine' },
];
/** A parità di copertura degli argomenti d'esame, e poi per il resto del programma: prima chi ne ha di più. */
const THEORY_ORDER = [10, 9, 4, 3, 5, 13, 2, 8, 1, 6, 7, 11, 12];
/** Quanto pesa ciascuna area nella prova: nella finale il C è facoltativo. */
const WEIGHT: Record<ExamMode, Record<StudyArea, number>> = {
  itinere: { theory: 2, c: 3, script: 0, monitor: 0 },
  finale: { theory: 3, script: 3, monitor: 3, c: 1 },
  completo: { theory: 3, script: 3, monitor: 3, c: 2 },
};
const AREAS: readonly StudyArea[] = ['script', 'c', 'monitor', 'theory'];

const rome = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' });
/** YYYY-MM-DD a Roma. */
export const romeDay = (iso: string): string => rome.format(new Date(iso));
/** Differenza fra due giorni di calendario (YYYY-MM-DD). */
export const daysBetween = (from: string, to: string): number => (Date.parse(to) - Date.parse(from)) / 86_400_000;

const byTime = (a: { at: string }, b: { at: string }): number => Date.parse(a.at) - Date.parse(b.at);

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

const areaOf = (kind: CodeKind): StudyArea => (kind === 'program' ? 'c' : kind);
const keyOf = (kind: string, id: string): string => `${kind}/${id}`;

/** Gli esercizi che la prova della modalità può chiedere. I thread Java non escono: restano in fondo al compito completo. */
function inMode(e: ExerciseSummary, mode: ExamMode): boolean {
  if (mode === 'completo') return true;
  if (e.kind === 'program') return e.family === 'fork-pipe' || (mode === 'itinere' && e.family === 'pthread');
  return mode === 'finale';
}

/** Prima quelli usciti a un esame; a parità, le famiglie si alternano. */
function examFirst(list: ExerciseSummary[]): ExerciseSummary[] {
  const sorted = [...list].sort((a, b) => a.id.localeCompare(b.id));
  const seen = new Map<string, number>();
  const turn = new Map(sorted.map((e) => {
    const group = `${e.family}/${e.exam !== undefined}`;
    const n = seen.get(group) ?? 0;
    seen.set(group, n + 1);
    return [e, n];
  }));
  const late = (e: ExerciseSummary) => Number(e.family === 'java-thread');
  return sorted.sort((a, b) =>
    late(a) - late(b) || Number(a.exam === undefined) - Number(b.exam === undefined) || turn.get(a)! - turn.get(b)!);
}

interface Step extends PathStep { chapter: number; order: number }

export function buildPlan(input: PlanInput, now: string): StudyPlan {
  const { settings, boxes } = input;
  const { mode, minutesPerDay: budget } = settings;
  const today = romeDay(now);
  const daysLeft = settings.examDate === null ? null : daysBetween(today, settings.examDate);
  /** Vigilia e giorno dell'esame: solo ripasso. */
  const reviewOnly = daysLeft === 0 || daysLeft === 1;
  const inChapters = (chapter: number): boolean => chapter <= EXAM_MODES[mode].maxTopicChapter;

  const attempts = input.attempts.filter((a) => a.outcome !== 'error').sort(byTime);
  const exercises = input.exercises.filter((e) => inMode(e, mode));
  const questions = input.questions.filter((q) => inChapters(q.chapter));
  const steps: Step[] = input.lessons.flatMap((p) => p.steps.map((s, i) => ({ ...s, chapter: p.chapter, order: p.chapter * 1000 + i })));
  const done = (s: PathStep) => s.status === 'fatta';

  const history = new Map<string, Attempt[]>();
  for (const a of attempts) {
    const key = keyOf(a.kind, a.exerciseId);
    (history.get(key) ?? history.set(key, []).get(key)!).push(a);
  }
  const stateOf = (e: ExerciseSummary) => {
    const mine = history.get(keyOf(e.kind, e.id)) ?? [];
    const help = input.help.filter((h) => h.kind === e.kind && h.exerciseId === e.id);
    const last = mine.at(-1);
    return {
      e, last,
      mastery: masteryOf(mine, help),
      since: last ? daysBetween(romeDay(last.at), today) : 0,
      // Chi ha appena visto la soluzione ci ritorna domani.
      solutionToday: help.some((h) => h.what === 'solution' && romeDay(h.at) === today),
    };
  };
  const states = examFirst(exercises).map(stateOf);

  // Quello che è già stato fatto oggi non si ripresenta come tempo libero. Le consegne contano per la loro durata.
  const todays = attempts.filter((a) => a.simulationId === null && romeDay(a.at) === today);
  const lessonsToday = steps.filter((s) => done(s) && s.at !== undefined && romeDay(s.at) === today);
  // Un esercizio provato oggi conta una volta, riuscito o no: ogni «Correggi» lascia un tentativo.
  const codeToday = new Map(todays.flatMap((a): [string, number][] =>
    a.kind === 'script' || a.kind === 'program' || a.kind === 'monitor' ? [[keyOf(a.kind, a.exerciseId), CODE_MINUTES[a.kind]]] : []));
  const numericModule = (a: Attempt) => a.exerciseId.split(':')[0]!;
  const numericToday = new Set(todays.filter((a) => a.kind === 'numeric').map(numericModule));
  // Le domande di verifica di una lezione sono già nei minuti della lezione.
  const theoryToday = Math.max(0, todays.filter((a) => a.kind === 'theory').length
    - lessonsToday.reduce((n, s) => n + Math.min(5, s.questions), 0));
  const simulationsToday = input.simulations.filter((s) => s.submittedAt !== null && romeDay(s.submittedAt) === today);
  const sum = (list: Iterable<number>) => [...list].reduce((n, m) => n + m, 0);
  const spent = sum(codeToday.values()) + numericToday.size * NUMERIC_MINUTES + theoryToday
    + sum(lessonsToday.map((s) => s.minutes)) + sum(simulationsToday.map((s) => s.durationMin));
  const left = budget - spent;

  const items: PlanItem[] = [];
  let used = 0;
  const add = (item: PlanItem): void => {
    items.push(item);
    used += item.minutes;
  };
  const fits = (minutes: number): boolean => used + minutes <= left;
  // Il primo esercizio del giorno entra anche se sfora, se no un monitor non uscirebbe mai con pochi minuti; e il primo
  // nuovo, se ci sta almeno per metà, se no i ripassi lo terrebbero fuori.
  /** Esercizi conosciuti fuori da una simulazione, con il giorno: il materiale nuovo davvero studiato. */
  const firstTries = states.flatMap((st) => {
    const first = history.get(keyOf(st.e.kind, st.e.id))?.[0];
    return first && first.simulationId === null ? [{ area: areaOf(st.e.kind), day: romeDay(first.at) }] : [];
  });
  let newCode = firstTries.some((t) => t.day === today);
  const fitsCode = (minutes: number, fresh = false): boolean => fits(minutes) || (used < left && (
    (codeToday.size === 0 && !items.some((i) => i.type === 'code')) || (fresh && !newCode && left - used >= minutes / 2)));

  const readiness: StudyPlan['readiness'] = AREAS.filter((area) => WEIGHT[mode][area] > 0).map((area) => (area === 'theory'
    ? { area, done: questions.filter((q) => (boxes.get(q.id)?.box ?? 0) >= 3).length, total: questions.length }
    : {
      area,
      done: states.filter((s) => areaOf(s.e.kind) === area && s.mastery === 'padroneggiato').length,
      total: states.filter((s) => areaOf(s.e.kind) === area).length,
    }));
  const result = (): StudyPlan => ({ settings, daysLeft, items, doneMinutes: spent, readiness });

  // --- teoria dovuta -------------------------------------------------------------------------------------------------
  const groups = new Map<string, { chapter: number; set?: string; ids: string[] }>();
  for (const q of questions) {
    const key = q.set ?? String(q.chapter);
    const group = groups.get(key) ?? groups.set(key, { chapter: q.chapter, ...(q.set && { set: q.set }), ids: [] }).get(key)!;
    group.ids.push(q.id);
  }
  const dueOf = (ids: string[]) => ids.filter((id) => {
    const s = boxes.get(id);
    // Quelle appena sbagliate tornano da domani: la lezione fatta ora non riapre il ripasso.
    return s !== undefined && isDue(s, now) && romeDay(s.lastReview) < today;
  });
  const due = [...groups.values()].map((g) => ({ ...g, due: dueOf(g.ids).length }));
  const priority = new Map(chapterPriorities(attempts, new Map(due.filter((g) => !g.set).map((g) => [g.chapter, g.due])))
    .map((c) => [c.chapter, c.priority]));
  /** Domande già messe nel piano per gruppo. */
  const reviewed = new Map<string, number>();
  const addReview = (limit: number): void => {
    let room = Math.min(limit, left - used);
    const order = [...due].sort((a, b) => priority.get(b.chapter)! - priority.get(a.chapter)! || b.due - a.due || a.chapter - b.chapter);
    for (const { chapter, set, due: n } of order) {
      const key = set ?? String(chapter);
      if (reviewed.has(key)) continue;
      // Il link porta al quiz con esattamente queste domande.
      const count = Math.min(n, room);
      if (count <= 0) continue;
      reviewed.set(key, count);
      room -= count;
      add({ type: 'theory', chapter, ...(set && { set }), review: true, count, minutes: count, reason: `ripasso: ${n} ${n === 1 ? 'domanda scaduta' : 'domande scadute'}` });
    }
  };
  const theoryCap = Math.floor(budget * THEORY_SHARE) - theoryToday;

  // --- simulazione ---------------------------------------------------------------------------------------------------
  const lastSimulation = input.simulations.flatMap((s) => (s.submittedAt === null ? [] : [romeDay(s.submittedAt)])).sort().at(-1);
  if (daysLeft !== null && daysLeft >= 2 && daysLeft <= SIMULATION_FROM && input.simulationAvailable
    && (lastSimulation === undefined || daysBetween(lastSimulation, today) >= SIMULATION_EVERY)) {
    add({
      type: 'simulation', mode, minutes: EXAM_MODES[mode].durationMin,
      reason: `mancano ${daysLeft} giorni: ${lastSimulation === undefined ? 'non hai ancora fatto una prova' : `l’ultima prova è di ${daysBetween(lastSimulation, today)} giorni fa`}`,
    });
    // La prova supera da sola il budget: accanto resta solo il ripasso di teoria.
    used = 0;
    addReview(theoryCap);
    return result();
  }
  // Consegnata oggi: la giornata è fatta.
  if (simulationsToday.length > 0) return result();

  addReview(theoryCap);

  // --- lezioni -------------------------------------------------------------------------------------------------------
  const planned = new Set<Step>();
  const addLesson = (s: Step, reason: string): boolean => {
    if (!fits(s.minutes) && (items.length > 0 || spent > 0)) return false;
    planned.add(s);
    add({ type: 'lesson', chapter: s.chapter, sezione: s.sezione, title: s.title, minutes: s.minutes, reason });
    return true;
  };
  const pending = (s: Step) => !done(s) && !planned.has(s);
  /** Le tappe non fatte che l'esercizio chiede, nell'ordine del percorso. Un riferimento che non si trova non lo blocca. */
  const lessonsFor = (e: ExerciseSummary): Step[] => [...new Set((e.study ?? []).flatMap((ref) => {
    const r = parseStudyRef(ref);
    const found = r && steps.find((s) => s.chapter === r.chapter && s.sezioni.includes(r.sezione));
    return found && pending(found) ? [found] : [];
  }))].sort((a, b) => a.order - b.order);

  // --- codice da rifare e da ripassare -------------------------------------------------------------------------------
  const listed = new Set<string>();
  const addCode = (s: (typeof states)[number], reason: string): void => {
    listed.add(keyOf(s.e.kind, s.e.id));
    const { kind, id, title, exam } = s.e;
    add({ type: 'code', kind, exerciseId: id, title, minutes: CODE_MINUTES[kind], reason, ...(exam && { exam }) });
  };
  const age = (a: (typeof states)[number], b: (typeof states)[number]) => byTime(a.last!, b.last!);
  const redo = states.filter((s) => s.mastery === 'da-rifare' && !s.solutionToday).sort(age);
  const dueCode = states
    .filter((s) => (s.mastery === 'con-aiuto' || s.mastery === 'padroneggiato') && !s.solutionToday && s.since >= REVIEW_AFTER[s.mastery])
    .sort((a, b) => Number(a.mastery !== 'con-aiuto') - Number(b.mastery !== 'con-aiuto') || age(a, b));
  const toReview = [
    ...redo.map((s) => ({ s, reason: s.last!.outcome === 'pass' ? 'da rifare: l’avevi superato guardando la soluzione' : 'da rifare: l’ultimo tentativo non è passato' })),
    ...dueCode.map((s) => ({
      s, reason: s.mastery === 'con-aiuto' ? 'ripasso: l’avevi fatto con un suggerimento' : `ripasso: superato ${s.since} giorni fa`,
    })),
  ];
  // Ciò che oggi non è ancora passato resta in elenco finché non riesce: il suo tempo è già contato.
  const addRetries = (): void => {
    for (const s of redo) {
      if (s.last!.simulationId !== null || romeDay(s.last!.at) !== today) continue;
      addCode(s, 'da rifare: oggi non è ancora passato, riprovalo');
      used -= CODE_MINUTES[s.e.kind];
    }
  };
  addRetries();
  let reviewMinutes = 0;
  const addReviews = (cap: number): void => {
    for (const { s, reason } of toReview) {
      const minutes = CODE_MINUTES[s.e.kind];
      if (listed.has(keyOf(s.e.kind, s.e.id)) || !fitsCode(minutes) || (reviewMinutes > 0 && reviewMinutes + minutes > cap)) continue;
      // Un esercizio visto solo in simulazione può chiedere tappe mai lette.
      if (!reviewOnly && s.mastery === 'da-rifare' && !lessonsFor(s.e).every((l) => addLesson(l, `serve per «${s.e.title}»`))) continue;
      if (!fitsCode(minutes)) continue;
      reviewMinutes += minutes;
      addCode(s, reason);
    }
  };

  if (reviewOnly) {
    addReviews(Infinity);
    for (const s of [...states].filter((x) => (x.mastery === 'padroneggiato' || x.mastery === 'con-aiuto') && x.since >= 2)) {
      if (!listed.has(keyOf(s.e.kind, s.e.id)) && fits(CODE_MINUTES[s.e.kind])) addCode(s, 'ripasso prima dell’esame');
    }
    addReview(Infinity);
    return result();
  }

  // --- materiale nuovo -----------------------------------------------------------------------------------------------
  const exerciseTurn = (area: StudyArea) => (): boolean => {
    const next = states.find((s) => areaOf(s.e.kind) === area && s.mastery === 'nuovo' && !s.solutionToday && !listed.has(keyOf(s.e.kind, s.e.id)));
    if (!next) return false;
    for (const lesson of lessonsFor(next.e)) if (!addLesson(lesson, `serve per «${next.e.title}»`)) return false;
    if (!fitsCode(CODE_MINUTES[next.e.kind], true)) return false;
    newCode = true;
    addCode(next, next.e.exam ? `nuovo, uscito: ${next.e.exam}` : 'nuovo');
    return true;
  };

  const rank = (chapter: number) => THEORY_ORDER.indexOf(chapter);
  const quizzed = new Set<string>();
  const addQuiz = (withSet: boolean, chapter: number): boolean => {
    for (const [key, g] of groups) {
      if (g.chapter !== chapter || (g.set !== undefined) !== withSet || quizzed.has(key) || reviewed.has(key)) continue;
      const count = Math.min(g.ids.filter((id) => !boxes.has(id)).length, QUIZ_SIZE, left - used);
      if (count <= 0) continue;
      quizzed.add(key);
      add({ type: 'theory', chapter, ...(g.set && { set: g.set }), review: false, count, minutes: count, reason: withSet ? 'argomenti d’esame fuori dal PDF' : 'domande che non hai ancora visto' });
      return true;
    }
    return false;
  };
  /** Gli argomenti d'esame della modalità, ciascuno con le tappe che lo trattano (o le domande, se è fuori dal PDF). */
  const topics = EXAM_TOPICS.filter((t) => inChapters(t.chapter)).map((t) => {
    const mine = questions.filter((q) => q.topic === t.id);
    const sections = new Set(mine.map((q) => q.sezione));
    return {
      ...t,
      steps: t.extra ? [] : steps.filter((s) => s.chapter === t.chapter && s.sezioni.some((x) => sections.has(x))),
      ids: t.extra ? mine.map((q) => q.id) : [],
      set: t.extra ? mine[0]?.set : undefined,
    };
  });
  const covered = (t: (typeof topics)[number]): number => (t.set === undefined
    ? t.steps.filter((s) => !pending(s)).length / t.steps.length
    : t.ids.filter((id) => boxes.has(id) || quizzed.has(t.set!)).length / t.ids.length);
  const theoryTurn = (): boolean => {
    let turn = 0;
    // Prima gli argomenti d'esame, sempre dal meno coperto: nessuno deve restare fuori perché viene dopo nel programma.
    while (turn < THEORY_TURN) {
      const next = topics
        .filter((t) => (t.set === undefined ? t.steps.some(pending) : covered(t) < 1 && turn === 0 && !quizzed.has(t.set)))
        .sort((a, b) => covered(a) - covered(b) || rank(a.chapter) - rank(b.chapter))[0];
      if (!next) break;
      if (next.set !== undefined) {
        if (addQuiz(true, next.chapter)) return true;
        break;
      }
      const step = next.steps.find(pending)!;
      if (!addLesson(step, `argomento d’esame: ${next.label}`)) return turn > 0;
      turn += step.minutes;
    }
    if (turn > 0) return true;
    const order = THEORY_ORDER.filter(inChapters);
    for (const chapter of order) {
      for (const s of steps.filter((x) => x.chapter === chapter && !x.optional && pending(x))) {
        if (turn >= THEORY_TURN || !addLesson(s, 'teoria ancora da studiare')) return turn > 0;
        turn += s.minutes;
      }
    }
    return turn > 0 || order.some((chapter) => addQuiz(false, chapter));
  };

  const numericTries = new Map<string, Attempt>();
  for (const a of attempts) if (a.kind === 'numeric') numericTries.set(numericModule(a), a);
  const numericTurn = (): boolean => {
    if (numericToday.size > 0 || items.some((i) => i.type === 'numeric') || !fits(NUMERIC_MINUTES)) return false;
    if (redo.some((s) => !listed.has(keyOf(s.e.kind, s.e.id)))) return false;
    const candidates = NUMERIC.filter((m) => inChapters(m.chapter)).flatMap((m) => {
      const last = numericTries.get(m.module);
      if (!last) return [{ m, order: 1, reason: 'esercizio numerico non ancora provato' }];
      if (last.outcome !== 'pass') return [{ m, order: 0, reason: 'da rifare: l’ultimo tentativo non è passato' }];
      const since = daysBetween(romeDay(last.at), today);
      return since >= REVIEW_AFTER.padroneggiato ? [{ m, order: 2, reason: `ripasso: superato ${since} giorni fa` }] : [];
    }).sort((a, b) => a.order - b.order);
    const next = candidates[0];
    if (!next) return false;
    add({ type: 'numeric', module: next.m.module, title: next.m.title, minutes: NUMERIC_MINUTES, reason: next.reason });
    return true;
  };

  // Si alternano le aree: prima quelle senza niente di nuovo da giorni, poi la meno coperta per quanto pesa.
  /** L'ultimo giorno, prima di oggi, con materiale nuovo nell'area (per i numerici: con un tentativo). */
  const lastDayOf = (area: StudyArea | 'numeric'): string | undefined => {
    const days = area === 'numeric' ? attempts.filter((a) => a.kind === 'numeric').map((a) => romeDay(a.at))
      : area === 'theory' ? steps.flatMap((s) => (done(s) && s.at ? [romeDay(s.at)] : []))
        : firstTries.filter((t) => t.area === area).map((t) => t.day);
    return days.filter((d) => d < today).sort().at(-1);
  };
  const idle = (area: StudyArea | 'numeric'): number => {
    const last = lastDayOf(area);
    return last === undefined ? Infinity : daysBetween(last, today);
  };
  const coverage = (area: StudyArea): number => {
    if (area === 'theory') {
      const required = steps.filter((s) => inChapters(s.chapter) && !s.optional);
      return required.length ? required.filter(done).length / required.length : 0;
    }
    const mine = states.filter((s) => areaOf(s.e.kind) === area);
    return mine.length ? mine.filter((s) => s.mastery !== 'nuovo').length / mine.length : 1;
  };
  const turns = AREAS.filter((area) => WEIGHT[mode][area] > 0)
    .map((area) => ({
      take: area === 'theory' ? theoryTurn : exerciseTurn(area),
      key: [idle(area) >= (WEIGHT[mode][area] < Math.max(...Object.values(WEIGHT[mode])) - 1 ? STALE_DAYS_MINOR : STALE_DAYS) ? 0 : 1, coverage(area) / WEIGHT[mode][area], -WEIGHT[mode][area]],
    }))
    .sort((a, b) => a.key.reduce((r, v, i) => r || v - b.key[i]!, 0))
    .map((t) => t.take);
  if (budget >= NUMERIC_FROM_BUDGET && idle('numeric') >= NUMERIC_EVERY) turns.splice(1, 0, numericTurn);

  // Se l'ultimo giorno di studio non ha portato esercizi nuovi, oggi il materiale nuovo passa davanti ai ripassi.
  const lastDay = [...attempts.map((a) => romeDay(a.at)), ...steps.flatMap((s) => (done(s) && s.at ? [romeDay(s.at)] : []))]
    .filter((d) => d < today).sort().at(-1);
  const starved = lastDay !== undefined && !firstTries.some((t) => t.day === lastDay);
  const addNew = (): void => {
    let active = starved ? turns.filter((take) => take !== numericTurn) : turns;
    // `numericTurn` ne mette al massimo uno: al secondo giro esce da sé.
    while (active.length > 0 && used < left) active = active.filter((take) => take());
  };

  const reviewCap = Math.floor(left * REVIEW_SHARE);
  if (starved) addNew();
  addReviews(reviewCap);
  if (!starved) addNew();
  numericTurn();
  // Tempo avanzato senza altro di nuovo: il resto dei ripassi.
  addReviews(Infinity);
  return result();
}

