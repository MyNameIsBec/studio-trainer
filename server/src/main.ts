import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { installCommand, missingPackages, SUBJECTS } from '@so/shared';
import { buildApp } from './app.ts';
import { FISICA } from './calc/fisica/index.ts';
import { createCalcModule } from './calc/module.ts';
import { loadStatistica } from './calc/statistica/index.ts';
import { ConfigError, loadConfig } from './config.ts';
import { createMonitorModule } from './monitor/module.ts';
import { createProgramModule } from './program/module.ts';
import { ensureNativeHelpers } from './program/native.ts';
import type { RModule } from './r/module.ts';
import { createExecutor } from './runner/executor.ts';
import { LINUX_ONLY, startWith, WINDOWS } from './runner/platform.ts';
import { JAVA_BIN, describeSandbox, detectSandbox } from './runner/sandbox.ts';
import { createScriptModule } from './script/module.ts';
import { openProgress, StoreError } from './store/file.ts';
import { isUnavailable, openRModules, openSubjectIfSound, progressFile, subjectContentDir } from './subjects/context.ts';
import { loadTheoryBank } from './theory/bank.ts';

/** Ciò che lo studente può sistemare si dice in una frase, senza stack trace. */
function orStop<T>(run: () => T, known: abstract new (...args: never[]) => Error, explain = (e: Error): string => e.message): T {
  try {
    return run();
  } catch (e) {
    if (!(e instanceof known)) throw e;
    console.error(explain(e));
    process.exit(1);
  }
}

const config = orStop(() => loadConfig(process.env), ConfigError);
orStop(() => {
  fs.mkdirSync(config.dataDir, { recursive: true });
  fs.accessSync(config.dataDir, fs.constants.W_OK | fs.constants.X_OK);
}, Error, (e) => `Non posso scrivere nella cartella dei dati ${config.dataDir} (${(e as NodeJS.ErrnoException).code}). Controlla i suoi permessi, oppure scegline un’altra con ${startWith('SO_DATA_DIR', WINDOWS ? 'C:\\percorso' : '/percorso')}.`);
const store = orStop(() => openProgress(progressFile(config, 'so'), SUBJECTS.so.label), StoreError);
const caps = await detectSandbox();
console.log(describeSandbox(caps));
const executor = createExecutor(caps);
const helpers = await ensureNativeHelpers(config.dataDir);
if (WINDOWS) console.error(LINUX_ONLY);
else if (helpers === null) console.error('Manca gcc: gli esercizi C non si possono correggere, tutto il resto funziona; installa gcc e riavvia l’app.');
if (JAVA_BIN === null) console.error('Manca il JDK: gli esercizi Java (monitor e thread) non si possono correggere, tutto il resto funziona; installa un JDK (java e javac) e riavvia l’app.');
const modules = [
  createScriptModule(config.contentDir, executor),
  await createProgramModule(config.contentDir, { executor, helpers }),
  createMonitorModule(config.contentDir, executor),
];
const bank = loadTheoryBank(path.join(config.contentDir, 'theory'));
const r = await openRModules(subjectContentDir(config, 'statistica'), executor);
for (const problem of r.problems) console.error(problem);
if (r.modules.some((m) => m.missingTools?.length)) console.error('Manca R: gli esercizi di Statistica si vedono ma non si eseguono, tutto il resto funziona; installa R e riprova.');
const missing = r.modules.flatMap((m) => (m as RModule).missingPackages ?? []);
if (missing.length > 0) console.error(`${missingPackages(missing)}: gli esercizi che ne hanno bisogno non si possono correggere, tutto il resto funziona. In R dai ${installCommand(missing)}.`);
/** Riletta a ogni richiesta: chi corregge la nota non deve riavviare. */
const statisticaNote = (chapter: number): string | null => {
  try {
    return fs.readFileSync(path.join(config.vaultDir, SUBJECTS.statistica.chapters[chapter - 1]!.note), 'utf8');
  } catch {
    return null;
  }
};
const subjects = [
  openSubjectIfSound(config, SUBJECTS.statistica, r.modules, createCalcModule(loadStatistica(config.contentDir), statisticaNote), r.problems),
  openSubjectIfSound(config, SUBJECTS.fisica, [], createCalcModule(FISICA)),
];
for (const s of subjects) if (isUnavailable(s)) console.error(s.unavailable);
const app = buildApp({ config, store, executor, modules, bank, subjects });
try {
  await app.listen({ host: config.host, port: config.port });
} catch (e) {
  if ((e as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw e;
  console.error(`La porta ${config.port} è già occupata, forse da Studio Trainer già avviato: apri http://localhost:${config.port}, oppure scegli un’altra porta con ${startWith('SO_PORT', config.port + 100)}.`);
  process.exit(1);
}
const url = `http://localhost:${config.port}`;
console.log(`Studio Trainer: ${url}`);
// Lo chiede «Avvia Studio Trainer.cmd».
if (WINDOWS && process.env.SO_BROWSER === '1') execFile('cmd', ['/c', 'start', '', url], { windowsHide: true }, () => { /* si apre a mano */ });
