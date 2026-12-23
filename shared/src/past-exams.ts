/**
 * Le prove d'esame vere, come le riporta «Esercizi/Esami Passati.md» (e il campo `exam` degli esercizi).
 * Una parte che la fonte non ha resta `null` o vuota: non se ne inventa nessuna. La teoria degli esami è a domande
 * aperte: qui `topics` sono gli argomenti usciti, nell'ordine dei quesiti.
 */
import { EXAM_MODES, type ExamMode, type ExamTopicId } from './exam.ts';

export interface PastExam {
  key: string;
  /** Uguale al campo `exam` dei suoi esercizi. */
  label: string;
  mode: ExamMode;
  script: string | null;
  programs: string[];
  monitor: string | null;
  topics: ExamTopicId[];
  /** Ciò che di questa prova va saputo prima di farla. */
  note?: string;
}

const past = (
  key: string, label: string, mode: ExamMode, script: string | null, programs: string[], monitor: string | null, topics: ExamTopicId[],
): PastExam => ({ key, label, mode, script, programs, monitor, topics });

/** Dalla più recente; le date del secondo e del terzo appello 2026 non sono note. */
export const PAST_EXAMS: readonly PastExam[] = [
  past('terzo-appello-2026', 'Terzo appello 2026', 'finale', 's22-estensioni', ['f07-f1-p-f2'], 'm10-ponte', ['primitive-me', 'modelli-thread']),
  {
    ...past('secondo-appello-2026', 'Secondo appello 2026', 'finale', 's21-conta-parola', ['t06-maiuscole-minuscole'], 'm09-ospedale', ['interrupt', 'posix', 'deadlock']),
    note: 'Ricostruita dal racconto di uno studente; la domanda unica su interrupt e POSIX qui è divisa in due blocchi.',
  },
  past('finale-2026-06-11', 'Prova finale 11/06/2026', 'finale', 's20-media-colonna', [], 'm08-piscina', ['lamport-peterson']),
  past('itinere-2026-04-29', 'Prova in itinere 29/04/2026', 'itinere', null, ['f06-itinere-f2-f1-exec', 't07-tf-multipli'], null, ['frammentazione']),
  past('completo-2025-06-26', 'Compito completo 26/06/2025', 'completo', 's23-pid-processi', ['f08-mydirectory'], 'm11-autonoleggio', ['lamport-peterson', 'scheduler']),
  past('completo-2023-07-10', 'Compito completo 10/07/2023', 'completo', 's24-termina-programma', ['t08-lettere-numeri'], 'm12-autonoleggio-riconsegna', ['stati-thread', 'hard-soft-link']),
  past('completo-2023-06-26', 'Compito completo 26/06/2023', 'completo', 's25-permessi', ['f09-scambio-pid'], 'm13-scambio', ['linking', 'inode']),
];

export const pastExam = (key: string): PastExam | undefined => PAST_EXAMS.find((e) => e.key === key);

/** Come si chiama una prova: la data dell'esame vero, se lo è, altrimenti la modalità. */
export const examTitle = (s: { mode: ExamMode; pastExam?: string }): string =>
  (s.pastExam === undefined ? undefined : pastExam(s.pastExam)?.label) ?? EXAM_MODES[s.mode].label;
