import fs from 'node:fs';
import path from 'node:path';
import { buildApp } from './app.ts';
import { loadConfig } from './config.ts';
import { createExecutor } from './runner/executor.ts';
import { describeSandbox, detectSandbox } from './runner/sandbox.ts';
import { createScriptModule } from './script/module.ts';
import { openStore } from './store/db.ts';

const config = loadConfig(process.env);
fs.mkdirSync(config.dataDir, { recursive: true });
const store = openStore(path.join(config.dataDir, 'progress.sqlite'));
const caps = await detectSandbox();
console.log(describeSandbox(caps));
const executor = createExecutor(caps);
const app = buildApp({ config, store, executor, modules: [createScriptModule(config.contentDir, executor)] });
await app.listen({ host: config.host, port: config.port });
console.log(`SO Trainer: http://localhost:${config.port}`);
