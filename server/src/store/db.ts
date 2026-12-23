import Database from 'better-sqlite3';
import type { Attempt, ExerciseKind, LessonStatus } from '@so/shared';
import type { LeitnerState } from '../theory/leitner.ts';

export interface AttemptFilter {
  kind?: ExerciseKind;
  chapter?: number;
  since?: string;
}

export interface LessonRecord {
  chapter: number;
  sezione: string;
  status: LessonStatus;
  at: string;
}

export interface ProgressStore {
  addAttempt(a: Attempt): void;
  listAttempts(filter?: AttemptFilter): Attempt[]; // ordinati per `at` crescente
  getBox(questionId: string): LeitnerState | null;
  setBox(questionId: string, s: LeitnerState): void;
  allBoxes(): Map<string, LeitnerState>;
  addFlag(questionId: string, reason: string): void;
  listFlags(): { questionId: string; reason: string; at: string }[];
  setLesson(r: LessonRecord): void;
  listLessons(): LessonRecord[];
  /** Esegue `fn` in una transazione: se lancia, non resta nulla di scritto. */
  transaction<T>(fn: () => T): T;
  close(): void;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS attempts (
  id INTEGER PRIMARY KEY,
  kind TEXT NOT NULL,
  exercise_id TEXT NOT NULL,
  chapter INTEGER NOT NULL,
  outcome TEXT NOT NULL CHECK(outcome IN ('pass','fail','error')),
  duration_ms INTEGER NOT NULL,
  at TEXT NOT NULL,
  simulation_id TEXT
);
CREATE INDEX IF NOT EXISTS attempts_at ON attempts(at);
CREATE TABLE IF NOT EXISTS leitner (
  question_id TEXT PRIMARY KEY,
  box INTEGER NOT NULL CHECK(box BETWEEN 1 AND 5),
  last_review TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS flags (
  id INTEGER PRIMARY KEY,
  question_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS lessons (
  chapter INTEGER NOT NULL,
  sezione TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('da-fare','iniziata','fatta')),
  at TEXT NOT NULL,
  PRIMARY KEY (chapter, sezione)
);
`;

interface AttemptRow {
  kind: ExerciseKind;
  exercise_id: string;
  chapter: number;
  outcome: Attempt['outcome'];
  duration_ms: number;
  at: string;
  simulation_id: string | null;
}

export function openStore(file: string): ProgressStore {
  const db = new Database(file);
  db.exec(SCHEMA);
  const insert = db.prepare(
    'INSERT INTO attempts (kind, exercise_id, chapter, outcome, duration_ms, at, simulation_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
  );
  const selectBox = db.prepare('SELECT box, last_review AS lastReview FROM leitner WHERE question_id = ?');
  const upsertBox = db.prepare(
    'INSERT INTO leitner (question_id, box, last_review) VALUES (?, ?, ?) ON CONFLICT(question_id) DO UPDATE SET box = excluded.box, last_review = excluded.last_review',
  );
  return {
    getBox(questionId) {
      return (selectBox.get(questionId) as LeitnerState | undefined) ?? null;
    },
    setBox(questionId, s) {
      upsertBox.run(questionId, s.box, s.lastReview);
    },
    allBoxes() {
      const rows = db.prepare('SELECT question_id AS id, box, last_review AS lastReview FROM leitner').all() as (LeitnerState & { id: string })[];
      return new Map(rows.map(({ id, box, lastReview }) => [id, { box, lastReview }]));
    },
    addFlag(questionId, reason) {
      db.prepare('INSERT INTO flags (question_id, reason, at) VALUES (?, ?, ?)').run(questionId, reason, new Date().toISOString());
    },
    listFlags() {
      return db.prepare('SELECT question_id AS questionId, reason, at FROM flags ORDER BY id').all() as { questionId: string; reason: string; at: string }[];
    },
    setLesson({ chapter, sezione, status, at }) {
      db.prepare(
        'INSERT INTO lessons (chapter, sezione, status, at) VALUES (?, ?, ?, ?) ON CONFLICT(chapter, sezione) DO UPDATE SET status = excluded.status, at = excluded.at',
      ).run(chapter, sezione, status, at);
    },
    listLessons() {
      return db.prepare('SELECT chapter, sezione, status, at FROM lessons').all() as LessonRecord[];
    },
    transaction(fn) {
      return db.transaction(fn)();
    },
    addAttempt(a) {
      insert.run(a.kind, a.exerciseId, a.chapter, a.outcome, a.durationMs, a.at, a.simulationId);
    },
    listAttempts(filter = {}) {
      const where: string[] = [];
      const params: (string | number)[] = [];
      if (filter.kind !== undefined) (where.push('kind = ?'), params.push(filter.kind));
      if (filter.chapter !== undefined) (where.push('chapter = ?'), params.push(filter.chapter));
      if (filter.since !== undefined) (where.push('at >= ?'), params.push(filter.since));
      const sql = `SELECT kind, exercise_id, chapter, outcome, duration_ms, at, simulation_id FROM attempts${
        where.length ? ` WHERE ${where.join(' AND ')}` : ''
      } ORDER BY at ASC, id ASC`;
      return (db.prepare(sql).all(...params) as AttemptRow[]).map((r) => ({
        kind: r.kind,
        exerciseId: r.exercise_id,
        chapter: r.chapter,
        outcome: r.outcome,
        durationMs: r.duration_ms,
        at: r.at,
        simulationId: r.simulation_id,
      }));
    },
    close() {
      db.close();
    },
  };
}
