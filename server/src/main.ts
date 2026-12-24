import fs from 'node:fs';
import path from 'node:path';
import { buildApp } from './app.ts';
import { loadConfig } from './config.ts';
import { createMonitorModule } from './monitor/module.ts';
import { createProgramModule } from './program/module.ts';
import { ensureNativeHelpers } from './program/native.ts';
import { createExecutor } from './runner/executor.ts';
import { JAVA_BIN, describeSandbox, detectSandbox } from './runner/sandbox.ts';
import { createScriptModule } from './script/module.ts';
import { openStore } from './store/db.ts';
import { loadTheoryBank } from './theory/bank.ts';

const config = loadConfig(process.env);
fs.mkdirSync(config.dataDir, { recursive: true });
const store = openStore(path.join(config.dataDir, 'progress.sqlite'));
const caps = await detectSandbox();
console.log(describeSandbox(caps));
const executor = createExecutor(caps);
const helpers = await ensureNativeHelpers(config.dataDir);
if (helpers === null) console.error('Manca gcc: gli esercizi C non si possono correggere, tutto il resto funziona; installa gcc e riavvia l’app.');
if (JAVA_BIN === null) console.error('Manca il JDK: gli esercizi Java (monitor e thread) non si possono correggere, tutto il resto funziona; installa un JDK (java e javac) e riavvia l’app.');
const modules = [
  createScriptModule(config.contentDir, executor),
  await createProgramModule(config.contentDir, { executor, helpers }),
  createMonitorModule(config.contentDir, executor),
];
const bank = loadTheoryBank(path.join(config.contentDir, 'theory'));
const app = buildApp({ config, store, executor, modules, bank });
try {
  await app.listen({ host: config.host, port: config.port });
} catch (e) {
  if ((e as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw e;
  console.error(`La porta ${config.port} è già occupata, forse da SO Trainer già avviato: apri http://localhost:${config.port}, oppure scegli un’altra porta con SO_PORT=${config.port + 100} npm start.`);
  process.exit(1);
}
console.log(`SO Trainer: http://localhost:${config.port}`);
