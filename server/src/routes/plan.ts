/** Piano di studio: impostazioni dello studente e cosa fare oggi. */
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  DEFAULT_SETTINGS, EXAM_MODES, MAX_MINUTES_PER_DAY, MIN_MINUTES_PER_DAY,
  type ExamMode, type HelpEvent, type StudyPlan, type StudySettings,
} from '@so/shared';
import type { CodeExerciseModule } from '../exercises/types.ts';
import { dailyPlan, type SavedDay } from '../progress/daily.ts';
import type { PlanInput, PlanQuestion } from '../progress/plan.ts';
import { missingContent } from '../simulation/compose.ts';
import type { ProgressStore } from '../store/db.ts';
import { StudyError, type Lessons } from '../study/lessons.ts';
import type { TheoryBank } from '../theory/bank.ts';
import { simulationPool } from './simulation.ts';

export interface PlanRoutesDeps {
  modules: CodeExerciseModule[];
  bank: TheoryBank;
  store: ProgressStore;
  lessons?: Pick<Lessons, 'paths'>;
}

const SETTINGS_KEY = 'study';
/** L'elenco di oggi, come è stato composto. */
const DAY_KEY = 'plan-day';
const Settings = z.strictObject({
  // `iso.date` rifiuta anche le date che non esistono (30 febbraio).
  examDate: z.iso.date().nullable(),
  mode: z.enum(Object.keys(EXAM_MODES) as [ExamMode, ...ExamMode[]]),
  minutesPerDay: z.number().int().min(MIN_MINUTES_PER_DAY).max(MAX_MINUTES_PER_DAY),
});

/** Come dire allo studente quale campo non va. */
const FIELD_ERROR: Record<keyof StudySettings, string> = {
  examDate: 'la data dell’esame va scritta come AAAA-MM-GG, e deve esistere',
  mode: `la prova è una fra ${Object.keys(EXAM_MODES).join(', ')}`,
  minutesPerDay: `i minuti al giorno vanno da ${MIN_MINUTES_PER_DAY} a ${MAX_MINUTES_PER_DAY}, senza decimali`,
};

function savedDay(store: ProgressStore): SavedDay | null {
  try {
    const saved = JSON.parse(store.getSetting(DAY_KEY) ?? 'null') as SavedDay | null;
    if (typeof saved?.day === 'string' && saved.settings && Array.isArray(saved.items)) return saved;
  } catch {
    // Riga illeggibile: l'elenco si rifà.
  }
  return null;
}

function savedSettings(store: ProgressStore): StudySettings {
  try {
    const saved = Settings.safeParse(JSON.parse(store.getSetting(SETTINGS_KEY) ?? 'null'));
    if (saved.success) return saved.data;
  } catch {
    // Riga illeggibile: come se non ci fosse.
  }
  return { ...DEFAULT_SETTINGS };
}

/** Le tappe di «Studia», e ciò che delle note non si legge. */
function lessonsOf(lessons: PlanRoutesDeps['lessons']): Pick<PlanInput, 'lessons' | 'lessonProblems'> {
  try {
    const paths = lessons?.paths() ?? [];
    return { lessons: paths, lessonProblems: [...new Set(paths.flatMap((p) => (p.problem ? [p.problem] : [])))] };
  } catch (e) {
    // Senza le note il piano vale lo stesso, senza lezioni.
    if (e instanceof StudyError) return { lessons: [], lessonProblems: [e.message] };
    throw e;
  }
}

function questionsOf(bank: TheoryBank): PlanQuestion[] {
  return [
    ...bank.chapters().flatMap(({ chapter }) => bank.byChapter(chapter).map(({ id, sezione, topic }) => ({ id, chapter, sezione, topic }))),
    ...bank.extraSets().flatMap(({ key, chapter }) => bank.byExtra(key).map(({ id, sezione, topic }) => ({ id, chapter, sezione, topic, set: key }))),
  ];
}

export function registerPlanRoutes(app: FastifyInstance, { modules, bank, store, lessons }: PlanRoutesDeps): void {
  app.get('/api/plan', async (): Promise<StudyPlan> => {
    const settings = savedSettings(store);
    // ── Aiuti sugli esercizi (Task 22): qui va `store.listHelp()`. ─────────────────────────────────────────────
    const help: HelpEvent[] = [];
    const missing = missingContent(simulationPool(modules, bank), settings.mode);
    const { plan, save } = dailyPlan({
      settings, help,
      attempts: store.listAttempts(),
      exercises: modules.flatMap((m) => m.list()),
      questions: questionsOf(bank),
      boxes: store.allBoxes(),
      ...lessonsOf(lessons),
      simulations: store.listSimulations().map(({ spec, submittedAt }) => ({ mode: spec.mode, durationMin: spec.durationMin, submittedAt })),
      simulationAvailable: missing.length === 0,
      simulationMissing: missing,
    }, savedDay(store), new Date().toISOString());
    store.setSetting(DAY_KEY, JSON.stringify(save));
    return plan;
  });

  app.put('/api/settings', async (req, reply) => {
    const body = Settings.safeParse(req.body);
    if (!body.success) {
      const wrong = [...new Set(body.error.issues.map((i) => FIELD_ERROR[i.path[0] as keyof StudySettings]
        ?? (i.code === 'unrecognized_keys' ? `campo sconosciuto: ${i.keys.join(', ')}` : 'serve un oggetto con data, prova e minuti')))];
      return reply.code(400).send({ error: `impostazioni non valide: ${wrong.join('; ')}` });
    }
    store.setSetting(SETTINGS_KEY, JSON.stringify(body.data));
    return body.data;
  });
}
