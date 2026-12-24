/** Una materia sul server: profilo, progressi, domande, esercizi e lezioni, separati da quelli delle altre. */
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { resumeStep, type ChapterPath, type SubjectId, type SubjectOverview, type SubjectProfile } from '@so/shared';
import type { Config } from '../config.ts';
import type { CodeExerciseModule } from '../exercises/types.ts';
import { SETTINGS_KEY } from '../routes/plan.ts';
import { openStore, type ProgressStore } from '../store/db.ts';
import { createLessons, StudyError, type Lessons } from '../study/lessons.ts';
import { loadTheoryBank, type TheoryBank } from '../theory/bank.ts';

export interface SubjectContext {
  profile: SubjectProfile;
  store: ProgressStore;
  bank: TheoryBank;
  modules: CodeExerciseModule[];
  /** Se manca, `buildApp` la ricava dagli altri campi. */
  lessons?: Lessons;
}

/** Sistemi Operativi resta dov'era, le altre materie hanno una cartella propria. */
export const subjectContentDir = ({ contentDir }: Pick<Config, 'contentDir'>, id: SubjectId): string => (id === 'so' ? contentDir : path.join(contentDir, id));
export const progressFile = ({ dataDir }: Pick<Config, 'dataDir'>, id: SubjectId): string =>
  path.join(id === 'so' ? dataDir : path.join(dataDir, id), 'progress.sqlite');

/** Apre progressi e domande della materia; creano ciò che manca solo i progressi. */
export function openSubject(config: Config, profile: SubjectProfile, modules: CodeExerciseModule[] = []): SubjectContext {
  const file = progressFile(config, profile.id);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  return {
    profile, modules,
    store: openStore(file),
    bank: loadTheoryBank(path.join(subjectContentDir(config, profile.id), 'theory'), profile),
  };
}

export const subjectLessons = (config: Config, { profile, store, bank, modules }: SubjectContext): Lessons =>
  createLessons({ vaultDir: config.vaultDir, bank, store, exercises: () => modules.flatMap((m) => m.list()), subject: profile });

const ExamDate = z.looseObject({ examDate: z.iso.date().nullable() });

function examDateOf(store: ProgressStore): string | null {
  try {
    return ExamDate.parse(JSON.parse(store.getSetting(SETTINGS_KEY) ?? 'null')).examDate;
  } catch {
    return null; // mai scritta, o illeggibile
  }
}

/** Le tappe, e ciò che delle note non si legge. */
function pathsOf(lessons: Lessons | undefined): { paths: ChapterPath[]; problems: string[] } {
  try {
    const paths = lessons?.paths() ?? [];
    return { paths, problems: [...new Set(paths.flatMap((p) => p.problem ?? []))] };
  } catch (e) {
    if (e instanceof StudyError) return { paths: [], problems: [e.message] };
    throw e;
  }
}

/** Data d'esame, avanzamento e contenuti mancanti, per la pagina iniziale. */
export function subjectOverview(config: Config, { profile, store, bank, modules, lessons }: Omit<SubjectContext, 'bank'> & { bank?: TheoryBank }): SubjectOverview {
  const { paths, problems } = pathsOf(lessons);
  const required = paths.flatMap((p) => p.steps).filter((s) => !s.optional);
  const next = resumeStep(paths);
  const dir = subjectContentDir(config, profile.id);
  const empty = {
    questions: !bank || bank.chapters().length + bank.extraSets().length === 0,
    exercises: modules.every((m) => m.list().length === 0),
  };
  return {
    id: profile.id,
    examDate: examDateOf(store),
    steps: { done: required.filter((s) => s.status === 'fatta').length, total: required.length },
    resume: next && { chapter: next.chapter, sezione: next.step.sezione, title: next.step.title },
    started: paths.some((p) => p.steps.some((s) => s.status !== 'da-fare')),
    missing: [
      ...problems,
      ...(!fs.existsSync(dir) ? [`Manca la cartella dei contenuti: ${dir}.`] : []),
      ...(empty.questions ? ['Non ci sono ancora domande di teoria.'] : []),
      ...(empty.exercises ? ['Non ci sono ancora esercizi.'] : []),
    ],
  };
}
