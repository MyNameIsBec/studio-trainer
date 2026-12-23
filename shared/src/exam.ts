/** Argomenti d'esame di teoria: un blocco della simulazione = 4 domande sullo stesso argomento. */
export type ExamTopicId =
  | 'lamport-peterson' | 'deadlock' | 'posticipazione' | 'interrupt' | 'posix' | 'primitive-me'
  | 'modelli-thread' | 'stati-thread' | 'frammentazione' | 'scheduler' | 'linking' | 'hard-soft-link' | 'inode';

export interface ExamTopic {
  id: ExamTopicId;
  label: string;
  chapter: number;
  /** Argomento "Extra (non nel PDF)". */
  extra: boolean;
}

const topic = (id: ExamTopicId, label: string, chapter: number, extra = false): ExamTopic => ({ id, label, chapter, extra });

export const EXAM_TOPICS: readonly ExamTopic[] = [
  topic('lamport-peterson', 'Algoritmi di Lamport e Peterson', 9),
  topic('deadlock', 'Deadlock', 10),
  topic('posticipazione', 'Posticipazione indefinita', 10),
  topic('interrupt', 'Interrupt', 3),
  topic('posix', 'Thread POSIX', 4),
  topic('primitive-me', 'Primitive di mutua esclusione e disabilitazione degli interrupt', 9),
  topic('modelli-thread', 'Modelli di thread', 4),
  topic('stati-thread', 'Stati dei thread', 4),
  topic('frammentazione', 'Frammentazione della memoria', 5),
  topic('scheduler', 'Obiettivi dello scheduler e algoritmi preemptive', 13),
  topic('linking', 'Linking', 2),
  topic('hard-soft-link', 'Hard link e soft link', 8, true),
  topic('inode', 'I-node', 8, true),
];

export type ExamMode = 'itinere' | 'finale' | 'completo';
/** `c-any` = family 'fork-pipe' o 'pthread' (mai 'java-thread'). */
export type ProgramSlot = 'fork-pipe' | 'pthread-tf' | 'c-any';

export interface ExamModeSpec {
  mode: ExamMode;
  label: string;
  durationMin: number;
  script: boolean;
  monitor: boolean;
  programs: ProgramSlot[];
  theoryBlocks: number;
  /** I blocchi di teoria pescano solo argomenti dei capitoli fino a questo. */
  maxTopicChapter: number;
}

/** Domande di un blocco di teoria, tutte sullo stesso argomento. */
export const THEORY_BLOCK_SIZE = 4;
export const MIN_DURATION_MIN = 10;
export const MAX_DURATION_MIN = 240;

/** Durate e composizioni ufficiali (dagli esami reali). */
export const EXAM_MODES: Record<ExamMode, ExamModeSpec> = {
  itinere: {
    mode: 'itinere', label: 'Prova in itinere', durationMin: 80, script: false, monitor: false,
    programs: ['fork-pipe', 'pthread-tf'], theoryBlocks: 1, maxTopicChapter: 5,
  },
  finale: {
    mode: 'finale', label: 'Prova finale', durationMin: 120, script: true, monitor: true,
    programs: [], theoryBlocks: 2, maxTopicChapter: 13,
  },
  completo: {
    mode: 'completo', label: 'Compito completo', durationMin: 150, script: true, monitor: true,
    programs: ['c-any'], theoryBlocks: 2, maxTopicChapter: 13,
  },
};
