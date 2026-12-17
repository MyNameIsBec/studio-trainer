import { cp, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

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
    await rm(root, { recursive: true, force: true });
  }
}
