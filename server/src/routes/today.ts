/** «Oggi» per le materie diverse da Sistemi Operativi: che cosa fare, e le poche impostazioni da cui dipende. */
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  DEFAULT_TODAY_MINUTES, MAX_MINUTES_PER_DAY, MIN_MINUTES_PER_DAY, minutesUsed, R_SLOTS, SUBJECTS, type ExerciseSummary, type PlannedSubject, type TodayExamChange, type TodaySettingsChange, type TodayView,
} from '@so/shared';
import { examState } from '../exams/state.ts';
import { oralExams } from '../oral/exams.ts';
import { romeDay } from '../rome.ts';
import type { ProgressStore } from '../store/db.ts';
import { examDateOf, pathsOf, type SubjectContext } from '../subjects/context.ts';
import { parseSavedToday, todayPlan } from '../today/day.ts';
import type { WrittenExams } from '../today/rehearsal.ts';
import type { SubjectInput } from '../today/subject.ts';
import { questionsOf, SETTINGS_KEY } from './plan.ts';

/** Minuti ed elenco del giorno sono comuni: stanno nell'archivio della prima materia. Le date, ciascuna nel suo. */
const MINUTES_KEY = 'today-minutes';
const DAY_KEY = 'today-day';
/** «Non oggi» e il suo contrario: vale solo per il giorno scritto accanto. */
const EXAM_KEY = 'today-exam';

const Minutes = z.number().int().min(MIN_MINUTES_PER_DAY).max(MAX_MINUTES_PER_DAY);
// `iso.date` rifiuta anche le date che non esistono (30 febbraio).
const ExamDate = z.iso.date().nullable();
const Change = z.strictObject({
  minutesPerDay: Minutes.optional(),
  examDates: z.strictObject({ statistica: ExamDate.optional(), fisica: ExamDate.optional() }).optional(),
}).refine((c) => c.minutesPerDay !== undefined || c.examDates !== undefined) satisfies z.ZodType<TodaySettingsChange>;

const ExamChange = z.strictObject({ exam: z.enum(['today', 'later']), day: z.iso.date() }) satisfies z.ZodType<TodayExamChange>;

/** Come dire allo studente che cosa non va. */
function problemOf(issue: z.core.$ZodIssue): string {
  const [field, subject] = issue.path;
  if (issue.code === 'unrecognized_keys') return `campo sconosciuto: ${issue.keys.join(', ')}`;
  if (field === 'minutesPerDay') return `i minuti al giorno vanno da ${MIN_MINUTES_PER_DAY} a ${MAX_MINUTES_PER_DAY}, senza decimali`;
  if (subject !== undefined) return `la data dell’esame di ${SUBJECTS[subject as PlannedSubject].label} va scritta come AAAA-MM-GG, e deve esistere`;
  return 'servono data o minuti';
}

type Planned = SubjectContext & { profile: { id: PlannedSubject } };

/** Gli appelli da parte sono gli stessi che la prova mista non tocca. */
function writtenExams(store: ProgressStore, r: ExerciseSummary[], now: string): WrittenExams {
  const { pool, held, kept, abandoned } = examState(store, r);
  const left = new Set(abandoned.filter((e) => e.kind === 'appello').flatMap((e) => e.exercises.map((x) => x.id)));
  const started = kept.at(-1)?.startedAt;
  const abandonedAt = store.lastAbandonedAt();
  const all = store.listRExams();
  const open = all.find((e) => e.submittedAt === null)?.spec;
  const submitted = all.flatMap((e) => e.submittedAt ?? []).sort().at(-1);
  return {
    held: held.map(({ key, label, exercises }) => ({ key, label, ...(exercises.some((e) => left.has(e.id)) && { seen: true }) })),
    mixed: pool.length >= R_SLOTS.length,
    lastStart: started === undefined ? null : romeDay(started),
    abandonedOn: abandonedAt === null ? null : romeDay(abandonedAt),
    lastDay: submitted === undefined ? null : romeDay(submitted),
    open: open ? { id: open.id, label: open.label, left: Math.max(0, open.durationMin - minutesUsed(open.startedAt, now)), exercises: open.exercises.map((e) => e.id) } : null,
  };
}

function inputOf({ profile, store, bank, modules, calc, lessons, oral }: Planned, now: string): SubjectInput {
  const { paths, problems } = pathsOf(lessons);
  const [attempts, help] = [store.listAttempts(), store.listHelp()];
  const r = modules.filter((m) => m.kind === 'r').flatMap((m) => m.list());
  return {
    id: profile.id, examDate: examDateOf(store),
    attempts, help, boxes: store.allBoxes(),
    r, calc: calc?.list() ?? [],
    questions: questionsOf(bank).filter((q) => q.set === undefined),
    lessons: paths, lessonProblems: problems,
    ...(r.length > 0 && { exams: writtenExams(store, r, now) }),
    ...(oral && { oral: { questions: oral.list(), exams: oralExams(attempts, romeDay(now)) } }),
  };
}

export function registerTodayRoutes(app: FastifyInstance, subjects: SubjectContext[]): void {
  const planned = subjects.filter((s): s is Planned => s.profile.id !== 'so');
  const shared = planned[0]?.store;
  if (!shared) return;
  const minutes = (): number => Minutes.catch(DEFAULT_TODAY_MINUTES).parse(Number(shared.getSetting(MINUTES_KEY) ?? NaN));

  const examChoice = (today: string): TodayExamChange['exam'] | undefined => {
    const [day, exam] = (shared.getSetting(EXAM_KEY) ?? '').split(' ');
    return day === today && (exam === 'today' || exam === 'later') ? exam : undefined;
  };

  // Senza attese fra lettura e scrittura: due schede ricevono lo stesso elenco.
  app.get('/api/today', async (): Promise<TodayView> => {
    const now = new Date().toISOString();
    const { view, save } = todayPlan(planned.map((s) => inputOf(s, now)), minutes(), parseSavedToday(shared.getSetting(DAY_KEY)), now, examChoice(romeDay(now)));
    shared.setSetting(DAY_KEY, JSON.stringify(save));
    return view;
  });

  app.put('/api/today/settings', async (req, reply) => {
    const body = Change.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: `impostazioni non valide: ${[...new Set(body.error.issues.map(problemOf))].join('; ')}` });
    const { minutesPerDay, examDates = {} } = body.data;
    if (minutesPerDay !== undefined) shared.setSetting(MINUTES_KEY, String(minutesPerDay));
    for (const { profile, store } of planned) {
      const examDate = examDates[profile.id];
      if (examDate !== undefined) store.setSetting(SETTINGS_KEY, JSON.stringify({ examDate }));
    }
    return { ok: true };
  });

  app.put('/api/today/exam', async (req, reply) => {
    const body = ExamChange.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: 'servono la scelta («today» o «later») e il giorno' });
    const { exam, day } = body.data;
    if (day !== romeDay(new Date().toISOString())) return reply.code(409).send({ error: 'nel frattempo il giorno è cambiato: ecco l’elenco di oggi' });
    shared.setSetting(EXAM_KEY, `${day} ${exam}`);
    return { ok: true };
  });
}
