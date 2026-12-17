import fs from 'node:fs';
import path from 'node:path';
import { buildApp } from './app.ts';
import { loadConfig } from './config.ts';
import { openStore } from './store/db.ts';

const config = loadConfig(process.env);
fs.mkdirSync(config.dataDir, { recursive: true });
const store = openStore(path.join(config.dataDir, 'progress.sqlite'));
const app = buildApp({ config, store });
await app.listen({ host: config.host, port: config.port });
console.log(`SO Trainer: http://localhost:${config.port}`);
