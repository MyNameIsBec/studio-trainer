import Database from 'better-sqlite3';
import type { Attempt, CodeKind, ExerciseKind, GradeReport, LessonStatus, RExamSpec, RExamWork, RSlot, SimulationReport, SimulationSpec, SimulationSubmission } from '@so/shared';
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

/** Un aiuto consegnato: serve a distinguere gli esercizi risolti da soli. */
export interface HelpRecord {
  kind: CodeKind;
  exerciseId: string;
  what: 'hint' | 'solution';
  at: string;
}

export interface SavedSimulation {
  spec: SimulationSpec;
  /** `null` finché la prova non è consegnata, come `submittedAt`. */
  report: SimulationReport | null;
  submission: SimulationSubmission | null;
  submittedAt: string | null;
}

/** Una prova di Statistica. La consegna salva il lavoro; gli esiti arrivano dopo, un esercizio alla volta. */
export interface SavedRExam {
  spec: RExamSpec;
  submittedAt: string | null;
  work: RExamWork | null;
  results: Partial<Record<RSlot, GradeReport>>;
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
  saveSimulation(spec: SimulationSpec): void;
  getSimulation(id: string): SavedSimulation | null;
  /** In ordine di avvio. */
  listSimulations(): { spec: SimulationSpec; submittedAt: string | null }[];
  /** `false` se la simulazione non esiste o è già consegnata: in quel caso non cambia nulla. */
  submitSimulation(id: string, report: SimulationReport, at: string, submission?: SimulationSubmission): boolean;
  /** Solo se non ancora consegnata. */
  deleteSimulation(id: string): boolean;
  saveRExam(spec: RExamSpec): void;
  getRExam(id: string): SavedRExam | null;
  /** In ordine di avvio. */
  listRExams(): SavedRExam[];
  /** `false` se la prova non esiste o è già consegnata: in quel caso non cambia nulla. */
  submitRExam(id: string, work: RExamWork, at: string): boolean;
  /** L'esito di un esercizio; sostituisce quello di prima. */
  setRExamResult(id: string, slot: RSlot, report: GradeReport): void;
  /** Abbandona, solo se non ancora consegnata: il lavoro sparisce, resta quali esercizi si sono visti e quando. */
  deleteRExam(id: string, at: string): boolean;
  /** Quando si è abbandonata l'ultima prova; se non si sa (archivi di prima), quando era cominciata. */
  lastAbandonedAt(): string | null;
  /** Tutte le prove avviate, anche abbandonate, in ordine di avvio. */
  startedRExams(): RExamSpec[];
  /** Mette `a` al posto del tentativo della stessa prova e dello stesso esercizio. */
  replaceExamAttempt(a: Attempt & { simulationId: string }): void;
  getSetting(key: string): string | null;
  setSetting(key: string, value: string): void;
  /** Esegue `fn` in una transazione: se lancia, non resta nulla di scritto. */
  transaction<T>(fn: () => T): T;
  addHelp(kind: CodeKind, exerciseId: string, what: HelpRecord['what'], at: string): void;
  /** In ordine di consegna. */
  listHelp(): HelpRecord[];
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
CREATE TABLE IF NOT EXISTS simulations (
  id TEXT PRIMARY KEY,
  spec_json TEXT NOT NULL,
  submitted_at TEXT,
  report_json TEXT,
  submission_json TEXT
);
CREATE TABLE IF NOT EXISTS r_exams (
  id TEXT PRIMARY KEY,
  spec_json TEXT NOT NULL,
  submitted_at TEXT,
  work_json TEXT,
  results_json TEXT NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS r_exams_abandoned (
  id TEXT PRIMARY KEY,
  spec_json TEXT NOT NULL,
  abandoned_at TEXT
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS help (
  kind TEXT NOT NULL,
  exercise_id TEXT NOT NULL,
  what TEXT NOT NULL CHECK(what IN ('hint','solution')),
  at TEXT NOT NULL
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

interface SimulationRow {
  spec_json: string;
  submitted_at: string | null;
  report_json: string | null;
  submission_json: string | null;
}

interface RExamRow {
  spec_json: string;
  submitted_at: string | null;
  work_json: string | null;
  results_json: string;
}

const toRExam = (r: RExamRow): SavedRExam => ({
  spec: JSON.parse(r.spec_json), submittedAt: r.submitted_at, work: r.work_json === null ? null : JSON.parse(r.work_json), results: JSON.parse(r.results_json),
});

export function openStore(file: string): ProgressStore {
  const db = new Database(file);
  try {
    db.exec(SCHEMA);
    // Negli archivi di prima la tabella c'è senza questa colonna: si aggiunge, vuota.
    if (!(db.pragma('table_info(r_exams_abandoned)') as { name: string }[]).some((c) => c.name === 'abandoned_at')) {
      db.exec('ALTER TABLE r_exams_abandoned ADD COLUMN abandoned_at TEXT');
    }
  } catch (e) {
    db.close();
    throw e;
  }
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
    saveSimulation(spec) {
      db.prepare('INSERT INTO simulations (id, spec_json) VALUES (?, ?)').run(spec.id, JSON.stringify(spec));
    },
    getSimulation(id) {
      const r = db.prepare('SELECT spec_json, submitted_at, report_json, submission_json FROM simulations WHERE id = ?').get(id) as SimulationRow | undefined;
      if (!r) return null;
      const parse = (json: string | null) => (json === null ? null : JSON.parse(json));
      return { spec: JSON.parse(r.spec_json), report: parse(r.report_json), submission: parse(r.submission_json), submittedAt: r.submitted_at };
    },
    listSimulations() {
      const rows = db.prepare('SELECT spec_json, submitted_at FROM simulations ORDER BY rowid').all() as Pick<SimulationRow, 'spec_json' | 'submitted_at'>[];
      return rows.map((r) => ({ spec: JSON.parse(r.spec_json), submittedAt: r.submitted_at }));
    },
    submitSimulation(id, report, at, submission) {
      return db.prepare('UPDATE simulations SET submitted_at = ?, report_json = ?, submission_json = ? WHERE id = ? AND submitted_at IS NULL')
        .run(at, JSON.stringify(report), submission ? JSON.stringify(submission) : null, id).changes === 1;
    },
    deleteSimulation(id) {
      return db.prepare('DELETE FROM simulations WHERE id = ? AND submitted_at IS NULL').run(id).changes === 1;
    },
    saveRExam(spec) {
      db.prepare('INSERT INTO r_exams (id, spec_json) VALUES (?, ?)').run(spec.id, JSON.stringify(spec));
    },
    getRExam(id) {
      const r = db.prepare('SELECT * FROM r_exams WHERE id = ?').get(id) as RExamRow | undefined;
      return r ? toRExam(r) : null;
    },
    listRExams() {
      return (db.prepare('SELECT * FROM r_exams ORDER BY rowid').all() as RExamRow[]).map(toRExam);
    },
    submitRExam(id, work, at) {
      return db.prepare('UPDATE r_exams SET submitted_at = ?, work_json = ? WHERE id = ? AND submitted_at IS NULL')
        .run(at, JSON.stringify(work), id).changes === 1;
    },
    setRExamResult(id, slot, report) {
      db.prepare('UPDATE r_exams SET results_json = json_set(results_json, ?, json(?)) WHERE id = ?').run(`$.${slot}`, JSON.stringify(report), id);
    },
    deleteRExam(id, at) {
      return db.transaction(() => {
        db.prepare('INSERT OR IGNORE INTO r_exams_abandoned (id, spec_json, abandoned_at) SELECT id, spec_json, ? FROM r_exams WHERE id = ? AND submitted_at IS NULL').run(at, id);
        return db.prepare('DELETE FROM r_exams WHERE id = ? AND submitted_at IS NULL').run(id).changes === 1;
      })();
    },
    startedRExams() {
      const rows = db.prepare('SELECT spec_json FROM r_exams UNION ALL SELECT spec_json FROM r_exams_abandoned').pluck().all() as string[];
      return rows.map((json) => JSON.parse(json) as RExamSpec).sort((a, b) => a.startedAt.localeCompare(b.startedAt));
    },
    lastAbandonedAt() {
      const rows = db.prepare('SELECT spec_json AS spec, abandoned_at AS at FROM r_exams_abandoned').all() as { spec: string; at: string | null }[];
      return rows.map(({ spec, at }) => at ?? (JSON.parse(spec) as RExamSpec).startedAt).sort().at(-1) ?? null;
    },
    replaceExamAttempt(a) {
      db.transaction(() => {
        db.prepare('DELETE FROM attempts WHERE kind = ? AND exercise_id = ? AND simulation_id = ?').run(a.kind, a.exerciseId, a.simulationId);
        insert.run(a.kind, a.exerciseId, a.chapter, a.outcome, a.durationMs, a.at, a.simulationId);
      })();
    },
    getSetting(key) {
      return (db.prepare('SELECT value FROM settings WHERE key = ?').pluck().get(key) as string | undefined) ?? null;
    },
    setSetting(key, value) {
      db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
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
    addHelp(kind, exerciseId, what, at) {
      db.prepare('INSERT INTO help (kind, exercise_id, what, at) VALUES (?, ?, ?, ?)').run(kind, exerciseId, what, at);
    },
    listHelp() {
      return db.prepare('SELECT kind, exercise_id AS exerciseId, what, at FROM help ORDER BY rowid').all() as HelpRecord[];
    },
    close() {
      db.close();
    },
  };
}
