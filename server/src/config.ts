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

const ROOT = path.resolve(import.meta.dirname, '../..');

export function loadConfig(env: Record<string, string | undefined>): Config {
  const port = env.SO_PORT ? Number(env.SO_PORT) : 5173;
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error(`SO_PORT non valida: ${env.SO_PORT}`);
  return {
    host: '127.0.0.1',
    port,
    dataDir: env.SO_DATA_DIR ?? path.join(ROOT, 'data'),
    contentDir: env.SO_CONTENT_DIR ?? path.join(ROOT, 'content'),
    webDist: path.join(ROOT, 'web/dist'),
    vaultDir: env.SO_VAULT_DIR ?? path.join(os.homedir(), 'Documents/AppuntiObsidian'),
  };
}
