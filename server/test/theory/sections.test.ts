import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { extractAutoverifica, extractSections } from '../../../scripts/theory-sections.ts';

const VAULT = '/home/bec/Documents/AppuntiObsidian/Sistemi Operativi';
const note = (name: string) => readFileSync(`${VAULT}/Teoria/${name}.md`, 'utf8');

test('extractSections sulla nota 13', () => {
  const s = extractSections(note('13 - Scheduling del Processo')).map((x) => x.sezione);
  expect(s).toContain('13.5.2');
  expect(s).toContain('13.5.6');
  expect(s).toContain('approfondimenti');
});

test('extractSections: titoli, testo, sottotitoli non numerati e blocchi di codice', () => {
  const md = [
    '# 07 - Titolo', '', '## 7 Senza punto', 'x',
    '## 7.5 Strategia', 'intro', '```bash', '# 9.9 commento', '## 9.8 finto', '```',
    '### Esempio', 'dentro', '### 7.5.3 Anomalia di Belady', 'testo belady',
    '## Approfondimenti (non nel PDF)', '### Rilascio', 'rilascio', '## Riepilogo', 'fuori',
  ].join('\n');
  const s = extractSections(md);
  expect(s.map((x) => [x.sezione, x.title])).toEqual([
    ['7.5', 'Strategia'], ['7.5.3', 'Anomalia di Belady'], ['approfondimenti', 'Approfondimenti (non nel PDF)'],
  ]);
  expect(s[0]?.text).toContain('dentro');
  expect(s[0]?.text).toContain('## 9.8 finto');
  expect(s[0]?.text).not.toContain('testo belady');
  expect(s[2]?.text).toContain('rilascio');
  expect(s[2]?.text).not.toContain('fuori');
});

test('extractAutoverifica conta 12 voci nella nota 12', () => {
  const items = extractAutoverifica(note('12 - Linux Scripting'));
  expect(items).toHaveLength(12);
  expect(items[0]).toBe('Differenza tra `grep -c` e `grep -n`?');
});
