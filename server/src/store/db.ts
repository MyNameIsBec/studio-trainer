import Database from 'better-sqlite3';
import type { Attempt, ExerciseKind } from '@so/shared';

export interface AttemptFilter {
  kind?: ExerciseKind;
  chapter?: number;
  since?: string;
}

export interface ProgressStore {
  addAttempt(a: Attempt): void;
  listAttempts(filter?: AttemptFilter): Attempt[]; // ordinati per `at` crescente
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
  return {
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
