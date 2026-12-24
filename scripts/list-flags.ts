/** Stampa le domande segnalate: questionId<TAB>at<TAB>reason. Argomento facoltativo: la materia (so, statistica, fisica). */
import fs from 'node:fs';
import { SUBJECTS, type SubjectId } from '../shared/src/subjects.ts';
import { loadConfig } from '../server/src/config.ts';
import { openStore } from '../server/src/store/db.ts';
import { progressFile } from '../server/src/subjects/context.ts';

const id = (process.argv[2] ?? 'so') as SubjectId;
if (!Object.hasOwn(SUBJECTS, id)) {
  console.error(`materia sconosciuta: ${id}`);
  process.exit(1);
}
const file = progressFile(loadConfig(process.env), id);
if (fs.existsSync(file)) {
  const store = openStore(file);
  for (const f of store.listFlags()) console.log([f.questionId, f.at, f.reason.replace(/\s+/g, ' ')].join('\t'));
  store.close();
} else {
  console.error(`nessun database: ${file}`);
}
