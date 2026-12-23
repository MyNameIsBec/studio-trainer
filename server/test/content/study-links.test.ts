import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { CHAPTERS, parseStudyRef } from '@so/shared';
import { loadConfig } from '../../src/config.ts';
import { buildSteps } from '../../src/study/lessons.ts';

const { contentDir, vaultDir } = loadConfig({});
// Gli esercizi sui monitor ricevono `study` a parte: finché manca non è un errore.
const KINDS = [{ kind: 'scripts', required: true }, { kind: 'program', required: true }, { kind: 'monitor', required: false }];

const covered = new Map(CHAPTERS.map(({ n, note }) => [n, new Set(buildSteps(fs.readFileSync(path.join(vaultDir, note), 'utf8'), n).flatMap((s) => s.sezioni))]));

describe.each(KINDS)('study negli esercizi: $kind', ({ kind, required }) => {
  const root = path.join(contentDir, kind);
  const dirs = fs.readdirSync(root).filter((d) => !d.startsWith('_') && fs.existsSync(path.join(root, d, 'exercise.json')));

  test('da 1 a 4 sezioni distinte, tutte presenti in una tappa delle note', () => {
    if (required) expect(dirs.length).toBeGreaterThan(0);
    for (const d of dirs) {
      const { study } = JSON.parse(fs.readFileSync(path.join(root, d, 'exercise.json'), 'utf8')) as { study?: string[] };
      if (study === undefined && !required) continue;
      expect(study, d).toBeInstanceOf(Array);
      expect(new Set(study).size, d).toBe(study!.length);
      expect(study!.length, d).toBeGreaterThanOrEqual(1);
      expect(study!.length, d).toBeLessThanOrEqual(4);
      for (const ref of study!) {
        const r = parseStudyRef(ref);
        expect(r, `${d}: ${ref}`).not.toBeNull();
        expect(covered.get(r!.chapter)?.has(r!.sezione), `${d}: ${ref} non è nelle note`).toBe(true);
      }
    }
  });
});
