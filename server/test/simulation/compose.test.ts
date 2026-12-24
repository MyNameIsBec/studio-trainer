import { expect, test } from 'vitest';
import { EXAM_MODES, EXAM_TOPICS, SCHED_ALGOS, type ExamMode, type ExerciseSummary } from '@so/shared';
import { composeSimulation, missingContent, type SimulationPool } from '../../src/simulation/compose.ts';

const NOW = '2026-12-23T10:00:00.123Z';
const MODES: ExamMode[] = ['itinere', 'finale', 'completo'];

const ex = (kind: ExerciseSummary['kind'], id: string, family: string, variant?: 'thread-function'): ExerciseSummary =>
  ({ id, kind, title: id, chapter: 3, family, ...(variant && { variant }) });

const pool: SimulationPool = {
  scripts: ['s1', 's2', 's3'].map((id) => ex('script', id, 'grep')),
  programs: [
    ...['f1', 'f2', 'f3'].map((id) => ex('program', id, 'fork-pipe')),
    ex('program', 't1', 'pthread', 'thread-function'), ex('program', 't2', 'pthread', 'thread-function'), ex('program', 't3', 'pthread'),
    ex('program', 'j1', 'java-thread'),
  ],
  monitors: ['m1', 'm2'].map((id) => ex('monitor', id, 'monitor')),
  theory: [
    ...EXAM_TOPICS.flatMap((t) => [1, 2, 3, 4, 5].map((i) => ({ id: `${t.id}-${i}`, chapter: t.chapter, topic: t.id }))),
    { id: 'm1-a', chapter: 10, monitor: 'm1' },
    { id: 'm2-a', chapter: 10, monitor: 'm2' },
    { id: 'm1-b', chapter: 10, monitor: 'm1', topic: 'deadlock' as const },
    { id: 'm2-b', chapter: 10, monitor: 'm2' },
  ],
};
const program = (id: string) => pool.programs.find((p) => p.id === id)!;
const question = (id: string) => pool.theory.find((q) => q.id === id)!;

test.each(MODES)('%s: deterministica e con la durata ufficiale', (mode) => {
  const a = composeSimulation(42, NOW, mode, pool);
  expect(composeSimulation(42, NOW, mode, pool)).toEqual(a);
  expect(a).toMatchObject({ seed: 42, mode, startedAt: NOW, durationMin: EXAM_MODES[mode].durationMin });
  expect(a.id).toBe(`sim-${mode}-42-20261223T100000123Z`);
  expect(Date.parse(a.deadline) - Date.parse(a.startedAt)).toBe(EXAM_MODES[mode].durationMin * 60_000);
});

test.each(MODES)('%s: blocchi di 4 domande distinte su argomenti distinti, mai domande di coda, su 100 seed', (mode) => {
  for (let seed = 0; seed < 100; seed++) {
    const { theoryBlocks } = composeSimulation(seed, NOW, mode, pool);
    expect(theoryBlocks).toHaveLength(EXAM_MODES[mode].theoryBlocks);
    expect(new Set(theoryBlocks.map((b) => b.topic)).size).toBe(theoryBlocks.length);
    for (const b of theoryBlocks) {
      expect(new Set(b.questions).size).toBe(4);
      expect(b.questions.every((q) => question(q).topic === b.topic && !question(q).monitor)).toBe(true);
    }
  }
});

test('itinere: 1 fork-pipe + 1 thread function, argomenti dei capitoli 1–5, niente monitor né script', () => {
  const topics = new Set<string>();
  for (let seed = 0; seed < 100; seed++) {
    const s = composeSimulation(seed, NOW, 'itinere', pool);
    expect(s.programs.map(program).map((p) => [p.family, p.variant])).toEqual([['fork-pipe', undefined], ['pthread', 'thread-function']]);
    expect([s.monitor, s.script, s.monitorFollowUp]).toEqual([null, null, []]);
    topics.add(s.theoryBlocks[0]!.topic);
  }
  expect([...topics].sort()).toEqual(EXAM_TOPICS.filter((t) => t.chapter <= 5).map((t) => t.id).sort());
});

test('finale: monitor con le sue domande di coda in ordine di file + script; withC aggiunge un fork-pipe', () => {
  const s = composeSimulation(7, NOW, 'finale', pool);
  expect(s.programs).toEqual([]);
  expect(s.script).toMatch(/^s[123]$/);
  expect(s.monitorFollowUp).toEqual([`${s.monitor}-a`, `${s.monitor}-b`]);
  expect(composeSimulation(7, NOW, 'finale', pool, { withC: true }).programs.map((p) => program(p).family)).toEqual(['fork-pipe']);
});

test('completo: 1 programma C, mai java-thread, su 50 seed', () => {
  const families = new Set<string>();
  for (let seed = 0; seed < 50; seed++) {
    const s = composeSimulation(seed, NOW, 'completo', pool);
    expect(s.programs).toHaveLength(1);
    families.add(program(s.programs[0]!).family);
  }
  expect([...families].sort()).toEqual(['fork-pipe', 'pthread']);
});

test('durata personalizzata, ammessa solo tra 10 e 240 minuti', () => {
  const s = composeSimulation(1, NOW, 'finale', pool, { durationMin: 30 });
  expect(s.durationMin).toBe(30);
  expect(Date.parse(s.deadline) - Date.parse(NOW)).toBe(30 * 60_000);
  for (const durationMin of [9, 241, 20.5, NaN]) expect(() => composeSimulation(1, NOW, 'finale', pool, { durationMin })).toThrow(/durata/);
});

test('contenuti mancanti: motivo in italiano, solo per le modalità che ne hanno bisogno', () => {
  const noMonitor = { ...pool, monitors: [] };
  expect(missingContent(noMonitor, 'itinere')).toEqual([]);
  expect(missingContent(noMonitor, 'finale')).toEqual(['nessun monitor Java']);
  expect(() => composeSimulation(1, NOW, 'completo', noMonitor)).toThrow('nessun monitor Java');
  const onlyJava = { ...pool, programs: [program('j1')] };
  expect(missingContent(onlyJava, 'itinere')).toEqual(['nessun esercizio C con fork e pipe', 'nessun esercizio C «solo thread function»']);
  expect(missingContent(onlyJava, 'completo')).toEqual(['nessun esercizio C']);
  expect(missingContent(onlyJava, 'finale')).toEqual([]);
  expect(missingContent(onlyJava, 'finale', { withC: true })).toEqual(['nessun esercizio C con fork e pipe']);
  const threeOnly = { ...pool, theory: pool.theory.filter((q) => !/-[45]$/.test(q.id)) };
  expect(missingContent(threeOnly, 'finale')).toEqual(['troppo poche domande di teoria (argomenti con almeno 4 domande: 0, ne servono 2)']);
  expect(missingContent({ scripts: [], programs: [], monitors: [], theory: [] }, 'completo')).toHaveLength(4);
});

test('scheduling: solo su richiesta, deterministico e senza cambiare il resto della prova', () => {
  const seen = new Set<string>();
  for (const [mode, opts] of [['completo', {}], ['finale', {}], ['finale', { withC: true }]] as const) {
    for (let seed = 0; seed < 50; seed++) {
      const without = composeSimulation(seed, NOW, mode, pool, opts);
      expect('scheduling' in without).toBe(false);
      const a = composeSimulation(seed, NOW, mode, pool, { ...opts, withScheduling: true });
      expect(composeSimulation(seed, NOW, mode, pool, { ...opts, withScheduling: true })).toEqual(a);
      const { scheduling, ...rest } = a;
      expect(rest).toEqual(without);
      expect(Object.keys(scheduling!).sort()).toEqual(['algo', 'seed']);
      expect(Number.isSafeInteger(scheduling!.seed)).toBe(true);
      seen.add(scheduling!.algo);
    }
  }
  expect([...seen].sort()).toEqual([...SCHED_ALGOS].sort());
  expect('scheduling' in composeSimulation(1, NOW, 'finale', pool, { withScheduling: false })).toBe(false);
});

test('strumenti che mancano sul computer: li dicono le modalità che li usano, una volta sola', () => {
  const missing = (tools: SimulationPool['missingTools'], opts = {}) => MODES.map((m) => missingContent({ ...pool, missingTools: tools }, m, opts));
  expect(missing(['jdk'])).toEqual([[], ['manca il JDK'], ['manca il JDK']]);
  expect(missing(['gcc'])).toEqual([['manca gcc'], [], ['manca gcc']]);
  expect(missingContent({ ...pool, missingTools: ['gcc'] }, 'finale', { withC: true })).toEqual(['manca gcc']);
  expect(missing(['jdk', 'gcc'])[2]).toEqual(['manca gcc', 'manca il JDK']);
});
