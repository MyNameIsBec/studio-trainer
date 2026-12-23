import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { CHAPTERS, LAB_NOTE, parseStudyRef } from '@so/shared';
import { loadConfig } from '../../src/config.ts';
import { buildLabSteps, buildSteps } from '../../src/study/lessons.ts';

const { contentDir, vaultDir } = loadConfig({});
// Gli esercizi sui monitor ricevono `study` a parte: finché manca non è un errore.
const KINDS = [{ kind: 'scripts', required: true }, { kind: 'program', required: true }, { kind: 'monitor', required: false }];

const covered = new Map(CHAPTERS.map(({ n, note }) => [n, new Set(buildSteps(fs.readFileSync(path.join(vaultDir, note), 'utf8'), n).flatMap((s) => s.sezioni))]));
for (const s of buildLabSteps(fs.readFileSync(path.join(vaultDir, LAB_NOTE), 'utf8'))) s.sezioni.forEach((id) => covered.get(3)!.add(id));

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

const studyOf = (kind: string, prefix: string): string[] => {
  const root = path.join(contentDir, kind);
  const dir = fs.readdirSync(root).find((d) => d.startsWith(prefix))!;
  return (JSON.parse(fs.readFileSync(path.join(root, dir, 'exercise.json'), 'utf8')) as { study: string[] }).study;
};

test('processi in C: `study` cita le sezioni del laboratorio che la soluzione usa davvero', () => {
  const uses: [RegExp, string][] = [[/\b(pipe|dup2)\(/, 'lab.8'], [/\bexec[lv]p?\(/, 'lab.4'], [/\bfork\(/, 'lab.3'], [/\bwait(pid)?\(/, 'lab.5'], [/getpid\(/, 'lab.1']];
  const root = path.join(contentDir, 'program');
  for (const d of fs.readdirSync(root).filter((x) => /^f0\d-/.test(x))) {
    const code = fs.readFileSync(path.join(root, d, 'solution.c'), 'utf8');
    const study = studyOf('program', d);
    expect(study.every((s) => s.startsWith('lab.')), d).toBe(true);
    for (const [call, section] of uses) if (call.test(code)) expect(study, `${d}: ${section}`).toContain(section);
  }
});

test('thread: mutua esclusione solo dove serve, produttore/consumatore dove è il tema', () => {
  for (const id of ['t06', 't07', 't09']) expect(studyOf('program', id), id).not.toContain('9.1.2');
  expect(studyOf('program', 't05')).toContain('9.1.1');
});
