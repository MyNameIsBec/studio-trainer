import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { expect, test } from 'vitest';
import type { RExamSpec, SimulationReport, SimulationSpec } from '@so/shared';
import { openStore } from '../src/store/db.ts';

test('addAttempt/listAttempts con filtri', () => {
  const s = openStore(':memory:');
  s.addAttempt({ kind: 'script', exerciseId: 's01-conteggio-match', chapter: 12, outcome: 'fail', durationMs: 1200, at: '2026-12-17T10:00:00Z', simulationId: null });
  s.addAttempt({ kind: 'theory', exerciseId: 'c07-q001', chapter: 7, outcome: 'pass', durationMs: 0, at: '2026-12-17T11:00:00Z', simulationId: 'sim-1' });
  expect(s.listAttempts()).toHaveLength(2);
  expect(s.listAttempts({ kind: 'theory' })[0].exerciseId).toBe('c07-q001');
  expect(s.listAttempts({ kind: 'theory' })[0]).toEqual({ kind: 'theory', exerciseId: 'c07-q001', chapter: 7, outcome: 'pass', durationMs: 0, at: '2026-12-17T11:00:00Z', simulationId: 'sim-1' });
  expect(s.listAttempts({ chapter: 12 })).toHaveLength(1);
  expect(s.listAttempts({ since: '2026-12-17T10:30:00Z' })).toHaveLength(1);
  s.close();
});

test('listAttempts ordina per at crescente', () => {
  const s = openStore(':memory:');
  const base = { kind: 'numeric', exerciseId: 'x', chapter: 1, outcome: 'pass', durationMs: 1, simulationId: null } as const;
  s.addAttempt({ ...base, at: '2026-12-17T12:00:00Z' });
  s.addAttempt({ ...base, at: '2026-12-17T09:00:00Z' });
  expect(s.listAttempts().map((a) => a.at)).toEqual(['2026-12-17T09:00:00Z', '2026-12-17T12:00:00Z']);
  s.close();
});

test('lo schema rifiuta outcome non valido', () => {
  const s = openStore(':memory:');
  expect(() => s.addAttempt({ kind: 'script', exerciseId: 'x', chapter: 1, outcome: 'boh' as never, durationMs: 1, at: '2026-12-17T10:00:00Z', simulationId: null })).toThrow();
  s.close();
});

test('persistenza su file', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'so-store-'));
  try {
    const file = path.join(dir, 'progress.sqlite');
    const a = openStore(file);
    a.addAttempt({ kind: 'script', exerciseId: 's01', chapter: 12, outcome: 'pass', durationMs: 10, at: '2026-12-17T10:00:00Z', simulationId: null });
    a.close();
    const b = openStore(file);
    expect(b.listAttempts()).toHaveLength(1);
    b.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('simulazioni: salvate, consegnate una volta sola, cancellabili solo se aperte', () => {
  const s = openStore(':memory:');
  const spec: SimulationSpec = {
    id: 'sim-1', seed: 1, mode: 'itinere', startedAt: '2026-12-17T10:00:00Z', deadline: '2026-12-17T11:20:00Z', durationMin: 80,
    script: null, programs: [], monitor: null, monitorFollowUp: [], theoryBlocks: [],
  };
  const report = { id: 'sim-1', mode: 'itinere', late: false } as SimulationReport;
  const submission = { code: { programs: {} }, theory: {} };
  s.saveSimulation(spec);
  s.saveSimulation({ ...spec, id: 'sim-2' });
  expect(s.getSimulation('sim-1')).toEqual({ spec, report: null, submission: null, submittedAt: null });
  expect(s.submitSimulation('sim-1', report, '2026-12-17T11:00:00Z', submission)).toBe(true);
  expect(s.submitSimulation('sim-1', { ...report, late: true }, '2026-12-17T12:00:00Z', submission)).toBe(false);
  expect(s.getSimulation('sim-1')).toEqual({ spec, report, submission, submittedAt: '2026-12-17T11:00:00Z' });
  expect(s.getSimulation('nope')).toBeNull();
  expect(s.submitSimulation('nope', report, '2026-12-17T11:00:00Z')).toBe(false);
  expect(s.listSimulations().map((x) => [x.spec.id, x.submittedAt])).toEqual([['sim-1', '2026-12-17T11:00:00Z'], ['sim-2', null]]);
  expect([s.deleteSimulation('sim-1'), s.deleteSimulation('sim-2')]).toEqual([false, true]);
  expect(s.listSimulations()).toHaveLength(1);
  s.close();
});

test('prove di Statistica: un database già in uso si apre, e l’abbandono conserva quali esercizi e quando', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'so-store-'));
  try {
    const file = path.join(dir, 'progress.sqlite');
    const spec = (id: string, startedAt: string): RExamSpec => ({ id, kind: 'mista', label: 'Prova mista', startedAt, durationMin: 180, exercises: [{ slot: 'E1', id: `${id}-e1` }] });
    // com'era prima: la tabella delle prove c'è già, con una prova aperta e una consegnata
    const old = new Database(file);
    old.exec("CREATE TABLE r_exams (id TEXT PRIMARY KEY, spec_json TEXT NOT NULL, submitted_at TEXT, work_json TEXT, results_json TEXT NOT NULL DEFAULT '{}')");
    const add = old.prepare('INSERT INTO r_exams (id, spec_json, submitted_at) VALUES (?, ?, ?)');
    add.run('a', JSON.stringify(spec('a', '2026-12-20T10:00:00Z')), '2026-12-20T11:00:00Z');
    add.run('b', JSON.stringify(spec('b', '2026-12-21T10:00:00Z')), null);
    // e una abbandonata quando il giorno dell'abbandono non si salvava
    old.exec('CREATE TABLE r_exams_abandoned (id TEXT PRIMARY KEY, spec_json TEXT NOT NULL)');
    old.prepare('INSERT INTO r_exams_abandoned VALUES (?, ?)').run('z', JSON.stringify(spec('z', '2026-12-19T10:00:00Z')));
    old.close();
    let s = openStore(file);
    expect(s.listRExams().map((e) => e.spec.id)).toEqual(['a', 'b']);
    expect(s.lastAbandonedAt()).toBe('2026-12-19T10:00:00Z');
    const now = '2026-12-22T08:00:00Z';
    expect([s.deleteRExam('a', now), s.deleteRExam('b', now), s.deleteRExam('b', now)]).toEqual([false, true, false]);
    s.close();
    s = openStore(file);
    expect(s.listRExams().map((e) => e.spec.id)).toEqual(['a']);
    expect(s.startedRExams().map((e) => [e.id, e.startedAt, e.exercises[0]!.id])).toEqual([
      ['z', '2026-12-19T10:00:00Z', 'z-e1'], ['a', '2026-12-20T10:00:00Z', 'a-e1'], ['b', '2026-12-21T10:00:00Z', 'b-e1'],
    ]);
    expect(s.lastAbandonedAt()).toBe(now);
    s.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
