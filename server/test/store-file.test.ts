/** Un archivio che non si legge si riconosce senza toccarlo: né il file, né ciò che SQLite gli tiene accanto. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { openProgress, StoreError } from '../src/store/file.ts';

let dir: string;
let file: string;
beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'so-file-')); file = path.join(dir, 'statistica', 'progress.sqlite'); });
afterEach(() => { fs.chmodSync(path.dirname(file), 0o755); fs.rmSync(dir, { recursive: true, force: true }); });

const contents = (): Record<string, string> =>
  Object.fromEntries(fs.readdirSync(path.dirname(file)).sort().map((f) => [f, fs.readFileSync(path.join(path.dirname(file), f)).toString('base64')]));
const failure = (): string => {
  try { openProgress(file, 'Statistica').close(); } catch (e) { expect(e).toBeInstanceOf(StoreError); return (e as Error).message; }
  throw new Error('si è aperto');
};
/** Un archivio vero con molti tentativi, chiuso. */
function filled(): void {
  const s = openProgress(file, 'Statistica');
  s.transaction(() => { for (let i = 0; i < 2000; i++) s.addAttempt({ kind: 'r', exerciseId: `esercizio-${i}`, chapter: 1, outcome: 'pass', durationMs: 1, at: '2026-12-20T10:00:00Z', simulationId: null }); });
  s.close();
}
/** Lo stesso con scritture ancora nel -wal, come dopo un'interruzione. */
function withWal(): void {
  const live = path.join(dir, 'vivo.sqlite');
  filled();
  fs.renameSync(file, live);
  const db = new Database(live);
  db.pragma('journal_mode = WAL');
  db.prepare("INSERT INTO settings VALUES ('nel-wal', 'sì')").run();
  for (const s of ['', '-wal', '-shm']) fs.copyFileSync(live + s, file + s);
  db.close();
}

test('manca tutto: si crea; la seconda volta si ritrova', () => {
  filled();
  const s = openProgress(file, 'Statistica');
  expect(s.listAttempts()).toHaveLength(2000);
  s.close();
});

test.each<[string, () => void]>([
  ['non è un archivio', () => fs.writeFileSync(file, 'qualcosa di diverso '.repeat(900))],
  ['vuoto', () => fs.writeFileSync(file, '')],
  ['troncato', () => { filled(); fs.truncateSync(file, 40960); }],
  ['pagine rovinate in mezzo', () => { filled(); const fd = fs.openSync(file, 'r+'); fs.writeSync(fd, Buffer.alloc(12288, 0x5a), 0, 12288, 16384); fs.closeSync(fd); }],
  ['un database di altro genere', () => { const db = new Database(file); db.exec('CREATE TABLE attempts (nome TEXT)'); db.close(); }],
  ['vuoto con un -wal accanto', () => { withWal(); fs.writeFileSync(file, ''); }],
  ['non è un archivio, con un -wal accanto', () => { withWal(); fs.writeFileSync(file, 'x'.repeat(9000)); }],
  ['manca, ma il suo -wal c’è', () => { withWal(); fs.rmSync(file); }],
])('%s: si dice quale file e che cosa fare, e nulla cambia sul disco', (_name, spoil) => {
  fs.mkdirSync(path.dirname(file));
  spoil();
  const before = contents();
  const message = failure();
  expect(message).toContain(file);
  expect(message).toMatch(/Statistica.*[Ss]posta(lo)? altrove.*riavvia.*le altre materie non sono toccate/s);
  for (const extra of Object.keys(before).filter((f) => /-(wal|shm)$/.test(f))) expect(message).toContain(extra);
  expect(contents()).toEqual(before);
});

test('scritture rimaste nel -wal: l’archivio è buono e non si perde nulla', () => {
  fs.mkdirSync(path.dirname(file));
  withWal();
  const s = openProgress(file, 'Statistica');
  expect(s.getSetting('nel-wal')).toBe('sì');
  expect(s.listAttempts()).toHaveLength(2000);
  s.close();
});

test('senza permessi non si consiglia di spostare un archivio buono', () => {
  filled();
  for (const [target, mode] of [[file, 0o444], [path.dirname(file), 0o555]] as const) {
    const old = fs.statSync(target).mode;
    fs.chmodSync(target, mode);
    const message = failure();
    fs.chmodSync(target, old);
    expect(message).toContain(target);
    expect(message).toMatch(/permessi/);
    expect(message).not.toMatch(/[Ss]posta/);
  }
});

test('bloccato da un altro programma: si dice di chiuderlo, non di spostarlo', () => {
  filled();
  const other = new Database(file);
  other.exec('BEGIN EXCLUSIVE');
  try {
    expect(failure()).toMatch(/altro programma/);
  } finally { other.exec('ROLLBACK'); other.close(); }
}, 15_000);

/** Le prime `times` copie dell'archivio vengono a metà, perché intanto un altro programma ci scrive. */
function writerDuringCopy(times: number): void {
  const copy = fs.copyFileSync;
  let n = 0;
  vi.spyOn(fs, 'copyFileSync').mockImplementation((from, to) => {
    copy(from, to);
    if (from !== file || n >= times) return;
    n += 1;
    fs.truncateSync(to, 5000);
    fs.utimesSync(file, n, n);
  });
}

test('copia venuta a metà mentre un altro programma scrive: si riprova, e l’archivio sano si apre', () => {
  filled();
  writerDuringCopy(2);
  try {
    const s = openProgress(file, 'Statistica');
    expect(s.listAttempts()).toHaveLength(2000);
    s.close();
  } finally { vi.restoreAllMocks(); }
});

test('un altro programma scrive senza sosta: occupato, mai danneggiato', () => {
  filled();
  writerDuringCopy(Infinity);
  try {
    const message = failure();
    expect(message).toMatch(/altro programma/);
    expect(message).not.toMatch(/[Ss]posta|danneggiato/);
  } finally { vi.restoreAllMocks(); }
});
