/**
 * Tutto il periodo, giorno per giorno: dal 23 dicembre all'esame del 21 gennaio, con i contenuti e le note veri, uno
 * studente che fa tutto ciò che il piano chiede e risponde giusto il 70% delle volte (a caso, con seme fisso).
 * `PLAN_TABLE=<file>` scrive la tabella dei giorni.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import {
  EXAM_TOPICS, mulberry32, parseStudyRef,
  type Attempt, type ChapterPath, type ExamMode, type ExerciseSummary, type PlanItem, type StudyPlan,
} from '@so/shared';
import { loadConfig } from '../../src/config.ts';
import { dailyPlan, type SavedDay } from '../../src/progress/daily.ts';
import { type PlanInput, type PlanQuestion, type PlanSimulation } from '../../src/progress/plan.ts';
import { composeSimulation, type SimulationPool } from '../../src/simulation/compose.ts';
import { openStore } from '../../src/store/db.ts';
import { createLessons } from '../../src/study/lessons.ts';
import { loadTheoryBank } from '../../src/theory/bank.ts';
import { romeDay } from '../../src/rome.ts';
import { dueQuestions, nextState, unseenQuestions, type LeitnerState } from '../../src/theory/leitner.ts';

const { contentDir, vaultDir } = loadConfig({});
const bank = loadTheoryBank(path.join(contentDir, 'theory'));

const readExercises = (kind: 'script' | 'program', dir: string): ExerciseSummary[] =>
  fs.readdirSync(path.join(contentDir, dir)).filter((id) => !id.startsWith('_')).sort().map((id) => {
    const j = JSON.parse(fs.readFileSync(path.join(contentDir, dir, id, 'exercise.json'), 'utf8'));
    return { ...j, id, kind, ...(j.threadFunction && { variant: 'thread-function' }) } as ExerciseSummary;
  });
// I monitor arrivano con il Task 12: qui ce ne sono dieci finti, che chiedono le sezioni del capitolo 11.
const MONITORS: ExerciseSummary[] = Array.from({ length: 10 }, (_, i) => ({
  id: `m${String(i + 1).padStart(2, '0')}`, kind: 'monitor', title: `Monitor ${i + 1}`, chapter: 11, family: 'monitor',
  study: ['11.2', i % 2 ? '11.1.3' : '11.1.4'], ...(i < 4 && { exam: 'Prova finale' }),
}));
const REAL = [...readExercises('script', 'scripts'), ...readExercises('program', 'program')];

const questions: PlanQuestion[] = [
  ...bank.chapters().flatMap((c) => bank.byChapter(c.chapter).map((q) => ({ id: q.id, chapter: c.chapter, sezione: q.sezione, topic: q.topic }))),
  ...bank.extraSets().flatMap((s) => bank.byExtra(s.key).map((q) => ({ id: q.id, chapter: s.chapter, set: s.key, sezione: q.sezione, topic: q.topic }))),
];

const vault = fs.existsSync(path.join(vaultDir, 'Sistemi Operativi'));
const basePaths = (): ChapterPath[] => {
  const store = openStore(':memory:');
  const paths = createLessons({ vaultDir, bank, store, exercises: () => [...REAL, ...MONITORS] }).paths();
  store.close();
  return paths;
};

const REFERENCE = vault ? basePaths() : [];
const DAY = 86_400_000;
const START = Date.parse('2026-12-23T17:00:00Z');
const EXAM = '2027-01-21';
const DAYS = 30; // 23 dicembre … 21 gennaio
const dayLabel = (d: number) => new Date(START + d * DAY).toISOString().slice(5, 10);

interface Day { day: number; plan: StudyPlan | null; end: StudyPlan | null }
interface Run { days: Day[]; exercises: ExerciseSummary[]; doneBefore: Set<string>[]; attempts: Attempt[] }

/** Come sulla home vera: si fa la prima voce da fare, si ricarica, e così via finché l'elenco del giorno ha voci aperte. */
function simulate(opts: { minutes: number; mode?: ExamMode; monitors?: boolean; skip?: (day: number) => boolean; seed?: number }): Run {
  const rng = mulberry32(opts.seed ?? 7);
  const right = () => rng() < 0.7;
  const mode = opts.mode ?? 'finale';
  const exercises = opts.monitors === false ? REAL : [...REAL, ...MONITORS];
  const attempts: Attempt[] = [];
  const boxes = new Map<string, LeitnerState>();
  const lessons = basePaths();
  const simulations: PlanSimulation[] = [];
  const pool: SimulationPool = {
    scripts: exercises.filter((e) => e.kind === 'script'), programs: exercises.filter((e) => e.kind === 'program'),
    monitors: exercises.filter((e) => e.kind === 'monitor'),
    theory: questions.map((q) => ({ id: q.id, chapter: q.chapter, topic: bank.get(q.id)!.topic })),
  };
  const run: Run = { days: [], exercises, doneBefore: [], attempts };
  let clock = 0;
  const input = (): PlanInput => ({
    settings: { examDate: EXAM, mode, minutesPerDay: opts.minutes }, attempts, help: [], exercises, questions, boxes, lessons, simulations,
    simulationAvailable: opts.monitors !== false || mode === 'itinere',
  });
  const attempt = (a: Omit<Attempt, 'at' | 'durationMs' | 'simulationId' | 'outcome'>, simulationId: string | null = null) =>
    attempts.push({ ...a, outcome: right() ? 'pass' : 'fail', durationMs: 0, at: new Date(clock += 1000).toISOString(), simulationId });
  const answer = (id: string) => {
    attempt({ kind: 'theory', exerciseId: id, chapter: bank.get(id)!.chapter });
    boxes.set(id, nextState(boxes.get(id) ?? null, attempts.at(-1)!.outcome === 'pass', attempts.at(-1)!.at));
  };
  const chapterOf = (kind: string, id: string) => exercises.find((e) => e.kind === kind && e.id === id)!.chapter;

  const perform = (item: PlanItem, day: number) => {
    if (item.type === 'theory') {
      const ids = questions.filter((q) => q.chapter === item.chapter && q.set === item.set).map((q) => q.id);
      // Quello che serve la route: proprio le domande contate.
      const isExam = (id: string) => bank.get(id)!.topic !== undefined;
      const served = (item.review ? dueQuestions(ids, boxes, new Date(clock).toISOString(), isExam) : unseenQuestions(ids, boxes, isExam)).slice(0, item.count);
      const answered = new Set(attempts.filter((a) => romeDay(a.at) === romeDay(new Date(clock).toISOString()) && a.simulationId === null).map((a) => a.exerciseId));
      expect(served, `${dayLabel(day)} quiz ${item.chapter}`).toEqual(item.ids.filter((id) => !answered.has(id)));
      served.forEach(answer);
    } else if (item.type === 'lesson') {
      const step = lessons.find((p) => p.chapter === item.chapter)!.steps.find((s) => s.sezione === item.sezione)!;
      step.status = 'fatta';
      step.at = new Date(clock += 1000).toISOString();
      questions.filter((q) => q.chapter === item.chapter && !q.set && step.sezioni.includes(q.sezione!)).slice(0, 5).forEach((q) => answer(q.id));
    } else if (item.type === 'code') {
      attempt({ kind: item.kind, exerciseId: item.exerciseId, chapter: chapterOf(item.kind, item.exerciseId) });
    } else if (item.type === 'numeric') {
      attempt({ kind: 'numeric', exerciseId: `${item.module}:x`, chapter: 13 });
    } else {
      const spec = composeSimulation(day, new Date(clock).toISOString(), item.mode, pool);
      for (const id of spec.programs) attempt({ kind: 'program', exerciseId: id, chapter: chapterOf('program', id) }, spec.id);
      if (spec.script) attempt({ kind: 'script', exerciseId: spec.script, chapter: 12 }, spec.id);
      if (spec.monitor) attempt({ kind: 'monitor', exerciseId: spec.monitor, chapter: 11 }, spec.id);
      for (const b of spec.theoryBlocks) for (const id of b.questions) attempt({ kind: 'theory', exerciseId: id, chapter: bank.get(id)!.chapter }, spec.id);
      simulations.push({ mode: item.mode, durationMin: spec.durationMin, submittedAt: new Date(clock += 1000).toISOString() });
    }
  };

  let saved: SavedDay | null = null;
  for (let day = 0; day < DAYS; day++) {
    clock = START + day * DAY;
    run.doneBefore.push(new Set(lessons.flatMap((p) => p.steps.filter((s) => s.status === 'fatta').map((s) => `${p.chapter}/${s.sezione}`))));
    if (opts.skip?.(day)) {
      run.days.push({ day, plan: null, end: null });
      continue;
    }
    const load = () => {
      const r = dailyPlan(input(), saved, new Date(clock += 1000).toISOString());
      saved = r.save;
      return r.plan;
    };
    let now = load();
    const list = saved!.items;
    // Un esercizio non superato resta aperto: lo studente va avanti con il resto.
    const tried = new Set<number>();
    for (;;) {
      const i = now.items.findIndex((x, j) => !x.done && !tried.has(j));
      if (i < 0) break;
      tried.add(i);
      perform(now.items[i]!, day);
      const shown = now.items;
      now = load();
      // Ciò che lo studente vede: stesse voci, stesso ordine; un quiz può solo restare con meno domande.
      expect(now.items.map(identity), `${dayLabel(day)}: le voci mostrate sono cambiate`).toEqual(shown.map(identity));
      // Fatta, torna a mostrare il totale che aveva.
      now.items.forEach((x, j) => { if (!x.done) expect(x.minutes, `${dayLabel(day)}: ${identity(x)}`).toBeLessThanOrEqual(shown[j]!.minutes); });
      expect(saved!.items, `${dayLabel(day)}: l’elenco è cambiato`).toEqual(list);
    }
    run.days.push({ day, plan: { ...now, items: list }, end: now });
  }
  return run;
}

/** La voce senza ciò che il lavoro fatto può cambiare. */
const identity = ({ done: _, tried: _t, reason: _r, minutes: _m, ...i }: PlanItem): string => JSON.stringify({ ...i, ...('count' in i && { count: undefined }) });

const areaOf = (item: PlanItem): string | null => (item.type === 'code' ? (item.kind === 'program' ? 'c' : item.kind)
  : item.type === 'theory' || item.type === 'lesson' ? 'theory' : null);
const short = (i: PlanItem): string => (i.type === 'code' ? `${i.exerciseId.split('-')[0]}${i.reason.startsWith('nuovo') ? '' : i.reason.startsWith('da rifare') ? '↻' : '°'} ${i.minutes}`
  : i.type === 'lesson' ? `§${i.sezione} ${i.minutes}` : i.type === 'theory' ? `${i.review ? 'R' : 'Q'}${i.set ?? i.chapter}×${i.count}`
    : i.type === 'numeric' ? `num:${i.module}` : `SIMULAZIONE ${i.minutes}`);

const tables: string[] = [];
afterAll(() => {
  if (process.env.PLAN_TABLE) fs.writeFileSync(process.env.PLAN_TABLE, tables.join('\n\n') + os.EOL);
});
function table(title: string, run: Run): void {
  tables.push([`### ${title}`, '', '| Giorno | Mancano | Minuti | Voci (in ordine) |', '|---|---|---|---|',
    ...run.days.map(({ day, plan }) => `| ${dayLabel(day)} | ${DAYS - 1 - day} | ${plan ? plan.items.reduce((n, i) => n + i.minutes, 0) : '–'} | ${plan ? plan.items.map(short).join(', ') : 'saltato'} |`),
  ].join('\n'));
  const last = run.days.findLast((d) => d.end)!.end!;
  tables.push(`Preparazione alla fine: ${last.readiness.map((r) => `${r.area} ${r.done}/${r.total}`).join(', ')}`);
}

function check(run: Run, minutes: number): void {
  const lastDay = new Map<string, number>();
  for (const { day, plan, end } of run.days) {
    if (!plan || !end) continue;
    const at = `${dayLabel(day)} (mancano ${plan.daysLeft})`;
    expect(plan.daysLeft, at).toBe(DAYS - 1 - day);
    const sim = plan.items.some((i) => i.type === 'simulation');
    const total = plan.items.reduce((n, i) => n + i.minutes, 0);
    if (sim) {
      expect(plan.items[0]!.type, at).toBe('simulation');
      expect(plan.items.slice(1).every((i) => i.type === 'theory'), at).toBe(true);
    } else {
      expect(total - Math.max(0, ...plan.items.map((i) => i.minutes)), at).toBeLessThanOrEqual(minutes);
      const codes = plan.items.flatMap((i) => (i.type === 'code' ? [i.exerciseId] : []));
      expect(new Set(codes).size, `${at}: esercizio ripetuto`).toBe(codes.length);
    }
    const done = new Set(run.doneBefore[day]);
    for (const item of plan.items) {
      if (item.type === 'lesson') done.add(`${item.chapter}/${item.sezione}`);
      if (item.type !== 'code') continue;
      const ex = run.exercises.find((e) => e.kind === item.kind && e.id === item.exerciseId)!;
      for (const ref of ex.study ?? []) {
        const r = parseStudyRef(ref)!;
        const step = REFERENCE.find((p) => p.chapter === r.chapter)?.steps.find((s) => s.sezioni.includes(r.sezione));
        // Negli ultimi due giorni non si aprono tappe nuove, nemmeno per ciò che torna da una simulazione.
        if (step && plan.daysLeft! > 1 && !item.reason.startsWith('ripasso')) expect(done.has(`${r.chapter}/${step.sezione}`), `${at}: §${ref} prima di ${ex.id}`).toBe(true);
      }
      if (lastDay.get(ex.id) === day - 1) expect(item.reason, `${at}: ${ex.id} due giorni di fila`).toMatch(/^da rifare/);
      lastDay.set(ex.id, day);
    }
    if (plan.daysLeft! <= 1) {
      expect(sim, at).toBe(false);
      expect(plan.items.filter((i) => i.type === 'lesson' || i.type === 'numeric'), at).toEqual([]);
      expect(plan.items.filter((i) => (i.type === 'code' && i.reason.startsWith('nuovo')) || (i.type === 'theory' && !i.review)), at).toEqual([]);
    }
  }
}

/** Gli argomenti d'esame di cui si è vista almeno una domanda prima della vigilia. */
const topicsSeen = (run: Run) => new Set(run.attempts.filter((a) => a.kind === 'theory' && a.at < '2027-01-20').map((a) => bank.get(a.exerciseId)!.topic).filter(Boolean));

/** Le aree che ricevono materiale nuovo (non ripassi, non simulazioni) in ciascuna delle quattro settimane. */
const weeks = (run: Run): string[][] => [0, 1, 2, 3].map((w) => [...new Set(
  run.days.slice(w * 7, w === 3 ? DAYS - 1 : w * 7 + 7).flatMap((d) => d.plan?.items ?? [])
    .filter((i) => i.type === 'lesson' || (i.type === 'theory' && !i.review) || (i.type === 'code' && i.reason.startsWith('nuovo')))
    .flatMap((i) => areaOf(i) ?? []),
)].sort());
const simulationDays = (run: Run) => run.days.filter((d) => d.plan?.items.some((i) => i.type === 'simulation')).map((d) => d.plan!.daysLeft);
const newExercises = (run: Run) => new Set(run.days.flatMap((d) => d.plan?.items ?? []).flatMap((i) => (i.type === 'code' && i.reason.startsWith('nuovo') ? [i.exerciseId] : [])));
const planned = (run: Run, prefix: RegExp) => [...newExercises(run)].filter((id) => prefix.test(id)).length;

describe.skipIf(!vault)('tutto il periodo', { timeout: 120_000 }, () => {
  const ALL = ['c', 'monitor', 'script', 'theory'];

  test('90 minuti al giorno', () => {
    const run = simulate({ minutes: 90 });
    table('90 minuti al giorno, prova finale', run);
    check(run, 90);
    // Finché ce n'è: script e C di nuovi finiscono, incontrati anche nelle simulazioni.
    for (const week of weeks(run).slice(0, 2)) expect(week).toEqual(ALL);
    for (const week of weeks(run).slice(0, 3)) expect(week).toEqual(expect.arrayContaining(['monitor', 'theory']));
    // Negli ultimi 5 giorni si apre solo materiale d'esame: l'ultima settimana può non avere monitor nuovi.
    expect(weeks(run)[3]).toContain('theory');
    expect(simulationDays(run)).toEqual([14, 11, 8, 5, 2]);
    // Quello che pesa di più all'esame non resta fuori.
    const seen = new Set(run.attempts.map((a) => a.exerciseId));
    for (const e of run.exercises.filter((x) => x.exam)) if (e.kind !== 'program' || e.family === 'fork-pipe') expect(seen, e.id).toContain(e.id);
    expect(planned(run, /^m/)).toBeGreaterThanOrEqual(7);
    expect(topicsSeen(run).size).toBe(EXAM_TOPICS.length);
  });

  test('30 minuti al giorno', () => {
    const run = simulate({ minutes: 30 });
    table('30 minuti al giorno, prova finale', run);
    check(run, 30);
    // Una prova (120 minuti) ogni 8 giorni: le altre giornate restano per studiare.
    for (const week of weeks(run).slice(0, 3)) expect(week).toEqual(expect.arrayContaining(['script', 'theory']));
    // Un monitor (35 minuti) in 30 non entra ogni settimana, se ci sono esercizi da rifare.
    // Nella seconda può essere un rifacimento: il primo monitor nuovo dopo può cadere il giorno seguente.
    expect(weeks(run)[0]).toContain('monitor');
    const monitorWork = run.days.slice(7, 14).flatMap((d) => d.plan?.items ?? []).filter((i) => i.type === 'code' && i.exerciseId.startsWith('m'));
    expect(monitorWork.length).toBeGreaterThanOrEqual(1);
    // Il terzo monitor nuovo entro il quindicesimo giorno (indice 14).
    const newMonitorDays = run.days.flatMap((d) => (d.plan?.items ?? []).flatMap((i) => (i.type === 'code' && i.kind === 'monitor' && i.reason.startsWith('nuovo') ? [[i.exerciseId, d.day] as const] : [])));
    const firstSeen = [...new Map(newMonitorDays.toReversed())].map(([, day]) => day).sort((a, b) => a - b);
    expect(firstSeen[2]).toBeLessThanOrEqual(14);
    // L'ultima settimana: negli ultimi 5 giorni si apre solo materiale d'esame.
    expect(weeks(run)[3]).toContain('theory');
    // Il C nella finale è facoltativo: con poco tempo riceve materiale nuovo solo un paio di volte.
    expect(weeks(run).flat().filter((a) => a === 'c').length).toBeGreaterThanOrEqual(2);
    expect(simulationDays(run)).toEqual([14, 6]);
    expect(planned(run, /^m/)).toBeGreaterThanOrEqual(3);
    // In 30 minuti al giorno non ci sta tutto: gli script nuovi sono pochi, ma vengono dagli esami.
    expect(planned(run, /^s/)).toBeGreaterThanOrEqual(6);
    expect(topicsSeen(run).size).toBeGreaterThanOrEqual(10);
  });

  test('90 minuti, saltando la seconda settimana', () => {
    const run = simulate({ minutes: 90, skip: (d) => d >= 7 && d < 14 });
    table('90 minuti al giorno, seconda settimana saltata', run);
    check(run, 90);
    for (const i of [0, 2]) expect(weeks(run)[i]).toEqual(ALL);
    expect(weeks(run)[3]).toContain('theory');
    expect(simulationDays(run)).toEqual([14, 11, 8, 5, 2]);
  });

  test('i contenuti di oggi, senza monitor: nessun monitor e nessuna simulazione finale', () => {
    const run = simulate({ minutes: 90, monitors: false });
    table('90 minuti al giorno, contenuti di oggi (senza monitor)', run);
    check(run, 90);
    for (const week of weeks(run)) expect(week).toEqual(['c', 'script', 'theory']);
    expect(simulationDays(run)).toEqual([]);
  });

  test('prova in itinere: solo C e capitoli 1–5', () => {
    const run = simulate({ minutes: 90, mode: 'itinere' });
    table('90 minuti al giorno, prova in itinere', run);
    check(run, 90);
    // Dopo, i capitoli 1–5 sono finiti: restano i ripassi.
    for (const week of weeks(run).slice(0, 2)) expect(week).toEqual(expect.arrayContaining(['c', 'theory']));
    for (const i of run.days.flatMap((d) => d.plan?.items ?? [])) {
      if (i.type === 'code') expect(i.kind).toBe('program');
      if (i.type === 'theory') expect(i.chapter).toBeLessThanOrEqual(5);
    }
  });
});
