/** Una materia sul server: profilo, progressi, domande, esercizi e lezioni, separati da quelli delle altre. */
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { resumeStep, type ChapterPath, type SubjectId, type SubjectOverview, type SubjectProfile } from '@so/shared';
import type { CalcModule } from '../calc/module.ts';
import type { Config } from '../config.ts';
import type { CodeExerciseModule } from '../exercises/types.ts';
import { loadOralBank, type OralBank } from '../oral/bank.ts';
import { SETTINGS_KEY } from '../routes/plan.ts';
import { openStore, type ProgressStore } from '../store/db.ts';
import { createLessons, StudyError, type Lessons } from '../study/lessons.ts';
import { isEmptyBank, loadTheoryBank, type TheoryBank } from '../theory/bank.ts';

export interface SubjectContext {
  profile: SubjectProfile;
  store: ProgressStore;
  bank: TheoryBank;
  modules: CodeExerciseModule[];
  /** Esercizi a risposta numerica; Sistemi Operativi non ne ha. */
  calc?: CalcModule;
  /** Domande d'orale; manca se la materia non ne ha. */
  oral?: OralBank;
  /** Se manca, `buildApp` la ricava dagli altri campi. */
  lessons?: Lessons;
  /** Contenuti che non si sono potuti leggere, in frasi per lo studente. */
  problems?: string[];
}

/** Sistemi Operativi resta dov'era, le altre materie hanno una cartella propria. */
export const subjectContentDir = ({ contentDir }: Pick<Config, 'contentDir'>, id: SubjectId): string => (id === 'so' ? contentDir : path.join(contentDir, id));
export const progressFile = ({ dataDir }: Pick<Config, 'dataDir'>, id: SubjectId): string =>
  path.join(id === 'so' ? dataDir : path.join(dataDir, id), 'progress.sqlite');

/** Un file guasto toglie tutte le domande di quel tipo, ma non deve impedire l'avvio delle altre materie. */
function readable<T>(dir: string, what: string, load: (dir: string) => T): { value: T | null; problems: string[] } {
  try {
    return { value: load(dir), problems: [] };
  } catch (e) {
    const reason = (e as Error).message.replaceAll(dir + path.sep, '').replaceAll(dir, path.basename(dir)).replace(/\s+/g, ' ');
    return { value: null, problems: [`${what} non caricate: ${reason}`] };
  }
}

/** Apre progressi e domande della materia; creano ciò che manca solo i progressi. */
export function openSubject(config: Config, profile: SubjectProfile, modules: CodeExerciseModule[] = [], calc?: CalcModule): SubjectContext {
  const file = progressFile(config, profile.id);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const dir = subjectContentDir(config, profile.id);
  const theory = readable(path.join(dir, 'theory'), 'Domande di teoria', (d) => loadTheoryBank(d, profile));
  const oral = readable(path.join(dir, 'orale'), 'Domande d’orale', (d) => loadOralBank(d, profile));
  const problems = [...theory.problems, ...oral.problems];
  return {
    profile, modules, calc,
    store: openStore(file),
    bank: theory.value ?? loadTheoryBank('', profile),
    ...(oral.value && oral.value.list().length > 0 && { oral: oral.value }),
    ...(problems.length > 0 && { problems }),
  };
}

export const subjectLessons = (config: Config, { profile, store, bank, modules, calc, oral }: SubjectContext): Lessons =>
  createLessons({
    vaultDir: config.vaultDir, bank, store, oral, subject: profile,
    exercises: () => [...modules.flatMap((m) => m.list()), ...(calc?.list() ?? []).map((e) => ({ ...e, kind: 'calc' as const }))],
  });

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
export function subjectOverview(config: Config, { profile, store, bank, modules, calc, oral, lessons, problems: unread = [] }: Omit<SubjectContext, 'bank'> & { bank?: TheoryBank }): SubjectOverview {
  const { paths, problems } = pathsOf(lessons);
  const required = paths.flatMap((p) => p.steps).filter((s) => !s.optional);
  const next = resumeStep(paths);
  const dir = subjectContentDir(config, profile.id);
  const questions = !isEmptyBank(bank);
  const hasCalc = (calc?.list().length ?? 0) > 0;
  const exercises = hasCalc || modules.some((m) => m.list().length > 0);
  return {
    id: profile.id,
    examDate: examDateOf(store),
    steps: { done: required.filter((s) => s.status === 'fatta').length, total: required.length },
    resume: next && { chapter: next.chapter, sezione: next.step.sezione, title: next.step.title },
    started: paths.some((p) => p.steps.some((s) => s.status !== 'da-fare')),
    questions, exercises, calc: hasCalc, ...(oral && { oral: true as const }),
    missing: [
      ...problems, ...unread,
      ...(!fs.existsSync(dir) ? [`Manca la cartella dei contenuti: ${path.join(path.basename(config.contentDir), profile.id)}.`] : []),
      ...(!questions && unread.length === 0 ? ['Non ci sono ancora domande di teoria.'] : []),
      ...(!exercises ? ['Non ci sono ancora esercizi.'] : []),
    ],
  };
}
