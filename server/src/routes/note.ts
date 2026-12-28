import fs from 'node:fs';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { SUBJECTS, type BundledNote } from '@so/shared';
import type { Config } from '../config.ts';

const listNotes = (dir: string, under = ''): string[] => fs.readdirSync(path.join(dir, under), { withFileTypes: true }).flatMap((e) => {
  const p = under ? `${under}/${e.name}` : e.name;
  return e.isDirectory() ? listNotes(dir, p) : p.endsWith('.md') ? [p] : [];
});

/** Dove manca il vault, i collegamenti a Obsidian aprono la nota inclusa nell'app. */
export function registerNoteRoute(app: FastifyInstance, config: Config): void {
  // Si serve solo ciò che sta in questo elenco: il nome chiesto non diventa mai un percorso.
  const notes = config.bundledNotes ? listNotes(config.vaultDir) : [];
  app.get<{ Querystring: { file?: string } }>('/api/note', async (req, reply): Promise<BundledNote | undefined> => {
    if (!config.bundledNotes) return { vault: true };
    const file = `${(req.query.file ?? '').split('#')[0]!.trim().replace(/\.md$/, '')}.md`;
    const found = notes.find((n) => n === file) ?? notes.find((n) => n.endsWith(`/${file}`));
    if (!found) return reply.code(404).send({ error: `La nota «${file.replace(/\.md$/, '')}» non è fra quelle incluse nell’app: sta solo nel vault.` });
    const folder = found.split('/')[0];
    const subject = Object.values(SUBJECTS).find((s) => s.chapters[0]!.note.split('/')[0] === folder) ?? SUBJECTS.so;
    return { vault: false, title: path.posix.basename(found, '.md'), prefix: subject.prefix, text: fs.readFileSync(path.join(config.vaultDir, found), 'utf8') };
  });
}
