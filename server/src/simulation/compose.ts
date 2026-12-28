/** Composizione di una simulazione d'esame: tutto deriva dal seed. */
import {
  EXAM_MODES, EXAM_TOPICS, MAX_DURATION_MIN, MIN_DURATION_MIN, SCHED_ALGOS, THEORY_BLOCK_SIZE, mulberry32, pick, shuffle,
  type ExamMode, type ExamTopicId, type ExerciseSummary, type PastExam, type ProgramSlot, type SimulationSpec,
} from '@so/shared';
import type { Tool } from '../exercises/types.ts';

export interface SimulationPool {
  scripts: ExerciseSummary[];
  programs: ExerciseSummary[];
  monitors: ExerciseSummary[];
  theory: { id: string; chapter: number; topic?: ExamTopicId; monitor?: string }[];
  /** Programmi che mancano sul computer: le parti che li usano non si possono correggere. */
  missingTools?: Tool[];
}

export interface ComposeOptions {
  durationMin?: number;
  /** Solo 'finale': aggiunge un esercizio C fork/pipe. */
  withC?: boolean;
  /** Solo 'finale' e 'completo': aggiunge un esercizio di scheduling della CPU. */
  withScheduling?: boolean;
}

const SLOTS: Record<ProgramSlot, { accepts(p: ExerciseSummary): boolean; missing: string }> = {
  'fork-pipe': { accepts: (p) => p.family === 'fork-pipe', missing: 'nessun esercizio C con fork e pipe' },
  'pthread-tf': { accepts: (p) => p.family === 'pthread' && p.variant === 'thread-function', missing: 'nessun esercizio C «solo thread function»' },
  'c-any': { accepts: (p) => p.family === 'fork-pipe' || p.family === 'pthread', missing: 'nessun esercizio C' },
};

const slotsOf = (mode: ExamMode, opts: ComposeOptions): ProgramSlot[] =>
  [...EXAM_MODES[mode].programs, ...(opts.withC ? ['fork-pipe' as const] : [])];

/** Tutti gli slot e tutti i programmi delle prove vere sono in C; i monitor sono in Java. */
const missingToolsFor = ({ missingTools = [] }: SimulationPool, parts: { script: boolean; c: boolean; monitor: boolean }): string[] => [
  ...(parts.script && missingTools.includes('bash') ? ['gli script bash non si possono correggere su Windows'] : []),
  ...(parts.c && missingTools.includes('gcc') ? ['manca gcc'] : []),
  ...(parts.monitor && missingTools.includes('jdk') ? ['manca il JDK'] : []),
];

/** Domande di un argomento (mai quelle di coda dei monitor). */
const questionsOn = (pool: SimulationPool, topic: ExamTopicId): string[] =>
  pool.theory.filter((q) => q.topic === topic && !q.monitor).map((q) => q.id);

/** Argomenti utilizzabili dalla modalità, con le loro domande. */
function usableTopics(pool: SimulationPool, mode: ExamMode): { topic: ExamTopicId; questions: string[] }[] {
  return EXAM_TOPICS
    .filter((t) => t.chapter <= EXAM_MODES[mode].maxTopicChapter)
    .map((t) => ({ topic: t.id, questions: questionsOn(pool, t.id) }))
    .filter((t) => t.questions.length >= THEORY_BLOCK_SIZE);
}

/** Motivi per cui la modalità non si può comporre con questi contenuti; vuoto = si può. */
export function missingContent(pool: SimulationPool, mode: ExamMode, opts: ComposeOptions = {}): string[] {
  const m = EXAM_MODES[mode];
  const out: string[] = [];
  if (m.script && pool.scripts.length === 0) out.push('nessuno script bash');
  // Nessuna modalità ha due slot che pescano dagli stessi esercizi: basta un candidato per slot.
  for (const slot of slotsOf(mode, opts)) if (!pool.programs.some(SLOTS[slot].accepts)) out.push(SLOTS[slot].missing);
  if (m.monitor && pool.monitors.length === 0) out.push('nessun monitor Java');
  out.push(...missingToolsFor(pool, { script: m.script, c: slotsOf(mode, opts).length > 0, monitor: m.monitor }));
  const topics = usableTopics(pool, mode).length;
  if (topics < m.theoryBlocks) {
    out.push(`troppo poche domande di teoria (argomenti con almeno ${THEORY_BLOCK_SIZE} domande: ${topics}, ne servono ${m.theoryBlocks})`);
  }
  return out;
}

export function composeSimulation(seed: number, now: string, mode: ExamMode, pool: SimulationPool, opts: ComposeOptions = {}): SimulationSpec {
  const m = EXAM_MODES[mode];
  const durationMin = opts.durationMin ?? m.durationMin;
  if (!Number.isInteger(durationMin) || durationMin < MIN_DURATION_MIN || durationMin > MAX_DURATION_MIN) {
    throw new Error(`durata non valida: tra ${MIN_DURATION_MIN} e ${MAX_DURATION_MIN} minuti`);
  }
  const missing = missingContent(pool, mode, opts);
  if (missing.length > 0) throw new Error(`${m.label} non disponibile: ${missing.join('; ')}`);

  // L'ordine delle estrazioni è fisso (script, programmi, monitor, blocchi, scheduling): cambiarlo cambia la prova di ogni seed.
  const rng = mulberry32(seed);
  const script = m.script ? pick(rng, pool.scripts).id : null;
  const programs: string[] = [];
  for (const slot of slotsOf(mode, opts)) {
    programs.push(pick(rng, pool.programs.filter((p) => SLOTS[slot].accepts(p) && !programs.includes(p.id))).id);
  }
  const monitor = m.monitor ? pick(rng, pool.monitors).id : null;
  const theoryBlocks = shuffle(rng, usableTopics(pool, mode)).slice(0, m.theoryBlocks)
    .map(({ topic, questions }) => ({ topic, questions: shuffle(rng, questions).slice(0, THEORY_BLOCK_SIZE) }));

  // Per ultimo: con o senza scheduling il resto della prova è lo stesso.
  const scheduling = opts.withScheduling ? { seed: Math.floor(rng() * 2 ** 31), algo: pick(rng, SCHED_ALGOS) } : null;

  return { ...newSpec(seed, now, mode, durationMin, pool, { script, programs, monitor, theoryBlocks }), ...(scheduling && { scheduling }) };
}

function newSpec(
  seed: number, now: string, mode: ExamMode, durationMin: number, pool: SimulationPool,
  parts: Pick<SimulationSpec, 'script' | 'programs' | 'monitor' | 'theoryBlocks'>,
): SimulationSpec {
  return {
    id: `sim-${mode}-${seed}-${now.replace(/[-:.]/g, '')}`,
    seed, mode, startedAt: now, deadline: new Date(Date.parse(now) + durationMin * 60_000).toISOString(), durationMin,
    ...parts,
    monitorFollowUp: parts.monitor === null ? [] : pool.theory.filter((q) => q.monitor === parts.monitor).map((q) => q.id),
    shuffled: true,
  };
}

/** Motivi per cui una prova vera non si può rifare per intero; vuoto = si può. */
export function missingForPastExam(pool: SimulationPool, exam: PastExam): string[] {
  const out: string[] = [];
  if (exam.script !== null && !pool.scripts.some((s) => s.id === exam.script)) out.push('lo script bash non è nei contenuti');
  const absent = exam.programs.filter((id) => !pool.programs.some((p) => p.id === id));
  if (absent.length > 0) out.push(`un esercizio C non è nei contenuti (${absent.join(', ')})`);
  if (exam.monitor !== null && !pool.monitors.some((m) => m.id === exam.monitor)) out.push('il monitor Java non è ancora disponibile');
  out.push(...missingToolsFor(pool, { script: exam.script !== null, c: exam.programs.length > 0, monitor: exam.monitor !== null }));
  for (const topic of exam.topics) {
    if (questionsOn(pool, topic).length < THEORY_BLOCK_SIZE) {
      out.push(`troppo poche domande di teoria su «${EXAM_TOPICS.find((t) => t.id === topic)!.label}»`);
    }
  }
  return out;
}

/** Gli esercizi di quella prova, un blocco per argomento uscito (dal seed solo le domande), durata ufficiale. */
export function composePastExam(seed: number, now: string, exam: PastExam, pool: SimulationPool): SimulationSpec {
  const missing = missingForPastExam(pool, exam);
  if (missing.length > 0) throw new Error(`${exam.label} non disponibile: ${missing.join('; ')}`);
  const rng = mulberry32(seed);
  const theoryBlocks = exam.topics.map((topic) => ({ topic, questions: shuffle(rng, questionsOn(pool, topic)).slice(0, THEORY_BLOCK_SIZE) }));
  const { script, programs, monitor } = exam;
  return {
    ...newSpec(seed, now, exam.mode, EXAM_MODES[exam.mode].durationMin, pool, { script, programs: [...programs], monitor, theoryBlocks }),
    pastExam: exam.key,
  };
}
