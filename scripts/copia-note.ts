/**
 * Copia dal vault le note che l'app usa in `content/note`, per i computer dove il vault non c'è: quelle delle lezioni,
 * quelle citate da esercizi e domande, e quelle a cui una lezione rimanda. Uso: `npm run note`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { SUBJECTS } from '@so/shared';
import { loadConfig } from '../server/src/config.ts';

const { vaultDir, contentDir, bundledNotes } = loadConfig(process.env);
if (bundledNotes) {
  console.error('Vault non trovato: indica dov’è con SO_VAULT_DIR.');
  process.exit(1);
}
const out = path.join(contentDir, 'note');
const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  return e.isDirectory() ? (e.name.startsWith('.') ? [] : walk(p)) : [p];
});

const folders = Object.values(SUBJECTS).map((s) => s.chapters[0]!.note.split('/')[0]!);
const vault = folders.flatMap((f) => walk(path.join(vaultDir, f))).filter((f) => f.endsWith('.md')).map((f) => path.relative(vaultDir, f).split(path.sep).join('/'));
/** Una nota si cita con il percorso o con il solo nome, con o senza `.md`. */
const find = (name: string): string | undefined => {
  const file = `${name.split('#')[0]!.trim().replace(/\.md$/, '')}.md`;
  return vault.find((v) => v === file) ?? vault.find((v) => v.endsWith(`/${file}`));
};

const lessons = Object.values(SUBJECTS).flatMap((s) => [...s.chapters.map((c) => c.note), ...(s.lab ? [s.lab.note] : [])]);
const cited = new Set<string>();
const visit = (x: unknown): void => {
  if (Array.isArray(x)) x.forEach(visit);
  else if (typeof x === 'object' && x !== null) {
    for (const [k, v] of Object.entries(x)) {
      if (k === 'note' && typeof v === 'string') cited.add(find(v) ?? '');
      visit(v);
    }
  }
};
for (const f of walk(contentDir)) if (f.endsWith('.json')) visit(JSON.parse(fs.readFileSync(f, 'utf8')));
for (const n of lessons) {
  for (const m of fs.readFileSync(path.join(vaultDir, n), 'utf8').matchAll(/\[\[([^\]|]+)/g)) cited.add(find(m[1]!) ?? '');
}
cited.delete('');

fs.rmSync(out, { recursive: true, force: true });
const notes = [...new Set([...lessons, ...cited])].sort();
for (const n of notes) {
  fs.mkdirSync(path.dirname(path.join(out, n)), { recursive: true });
  fs.copyFileSync(path.join(vaultDir, n), path.join(out, n));
}
console.log(`${notes.length} note copiate in ${out}`);
