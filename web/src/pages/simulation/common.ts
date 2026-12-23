/** Ciò che pagina iniziale, prova e report hanno in comune. */
import {
  EXAM_MODES, type CodeExerciseView, type ExamMode, type SimulationSpec, type SimulationSubmission, type SimulationView, type TheoryQuestionView,
} from '@so/shared';
import { ApiError } from '../../api.ts';
import type { Draft } from './draft.ts';

export const FOLLOW_UP_TITLE = 'Deadlock e posticipazione indefinita';

/** Messaggio per lo studente: quello del server, o che il server non risponde. */
export const reason = (e: unknown): string => (e instanceof ApiError ? e.detail ?? e.message : 'il server non risponde');

export const dateTime = (iso: string): string => new Date(iso).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' });

/** Ordine delle opzioni di una prova, uguale in prova, dopo un ricaricamento e nel report; `null` per le prove di prima. */
export const presentationOf = (spec: SimulationSpec): string | null => (spec.shuffled ? spec.id : null);

export interface CodePart {
  label: string;
  exercise: CodeExerciseView;
  code(d: Pick<SimulationSubmission, 'code'>): string | undefined;
  withCode(d: Draft, code: string): Draft;
}

function programLabel(mode: ExamMode, p: CodeExerciseView): string {
  if (EXAM_MODES[mode].programs.includes('c-any')) return 'C';
  if (p.variant === 'thread-function') return 'C — thread function';
  return p.family === 'pthread' ? 'C — thread' : 'C — processi';
}

export const partLabel = (mode: ExamMode, p: CodeExerciseView): string =>
  (p.kind === 'script' ? 'Script' : p.kind === 'monitor' ? 'Monitor' : programLabel(mode, p));

/** Parti di codice presenti nella prova, nell'ordine delle schede. */
export function codeParts(v: SimulationView): CodePart[] {
  const single = (key: 'script' | 'monitor', label: string): CodePart[] => {
    const exercise = v[key];
    return exercise ? [{ label, exercise, code: (d) => d.code[key], withCode: (d, code) => ({ ...d, code: { ...d.code, [key]: code } }) }] : [];
  };
  return [
    ...single('script', 'Script'),
    ...v.programs.map((exercise): CodePart => ({
      label: programLabel(v.spec.mode, exercise), exercise,
      code: (d) => d.code.programs[exercise.id],
      withCode: (d, code) => ({ ...d, code: { ...d.code, programs: { ...d.code.programs, [exercise.id]: code } } }),
    })),
    ...single('monitor', 'Monitor'),
  ];
}

export const allQuestions = (v: SimulationView): TheoryQuestionView[] => [...v.theory.flatMap((b) => b.questions), ...v.monitorFollowUp];
