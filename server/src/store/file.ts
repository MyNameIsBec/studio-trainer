/** L'archivio dei progressi sul disco: prima di aprirlo si controlla che sia sano, senza toccarlo. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { openStore, type ProgressStore } from './db.ts';

/** L'archivio non si può usare; il messaggio dice allo studente quale file e che cosa fare. */
export class StoreError extends Error {}

/** Ciò che SQLite tiene accanto al file: può contenere scritture non ancora nell'archivio. */
const BESIDE = ['-wal', '-shm', '-journal'];

const codeOf = (e: unknown): string => String((e as { code?: unknown }).code ?? '');

/**
 * Prova l'archivio su una copia. Aprire quello vero basterebbe a cambiarlo: SQLite cancella il -wal di un file vuoto, e
 * chiudendo un file rovinato ci riversa dentro il suo -wal.
 */
function isSound(file: string): boolean {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-trainer-archivio-'));
  try {
    const copy = path.join(dir, 'copia.sqlite');
    for (const s of ['', '-wal', '-journal']) if (fs.existsSync(file + s)) fs.copyFileSync(file + s, copy + s);
    try {
      const db = new Database(copy);
      try {
        if (db.pragma('quick_check', { simple: true }) !== 'ok') return false;
      } finally { db.close(); }
      openStore(copy).close();
      return true;
    } catch (e) {
      if (/^SQLITE_(FULL|IOERR|CANTOPEN)/.test(codeOf(e))) throw e;
      return false;
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** Apre i progressi di una materia (`label`), creandoli se mancano. Un file guasto resta com'è: `StoreError`. */
export function openProgress(file: string, label: string): ProgressStore {
  const dir = path.dirname(file);
  const damaged = (what: string): StoreError => {
    const beside = BESIDE.map((s) => file + s).filter((f) => fs.existsSync(f)).map((f) => path.basename(f));
    const move = !fs.existsSync(file) ? `Sposta altrove ${beside.join(' e ')}`
      : beside.length > 0 ? `Spostalo altrove insieme a ${beside.join(' e ')}` : 'Spostalo altrove';
    return new StoreError(`I progressi di ${label} non si leggono: ${file} ${what}. ${move} e riavvia: le altre materie non sono toccate. ${label} ripartirà da zero, oppure da una copia di riserva se la rimetti lì.`);
  };
  const blocked = (e: unknown): StoreError => {
    const code = codeOf(e);
    if (/^SQLITE_(BUSY|LOCKED)/.test(code)) return new StoreError(`I progressi di ${label} sono occupati: un altro programma sta usando ${file}. Chiudilo e riavvia.`);
    if (/^SQLITE_(CORRUPT|NOTADB|ERROR)/.test(code)) return damaged('è danneggiato');
    const at = (e as NodeJS.ErrnoException).path ?? file;
    return new StoreError(`I progressi di ${label} non si possono aprire (${code || (e as Error).message}): controlla i permessi di ${at} e lo spazio sul disco, poi riavvia. Il file non è stato toccato.`);
  };
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.accessSync(dir, fs.constants.W_OK | fs.constants.X_OK);
    if (fs.existsSync(file)) {
      fs.accessSync(file, fs.constants.R_OK | fs.constants.W_OK);
      const { size } = fs.statSync(file);
      if (size === 0) throw damaged('è vuoto');
      if (!isSound(file)) throw damaged('è danneggiato, o non è un archivio di Studio Trainer');
    } else if (['-wal', '-journal'].some((s) => fs.existsSync(file + s))) throw damaged('manca, ma accanto c’è ciò che ne resta');
    return openStore(file);
  } catch (e) {
    throw e instanceof StoreError ? e : blocked(e);
  }
}
