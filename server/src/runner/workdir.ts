import { chmod, cp, lstat, mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Ridà u+rwx alla cartella e a quelle che contiene; i link simbolici non si seguono. */
async function unlock(dir: string): Promise<void> {
  try {
    const st = await lstat(dir);
    if (!st.isDirectory()) return;
    await chmod(dir, (st.mode & 0o777) | 0o700);
    for (const e of await readdir(dir, { withFileTypes: true })) if (e.isDirectory()) await unlock(join(dir, e.name));
  } catch { /* si sbloccano le altre: se ne resta una, lo dice `rm` */ }
}

/** Non lancia mai: il codice corretto può togliersi i permessi (`chmod 444 .`), e il report non deve andare perso. */
async function cleanUp(root: string): Promise<void> {
  try {
    // Windows tiene occupati per un istante i file di un programma appena chiuso.
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  } catch {
    await unlock(root);
    await rm(root, { recursive: true, force: true }).catch((e) => console.error(`Cartella temporanea non rimossa: ${root}`, e));
  }
}

/**
 * Crea una directory temporanea nuova (`root`) con dentro `work/`, vi copia ricorsivamente il contenuto
 * di ogni directory di fixture ed esegue `fn`; la directory viene rimossa sempre, anche su eccezione.
 */
export async function withWorkDir<T>(fixtureDirs: string[], fn: (root: string, work: string) => Promise<T>): Promise<T> {
  const root = await mkdtemp(join(tmpdir(), 'so-'));
  try {
    const work = join(root, 'work');
    await mkdir(work);
    for (const dir of fixtureDirs) await cp(dir, work, { recursive: true });
    return await fn(root, work);
  } finally {
    await cleanUp(root);
  }
}
