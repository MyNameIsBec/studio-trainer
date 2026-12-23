import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { PROMEMORIA_KEYS } from '@so/shared';

const DIR = path.join(import.meta.dirname, '../../../content/promemoria');

const blocks = (key: string): { lang: string; code: string }[] =>
  [...fs.readFileSync(path.join(DIR, `${key}.md`), 'utf8').matchAll(/^```(\w*)\n([\s\S]*?)^```$/gm)]
    .map((m) => ({ lang: m[1]!, code: m[2]! }));

/** Compila ed esegue un frammento in una cartella nuova; lancia se qualcosa va storto. */
function run(lang: string, code: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'so-promemoria-'));
  const sh = (cmd: string, args: string[]): string => execFileSync(cmd, args, { cwd: dir, encoding: 'utf8', timeout: 20_000, stdio: 'pipe' });
  try {
    if (lang === 'bash') {
      fs.writeFileSync(path.join(dir, 's.sh'), code);
      return sh('bash', ['s.sh', 'ciao', '.']);
    }
    if (lang === 'c') {
      fs.writeFileSync(path.join(dir, 'p.c'), code);
      sh('gcc', ['-Wall', '-Werror=implicit-function-declaration', '-pthread', '-o', 'p', 'p.c']);
      return sh('./p', []);
    }
    const name = /public class (\w+)/.exec(code)![1]!;
    fs.writeFileSync(path.join(dir, `${name}.java`), code);
    sh('javac', [`${name}.java`]);
    return sh('java', [name]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

describe.each(PROMEMORIA_KEYS)('promemoria %s', (key) => {
  test('ha un titolo, cita la sezione delle note e sta in una pagina', () => {
    const md = fs.readFileSync(path.join(DIR, `${key}.md`), 'utf8');
    expect(md).toMatch(/^# .+/);
    expect(md).toContain('*Dalle note:');
    expect(md.split('\n').length).toBeLessThanOrEqual(110);
  });

  test('ogni frammento si compila ed esegue', () => {
    const all = blocks(key);
    expect(all.length).toBeGreaterThan(0);
    for (const b of all) expect(() => run(b.lang, b.code), b.code).not.toThrow();
  }, 90_000);
});
