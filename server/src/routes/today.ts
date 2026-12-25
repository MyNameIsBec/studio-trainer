/** «Oggi» per le materie diverse da Sistemi Operativi: che cosa fare, e le poche impostazioni da cui dipende. */
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { DEFAULT_TODAY_MINUTES, MAX_MINUTES_PER_DAY, MIN_MINUTES_PER_DAY, SUBJECTS, type PlannedSubject, type TodaySettingsChange, type TodayView } from '@so/shared';
import { examDateOf, pathsOf, type SubjectContext } from '../subjects/context.ts';
import { parseSavedToday, todayPlan } from '../today/day.ts';
import type { SubjectInput } from '../today/subject.ts';
import { questionsOf, SETTINGS_KEY } from './plan.ts';

/** Minuti ed elenco del giorno sono comuni: stanno nell'archivio della prima materia. Le date, ciascuna nel suo. */
const MINUTES_KEY = 'today-minutes';
const DAY_KEY = 'today-day';

const Minutes = z.number().int().min(MIN_MINUTES_PER_DAY).max(MAX_MINUTES_PER_DAY);
// `iso.date` rifiuta anche le date che non esistono (30 febbraio).
const ExamDate = z.iso.date().nullable();
const Change = z.strictObject({
  minutesPerDay: Minutes.optional(),
  examDates: z.strictObject({ statistica: ExamDate.optional(), fisica: ExamDate.optional() }).optional(),
}).refine((c) => c.minutesPerDay !== undefined || c.examDates !== undefined) satisfies z.ZodType<TodaySettingsChange>;

/** Come dire allo studente che cosa non va. */
function problemOf(issue: z.core.$ZodIssue): string {
  const [field, subject] = issue.path;
  if (issue.code === 'unrecognized_keys') return `campo sconosciuto: ${issue.keys.join(', ')}`;
  if (field === 'minutesPerDay') return `i minuti al giorno vanno da ${MIN_MINUTES_PER_DAY} a ${MAX_MINUTES_PER_DAY}, senza decimali`;
  if (subject !== undefined) return `la data dell’esame di ${SUBJECTS[subject as PlannedSubject].label} va scritta come AAAA-MM-GG, e deve esistere`;
  return 'servono data o minuti';
}

type Planned = SubjectContext & { profile: { id: PlannedSubject } };

function inputOf({ profile, store, bank, modules, calc, lessons }: Planned): SubjectInput {
  const { paths, problems } = pathsOf(lessons);
  return {
    id: profile.id, examDate: examDateOf(store),
    attempts: store.listAttempts(), help: store.listHelp(), boxes: store.allBoxes(),
    r: modules.filter((m) => m.kind === 'r').flatMap((m) => m.list()), calc: calc?.list() ?? [],
    questions: questionsOf(bank).filter((q) => q.set === undefined),
    lessons: paths, lessonProblems: problems,
    // Da collegare: la prova intera di Statistica (Task 9) e l'orale di Fisica (Task 10), come `rehearsal`.
  };
}

export function registerTodayRoutes(app: FastifyInstance, subjects: SubjectContext[]): void {
  const planned = subjects.filter((s): s is Planned => s.profile.id !== 'so');
  const shared = planned[0]?.store;
  if (!shared) return;
  const minutes = (): number => Minutes.catch(DEFAULT_TODAY_MINUTES).parse(Number(shared.getSetting(MINUTES_KEY) ?? NaN));

  // Senza attese fra lettura e scrittura: due schede ricevono lo stesso elenco.
  app.get('/api/today', async (): Promise<TodayView> => {
    const { view, save } = todayPlan(planned.map(inputOf), minutes(), parseSavedToday(shared.getSetting(DAY_KEY)), new Date().toISOString());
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
}
