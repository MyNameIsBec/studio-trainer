/** Composizione di una simulazione d'esame: tutto deriva dal seed. */
import {
  EXAM_MODES, EXAM_TOPICS, MAX_DURATION_MIN, MIN_DURATION_MIN, SCHED_ALGOS, THEORY_BLOCK_SIZE, mulberry32, pick, shuffle,
  type ExamMode, type ExamTopicId, type ExerciseSummary, type ProgramSlot, type SimulationSpec,
} from '@so/shared';

export interface SimulationPool {
  scripts: ExerciseSummary[];
  programs: ExerciseSummary[];
  monitors: ExerciseSummary[];
  theory: { id: string; chapter: number; topic?: ExamTopicId; monitor?: string }[];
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

/** Argomenti utilizzabili dalla modalità, con le loro domande (mai quelle di coda dei monitor). */
function usableTopics(pool: SimulationPool, mode: ExamMode): { topic: ExamTopicId; questions: string[] }[] {
  return EXAM_TOPICS
    .filter((t) => t.chapter <= EXAM_MODES[mode].maxTopicChapter)
    .map((t) => ({ topic: t.id, questions: pool.theory.filter((q) => q.topic === t.id && !q.monitor).map((q) => q.id) }))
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

  return {
    id: `sim-${mode}-${seed}-${now.replace(/[-:.]/g, '')}`,
    seed, mode, startedAt: now, deadline: new Date(Date.parse(now) + durationMin * 60_000).toISOString(), durationMin,
    script, programs, monitor,
    monitorFollowUp: monitor === null ? [] : pool.theory.filter((q) => q.monitor === monitor).map((q) => q.id),
    theoryBlocks,
    ...(scheduling && { scheduling }),
  };
}
