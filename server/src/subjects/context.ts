/** Una materia sul server: profilo, progressi, domande, esercizi e lezioni, separati da quelli delle altre. */
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { resumeStep, type ChapterPath, type ExerciseSummary, type SubjectId, type SubjectOverview, type SubjectProfile } from '@so/shared';
import type { CalcModule } from '../calc/module.ts';
import type { Config } from '../config.ts';
import { heldExercises } from '../exams/state.ts';
import type { CodeExerciseModule } from '../exercises/types.ts';
import { loadOralBank, type OralBank } from '../oral/bank.ts';
import { SETTINGS_KEY } from '../routes/plan.ts';
import type { ProgressStore } from '../store/db.ts';
import { openProgress, StoreError } from '../store/file.ts';
import { createRModule } from '../r/module.ts';
import type { Executor } from '../runner/executor.ts';
import type { RInstall } from '../r/run.ts';
import { loadErrata, type Erratum } from '../study/errata.ts';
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
  /** Errori noti delle note, da dire nelle lezioni. */
  errata?: Erratum[];
  /** Contenuti che non si sono potuti leggere, in frasi per lo studente. */
  problems?: string[];
  /** Lo stesso per gli esercizi. */
  exerciseProblems?: string[];
}

/** Una materia i cui progressi non si aprono: le altre funzionano, questa spiega perché. */
export interface UnavailableSubject { profile: SubjectProfile; unavailable: string }
export const isUnavailable = (s: SubjectContext | UnavailableSubject): s is UnavailableSubject => 'unavailable' in s;

/** Sistemi Operativi resta dov'era, le altre materie hanno una cartella propria. */
export const subjectContentDir = ({ contentDir }: Pick<Config, 'contentDir'>, id: SubjectId): string => (id === 'so' ? contentDir : path.join(contentDir, id));
export const progressFile = ({ dataDir }: Pick<Config, 'dataDir'>, id: SubjectId): string =>
  path.join(id === 'so' ? dataDir : path.join(dataDir, id), 'progress.sqlite');

/** Perché un file non si è letto, senza percorsi del computer. */
const reasonOf = (e: unknown, dir: string): string =>
  (e as Error).message.replaceAll(dir + path.sep, '').replaceAll(dir, path.basename(dir)).replace(/\s+/g, ' ');

/** Gli esercizi in R di una materia; un file guasto li toglie, ma l'app (Sistemi Operativi compreso) parte lo stesso. */
export async function openRModules(
  contentDir: string, executor: Executor, install?: RInstall | null,
): Promise<{ modules: CodeExerciseModule[]; problems: string[] }> {
  try {
    return { modules: [await createRModule(contentDir, executor, install)], problems: [] };
  } catch (e) {
    return { modules: [], problems: [`Esercizi in R non caricati: ${reasonOf(e, contentDir)}`] };
  }
}

const BANK_UNREAD = 'Domande di teoria non caricate';

/** Un contenuto guasto manca tutto, ma non deve impedire l'avvio: né della materia né delle altre. */
function open<T>(load: () => T, fallback: () => T, dir: string, unread: string): { value: T; problems: string[] } {
  try {
    return { value: load(), problems: [] };
  } catch (e) {
    return { value: fallback(), problems: [`${unread}: ${reasonOf(e, dir)}`] };
  }
}

/** Come `openSubject`, ma un archivio guasto toglie solo la sua materia. */
export function openSubjectIfSound(...args: Parameters<typeof openSubject>): SubjectContext | UnavailableSubject {
  try {
    return openSubject(...args);
  } catch (e) {
    if (e instanceof StoreError) return { profile: args[1], unavailable: e.message };
    throw e;
  }
}

/** Apre progressi e domande della materia; creano ciò che manca solo i progressi. */
export function openSubject(
  config: Config, profile: SubjectProfile, modules: CodeExerciseModule[] = [], calc?: CalcModule, exerciseProblems: string[] = [],
): SubjectContext {
  const store = openProgress(progressFile(config, profile.id), profile.label);
  const dir = subjectContentDir(config, profile.id);
  const theoryDir = path.join(dir, 'theory');
  const bank = open(() => loadTheoryBank(theoryDir, profile), () => loadTheoryBank('', profile), theoryDir, BANK_UNREAD);
  const oralDir = path.join(dir, 'orale');
  const oral = open(() => loadOralBank(oralDir, profile), () => null, oralDir, 'Domande d’orale non caricate');
  const errata = open(() => loadErrata(path.join(dir, 'errata.json'), profile), () => [], dir, 'Avvisi sugli errori delle note non caricati');
  return {
    profile, modules, calc, exerciseProblems, store,
    bank: bank.value, errata: errata.value,
    ...(oral.value && oral.value.list().length > 0 && { oral: oral.value }),
    problems: [...bank.problems, ...errata.problems, ...oral.problems],
  };
}

export function subjectLessons(config: Config, { profile, store, bank, modules, calc, errata, oral }: SubjectContext): Lessons {
  const code = (): ExerciseSummary[] => modules.flatMap((m) => {
    const list = m.list();
    if (m.kind !== 'r') return list;
    const held = heldExercises(store, list);
    return list.map((e) => (held.has(e.id) ? { ...e, held: true as const } : e));
  });
  return createLessons({
    vaultDir: config.vaultDir, bank, store, subject: profile, errata, oral,
    exercises: () => [...code(), ...(calc?.list() ?? []).map((e) => ({ ...e, kind: 'calc' as const }))],
  });
}

const ExamDate = z.looseObject({ examDate: z.iso.date().nullable() });

export function examDateOf(store: ProgressStore): string | null {
  try {
    return ExamDate.parse(JSON.parse(store.getSetting(SETTINGS_KEY) ?? 'null')).examDate;
  } catch {
    return null; // mai scritta, o illeggibile
  }
}

/** Le tappe, e ciò che delle note non si legge. */
export function pathsOf(lessons: Lessons | undefined): { paths: ChapterPath[]; problems: string[] } {
  try {
    const paths = lessons?.paths() ?? [];
    return { paths, problems: [...new Set(paths.flatMap((p) => p.problem ?? []))] };
  } catch (e) {
    if (e instanceof StudyError) return { paths: [], problems: [e.message] };
    throw e;
  }
}

export const unavailableOverview = ({ profile, unavailable }: UnavailableSubject): SubjectOverview =>
  ({ id: profile.id, unavailable, examDate: null, steps: { done: 0, total: 0 }, resume: null, started: false, questions: false, exercises: false, missing: [] });

/** Data d'esame, avanzamento e contenuti mancanti, per la pagina iniziale. */
export function subjectOverview(config: Config, { profile, store, bank, modules, calc, oral, lessons, problems: unread = [], exerciseProblems = [] }: Omit<SubjectContext, 'bank'> & { bank?: TheoryBank }): SubjectOverview {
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
    questions, exercises, calc: hasCalc,
    ...(oral && { oral: true as const }),
    // Il campo c'è solo dove è vero: quello di Sistemi Operativi resta com'era.
    ...(modules.some((m) => m.kind === 'r' && m.list().length > 0) && { r: true }),
    missing: [
      ...problems, ...unread, ...exerciseProblems,
      ...(!fs.existsSync(dir) ? [`Manca la cartella dei contenuti: ${path.join(path.basename(config.contentDir), profile.id)}.`] : []),
      ...(!questions && !unread.some((p) => p.startsWith(BANK_UNREAD)) ? ['Non ci sono ancora domande di teoria.'] : []),
      ...(!exercises && exerciseProblems.length === 0 ? ['Non ci sono ancora esercizi.'] : []),
    ],
  };
}
