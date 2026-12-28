import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startWith } from './runner/platform.ts';

export interface Config {
  host: '127.0.0.1';
  port: number;
  dataDir: string;
  contentDir: string;
  webDist: string;
  /** Radice del vault Obsidian: si legge soltanto. */
  vaultDir: string;
  /** Il vault non c'è: `vaultDir` è la copia delle note inclusa nell'app (`content/note`). */
  bundledNotes: boolean;
}

/** Un'impostazione sbagliata; il messaggio dice come correggerla. */
export class ConfigError extends Error {}

const ROOT = path.resolve(import.meta.dirname, '../..');

export function loadConfig(env: Record<string, string | undefined>): Config {
  const port = env.SO_PORT ? Number(env.SO_PORT) : 5180;
  if (env.SO_PORT && (!/^\d+$/.test(env.SO_PORT) || port > 65535)) {
    throw new ConfigError(`SO_PORT non valida: «${env.SO_PORT}». Serve un numero da 0 a 65535, per esempio ${startWith('SO_PORT', 5280)}.`);
  }
  const contentDir = env.SO_CONTENT_DIR ?? path.join(ROOT, 'content');
  const vault = env.SO_VAULT_DIR ?? path.join(os.homedir(), 'Documents/AppuntiObsidian');
  const copy = path.join(contentDir, 'note');
  // Un SO_VAULT_DIR sbagliato va detto, non coperto con la copia.
  const bundledNotes = !env.SO_VAULT_DIR && !fs.existsSync(vault) && fs.existsSync(copy);
  return {
    host: '127.0.0.1',
    port,
    dataDir: env.SO_DATA_DIR ?? path.join(ROOT, 'data'),
    contentDir,
    webDist: path.join(ROOT, 'web/dist'),
    vaultDir: bundledNotes ? copy : vault,
    bundledNotes,
  };
}
