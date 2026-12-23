/** Piano di studio: impostazioni dello studente e cosa fare oggi. */
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  DEFAULT_SETTINGS, EXAM_MODES, MAX_MINUTES_PER_DAY, MIN_MINUTES_PER_DAY,
  type ChapterPath, type ExamMode, type HelpEvent, type StudyPlan, type StudySettings,
} from '@so/shared';
import type { CodeExerciseModule } from '../exercises/types.ts';
import { buildPlan, type PlanQuestion } from '../progress/plan.ts';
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
const Settings = z.strictObject({
  // `iso.date` rifiuta anche le date che non esistono (30 febbraio).
  examDate: z.iso.date().nullable(),
  mode: z.enum(Object.keys(EXAM_MODES) as [ExamMode, ...ExamMode[]]),
  minutesPerDay: z.number().int().min(MIN_MINUTES_PER_DAY).max(MAX_MINUTES_PER_DAY),
});

function savedSettings(store: ProgressStore): StudySettings {
  try {
    const saved = Settings.safeParse(JSON.parse(store.getSetting(SETTINGS_KEY) ?? 'null'));
    if (saved.success) return saved.data;
  } catch {
    // Riga illeggibile: come se non ci fosse.
  }
  return { ...DEFAULT_SETTINGS };
}

function paths(lessons: PlanRoutesDeps['lessons']): ChapterPath[] {
  try {
    return lessons?.paths() ?? [];
  } catch (e) {
    // Senza le note il piano vale lo stesso, senza lezioni.
    if (e instanceof StudyError) return [];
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
    return buildPlan({
      settings, help,
      attempts: store.listAttempts(),
      exercises: modules.flatMap((m) => m.list()),
      questions: questionsOf(bank),
      boxes: store.allBoxes(),
      lessons: paths(lessons),
      simulations: store.listSimulations().map(({ spec, submittedAt }) => ({ mode: spec.mode, durationMin: spec.durationMin, submittedAt })),
      simulationAvailable: missingContent(simulationPool(modules, bank), settings.mode).length === 0,
    }, new Date().toISOString());
  });

  app.put('/api/settings', async (req, reply) => {
    const body = Settings.safeParse(req.body);
    if (!body.success) {
      return reply.code(400).send({ error: `impostazioni non valide: data come AAAA-MM-GG, e da ${MIN_MINUTES_PER_DAY} a ${MAX_MINUTES_PER_DAY} minuti al giorno` });
    }
    store.setSetting(SETTINGS_KEY, JSON.stringify(body.data));
    return body.data;
  });
}
