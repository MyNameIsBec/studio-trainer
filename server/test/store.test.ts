import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from 'vitest';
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
