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
