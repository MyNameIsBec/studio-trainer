import os from 'node:os';
import path from 'node:path';

export interface Config {
  host: '127.0.0.1';
  port: number;
  dataDir: string;
  contentDir: string;
  webDist: string;
  /** Radice del vault Obsidian: si legge soltanto. */
  vaultDir: string;
}

/** Un'impostazione sbagliata; il messaggio dice come correggerla. */
export class ConfigError extends Error {}

const ROOT = path.resolve(import.meta.dirname, '../..');

export function loadConfig(env: Record<string, string | undefined>): Config {
  const port = env.SO_PORT ? Number(env.SO_PORT) : 5180;
  if (env.SO_PORT && (!/^\d+$/.test(env.SO_PORT) || port > 65535)) {
    throw new ConfigError(`SO_PORT non valida: «${env.SO_PORT}». Serve un numero da 0 a 65535, per esempio SO_PORT=5280 npm start.`);
  }
  return {
    host: '127.0.0.1',
    port,
    dataDir: env.SO_DATA_DIR ?? path.join(ROOT, 'data'),
    contentDir: env.SO_CONTENT_DIR ?? path.join(ROOT, 'content'),
    webDist: path.join(ROOT, 'web/dist'),
    vaultDir: env.SO_VAULT_DIR ?? path.join(os.homedir(), 'Documents/AppuntiObsidian'),
  };
}
