import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

const CONTENT = path.join(import.meta.dirname, '../../../content');

interface Ex { id: string; kind: 'scripts' | 'program' | 'monitor'; dir: string; hints?: string[] }

const exercises = (['scripts', 'program', 'monitor'] as const).flatMap((kind): Ex[] =>
  fs.readdirSync(path.join(CONTENT, kind), { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('_'))
    .map((e) => {
      const dir = path.join(CONTENT, kind, e.name);
      const json = JSON.parse(fs.readFileSync(path.join(dir, 'exercise.json'), 'utf8')) as { hints?: string[] };
      return { id: e.name, kind, dir, hints: json.hints };
    }));

const solutionLines = (ex: Ex): string[] =>
  fs.readdirSync(ex.dir, { recursive: true, encoding: 'utf8' })
    .filter((f) => /(^|\/)solution(\.(sh|c|java)|\/.*\.java)$/.test(f))
    .flatMap((f) => fs.readFileSync(path.join(ex.dir, f), 'utf8').split('\n'));

const norm = (l: string): string => l.replace(/\s+/g, '');
const nonEmpty = (text: string): string[] => text.split('\n').map(norm).filter((l) => l !== '');

// I suggerimenti dei monitor arrivano con la seconda parte: per ora si controllano solo se ci sono.
const withHints = exercises.filter((e) => e.kind !== 'monitor' || e.hints !== undefined);

describe.each(withHints)('suggerimenti di $id', (ex) => {
  test('tre testi distinti di 15–400 caratteri', () => {
    expect(ex.hints).toHaveLength(3);
    expect(new Set(ex.hints!.map(norm)).size).toBe(3);
    for (const h of ex.hints!) {
      expect(h.length, h).toBeGreaterThanOrEqual(15);
      expect(h.length, h).toBeLessThanOrEqual(400);
    }
  });

  test('nessuna riga inizia come un elenco numerato (il markdown mangerebbe il primo numero)', () => {
    for (const h of ex.hints!) expect(h).not.toMatch(/^\s*\d+[.)]\s/m);
  });

  test('al più 3 righe di codice, e mai più di 3 righe di fila della soluzione', () => {
    const solution = solutionLines(ex).map(norm).filter((l) => l !== '' && !/^(#|\/\/|\/\*)/.test(l));
    const joined = `\n${solution.join('\n')}\n`;
    for (const h of ex.hints!) {
      for (const block of h.matchAll(/```\w*\n([\s\S]*?)```/g)) expect(nonEmpty(block[1]!).length, h).toBeLessThanOrEqual(3);
      expect((h.match(/```/g) ?? []).length % 2, h).toBe(0);
      const lines = nonEmpty(h);
      for (let i = 0; i + 4 <= lines.length; i++) {
        expect(joined.includes(`\n${lines.slice(i, i + 4).join('\n')}\n`), h).toBe(false);
      }
    }
  });
});

// Durante una simulazione lo scheletro si vede: dice cosa fare, non con quali comandi, opzioni o costrutti.
const GIVEAWAY = {
  scripts: /\b(grep|awk|sed|sort|cut|wc|tee|stat|find|ps|pgrep|pkill|kill|tr|head|basename|BEGIN|END|NR|NF|FS|OFS|RS)\b|\$\d|\$col|\^|(^|\s|\()-[a-zA-Z]{1,2}\b/m,
  program: /\b(while|wait\/notifyAll|pthread_cond_wait|pthread_mutex_lock|dup2|execvp|execlp|execl|waitpid|synchronized|start)\b/,
};

describe.each(exercises.filter((e) => e.kind !== 'monitor'))('scheletro di $id', (ex) => {
  test('i commenti TODO non suggeriscono la soluzione', () => {
    const starter = fs.readdirSync(ex.dir).find((f) => f.startsWith('starter.'))!;
    const comments = fs.readFileSync(path.join(ex.dir, starter), 'utf8').split('\n')
      .flatMap((l) => (ex.kind === 'scripts' ? /^\s*#(?!!)(.*)$/ : /\/\/(.*)$/).exec(l)?.[1] ?? [])
      .join('\n');
    expect(comments).not.toMatch(GIVEAWAY[ex.kind as 'scripts' | 'program']);
  });
});
