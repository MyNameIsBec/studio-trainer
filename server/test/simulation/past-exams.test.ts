import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { EXAM_MODES, EXAM_TOPICS, PAST_EXAMS, THEORY_BLOCK_SIZE, examTitle, pastExam, type ExerciseSummary } from '@so/shared';
import { loadConfig } from '../../src/config.ts';
import { composePastExam, missingForPastExam, type SimulationPool } from '../../src/simulation/compose.ts';
import { loadTheoryBank } from '../../src/theory/bank.ts';

const { contentDir } = loadConfig({ SO_CONTENT_DIR: process.env.SO_CONTENT_DIR });
const bank = loadTheoryBank(path.join(contentDir, 'theory'));

const exercises = (kind: 'scripts' | 'program' | 'monitor') => {
  const dir = path.join(contentDir, kind);
  return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('_'))
    .map((e) => JSON.parse(fs.readFileSync(path.join(dir, e.name, 'exercise.json'), 'utf8')) as ExerciseSummary);
};
const real = { scripts: exercises('scripts'), program: exercises('program'), monitor: exercises('monitor') };
/** I monitor arrivano con il Task 12: fino ad allora i loro id non si possono controllare. */
const monitorsPresent = real.monitor.some((m) => /^m\d/.test(m.id));

test('le sette prove di «Esami Passati», con le parti della fonte', () => {
  expect(PAST_EXAMS.map((e) => [e.key, e.mode, e.script, e.programs, e.monitor, e.topics])).toEqual([
    ['terzo-appello-2026', 'finale', 's22-estensioni', ['f07-f1-p-f2'], 'm10-ponte', ['primitive-me', 'modelli-thread']],
    ['secondo-appello-2026', 'finale', 's21-conta-parola', ['t06-maiuscole-minuscole'], 'm09-ospedale', ['interrupt', 'posix', 'deadlock']],
    ['finale-2026-06-11', 'finale', 's20-media-colonna', [], 'm08-piscina', ['lamport-peterson']],
    ['itinere-2026-04-29', 'itinere', null, ['f06-itinere-f2-f1-exec', 't07-tf-multipli'], null, ['frammentazione']],
    ['completo-2025-06-26', 'completo', 's23-pid-processi', ['f08-mydirectory'], 'm11-autonoleggio', ['lamport-peterson', 'scheduler']],
    ['completo-2023-07-10', 'completo', 's24-termina-programma', ['t08-lettere-numeri'], 'm12-autonoleggio-riconsegna', ['stati-thread', 'hard-soft-link']],
    ['completo-2023-06-26', 'completo', 's25-permessi', ['f09-scambio-pid'], 'm13-scambio', ['linking', 'inode']],
  ]);
});

describe('contenuti', () => {
  test('script e programmi: ogni id esiste e dichiara la stessa prova', () => {
    for (const e of PAST_EXAMS) {
      if (e.script) expect(real.scripts.find((x) => x.id === e.script)?.exam, e.script).toBe(e.label);
      for (const id of e.programs) expect(real.program.find((x) => x.id === id)?.exam, id).toBe(e.label);
    }
  });

  test('e al contrario: ogni esercizio con una prova d’origine è in quella prova', () => {
    for (const x of [...real.scripts, ...real.program, ...(monitorsPresent ? real.monitor : [])]) {
      if (!x.exam) continue;
      const e = PAST_EXAMS.find((p) => p.label === x.exam);
      expect(e && [e.script, ...e.programs, e.monitor].includes(x.id), x.id).toBe(true);
    }
  });

  test.skipIf(!monitorsPresent)('monitor: ogni id esiste e dichiara la stessa prova', () => {
    for (const e of PAST_EXAMS) if (e.monitor) expect(real.monitor.find((x) => x.id === e.monitor)?.exam, e.monitor).toBe(e.label);
  });

  test('ogni argomento uscito ha abbastanza domande a scelta multipla', () => {
    for (const t of PAST_EXAMS.flatMap((e) => e.topics)) {
      expect(bank.byTopic(t).filter((q) => q.type === 'mcq').length, t).toBeGreaterThanOrEqual(THEORY_BLOCK_SIZE);
    }
  });
});

const summary = (kind: ExerciseSummary['kind'], id: string) => ({ id, kind, title: id, chapter: 3, family: kind }) as ExerciseSummary;
const fullPool = (): SimulationPool => ({
  scripts: PAST_EXAMS.flatMap((e) => (e.script ? [summary('script', e.script)] : [])),
  programs: PAST_EXAMS.flatMap((e) => e.programs.map((id) => summary('program', id))),
  monitors: PAST_EXAMS.flatMap((e) => (e.monitor ? [summary('monitor', e.monitor)] : [])),
  theory: [
    ...EXAM_TOPICS.flatMap((t) => bank.byTopic(t.id).filter((q) => q.type === 'mcq')),
    { id: 'coda-1', chapter: 10, monitor: 'm08-piscina' }, { id: 'coda-2', chapter: 10, monitor: 'm08-piscina' },
  ],
});
const NOW = '2026-12-23T10:00:00.000Z';

describe('composizione', () => {
  test('per ogni prova: esercizi esatti, un blocco per argomento nell’ordine della fonte, durata ufficiale', () => {
    for (const e of PAST_EXAMS) {
      const spec = composePastExam(5, NOW, e, fullPool());
      expect(spec).toMatchObject({
        pastExam: e.key, mode: e.mode, script: e.script, programs: e.programs, monitor: e.monitor, seed: 5, shuffled: true,
        durationMin: EXAM_MODES[e.mode].durationMin,
      });
      expect(Date.parse(spec.deadline) - Date.parse(NOW)).toBe(EXAM_MODES[e.mode].durationMin * 60_000);
      expect(spec.scheduling).toBeUndefined();
      expect(spec.theoryBlocks.map((b) => b.topic)).toEqual(e.topics);
      for (const b of spec.theoryBlocks) {
        expect(new Set(b.questions).size).toBe(THEORY_BLOCK_SIZE);
        for (const id of b.questions) expect(bank.get(id)).toMatchObject({ topic: b.topic, type: 'mcq' });
      }
      expect(spec.monitorFollowUp).toEqual(e.monitor === 'm08-piscina' ? ['coda-1', 'coda-2'] : []);
    }
  });

  test('una parte che non c’è nei contenuti blocca la prova, con il motivo', () => {
    const pool = { ...fullPool(), monitors: [] };
    const finale = pastExam('finale-2026-06-11')!;
    expect(missingForPastExam(pool, finale)).toEqual(['il monitor Java non è ancora disponibile']);
    expect(() => composePastExam(1, NOW, finale, pool)).toThrow(/monitor/);
    expect(missingForPastExam(pool, pastExam('itinere-2026-04-29')!)).toEqual([]);
    expect(missingForPastExam({ ...fullPool(), scripts: [], programs: [], theory: [] }, finale))
      .toEqual(['lo script bash non è nei contenuti', 'troppo poche domande di teoria su «Algoritmi di Lamport e Peterson»']);
    expect(missingForPastExam({ ...fullPool(), programs: [] }, pastExam('itinere-2026-04-29')!))
      .toEqual(['un esercizio C non è nei contenuti (f06-itinere-f2-f1-exec, t07-tf-multipli)']);
    const onlyOne = { ...fullPool(), programs: [summary('program', 'f06-itinere-f2-f1-exec')] };
    expect(missingForPastExam(onlyOne, pastExam('itinere-2026-04-29')!)).toEqual(['un esercizio C non è nei contenuti (t07-tf-multipli)']);
  });

  test('strumenti che mancano sul computer: li dice ogni prova che li usa, e non parte', () => {
    const noJdk = { ...fullPool(), missingTools: ['jdk' as const] };
    for (const e of PAST_EXAMS) expect(missingForPastExam(noJdk, e), e.key).toEqual(e.monitor ? ['manca il JDK'] : []);
    const noGcc = { ...fullPool(), missingTools: ['gcc' as const] };
    for (const e of PAST_EXAMS) expect(missingForPastExam(noGcc, e), e.key).toEqual(e.programs.length ? ['manca gcc'] : []);
    expect(() => composePastExam(1, NOW, pastExam('finale-2026-06-11')!, noJdk)).toThrow(/manca il JDK/);
  });

  test('titolo: quello della prova vera, altrimenti della modalità', () => {
    expect(examTitle({ mode: 'finale', pastExam: 'terzo-appello-2026' })).toBe('Terzo appello 2026');
    expect(examTitle({ mode: 'finale' })).toBe('Prova finale');
    expect(examTitle({ mode: 'finale', pastExam: 'tolta' })).toBe('Prova finale');
  });
});
