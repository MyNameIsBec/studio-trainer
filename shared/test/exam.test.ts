import { expect, test } from 'vitest';
import { CHAPTERS, EXAM_MODES, EXAM_TOPICS, THEORY_BLOCK_SIZE } from '../src/index.ts';

test('EXAM_TOPICS: 13 argomenti, id unici, capitoli validi, 2 extra', () => {
  expect(EXAM_TOPICS).toHaveLength(13);
  expect(new Set(EXAM_TOPICS.map((t) => t.id)).size).toBe(13);
  for (const t of EXAM_TOPICS) {
    expect(CHAPTERS[t.chapter - 1]?.n).toBe(t.chapter);
    expect(t.label.length).toBeGreaterThan(0);
  }
  expect(EXAM_TOPICS.filter((t) => t.extra).map((t) => t.id).sort()).toEqual(['hard-soft-link', 'inode']);
});

test('EXAM_TOPICS: capitoli degli argomenti', () => {
  expect(Object.fromEntries(EXAM_TOPICS.map((t) => [t.id, t.chapter]))).toEqual({
    'lamport-peterson': 9, deadlock: 10, posticipazione: 10, interrupt: 3, posix: 4, 'primitive-me': 9,
    'modelli-thread': 4, 'stati-thread': 4, frammentazione: 5, scheduler: 13, linking: 2,
    'hard-soft-link': 8, inode: 8,
  });
});

test('EXAM_MODES: durate e composizioni ufficiali', () => {
  expect(Object.values(EXAM_MODES).map((m) => [m.mode, m.durationMin])).toEqual([['itinere', 80], ['finale', 120], ['completo', 150]]);
  expect(EXAM_MODES.itinere).toEqual({
    mode: 'itinere', label: 'Prova in itinere', durationMin: 80, script: false, monitor: false,
    programs: ['fork-pipe', 'pthread-tf'], theoryBlocks: 1, maxTopicChapter: 5,
  });
  expect(EXAM_MODES.finale).toMatchObject({ label: 'Prova finale', script: true, monitor: true, programs: [], theoryBlocks: 2, maxTopicChapter: 13 });
  expect(EXAM_MODES.completo).toMatchObject({ label: 'Compito completo', script: true, monitor: true, programs: ['c-any'], theoryBlocks: 2, maxTopicChapter: 13 });
  expect(THEORY_BLOCK_SIZE).toBe(4);
});
