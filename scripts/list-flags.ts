/** Stampa le domande segnalate: questionId<TAB>at<TAB>reason. */
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from '../server/src/config.ts';
import { openStore } from '../server/src/store/db.ts';

const file = path.join(loadConfig(process.env).dataDir, 'progress.sqlite');
if (fs.existsSync(file)) {
  const store = openStore(file);
  for (const f of store.listFlags()) console.log([f.questionId, f.at, f.reason.replace(/\s+/g, ' ')].join('\t'));
  store.close();
} else {
  console.error(`nessun database: ${file}`);
}
