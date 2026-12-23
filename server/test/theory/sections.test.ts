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
    '# 07 - Titolo', '', '## 7 Capitolo', 'x', '### Senza numero', 'y', '### 7 non di livello 2',
    '## 7.5 Strategia', 'intro', '```bash', '# 9.9 commento', '## 9.8 finto', '```',
    '### Esempio', 'dentro', '### 7.5.3 Anomalia di Belady', 'testo belady',
    '## Approfondimenti (non nel PDF)', '### Rilascio', 'rilascio', '## Riepilogo', 'fuori',
  ].join('\n');
  const s = extractSections(md);
  expect(s.map((x) => [x.sezione, x.title])).toEqual([
    ['7', 'Capitolo'], ['7.5', 'Strategia'], ['7.5.3', 'Anomalia di Belady'], ['approfondimenti', 'Approfondimenti (non nel PDF)'],
  ]);
  expect(s[1]?.text).toContain('dentro');
  expect(s[1]?.text).toContain('## 9.8 finto');
  expect(s[1]?.text).not.toContain('testo belady');
  expect(s[3]?.text).toContain('rilascio');
  expect(s[3]?.text).not.toContain('fuori');
});

test('extractAutoverifica conta 12 voci nella nota 12', () => {
  const items = extractAutoverifica(note('12 - Linux Scripting'));
  expect(items).toHaveLength(12);
  expect(items[0]).toBe('Differenza tra `grep -c` e `grep -n`?');
});

test('il titolo di capitolo delle note 03 e 04 è la sezione "3" / "4", fino al successivo "## "', () => {
  const three = extractSections(note('03 - Processi')).find((s) => s.sezione === '3');
  expect(three?.title).toBe('Processi');
  expect(three?.text).toContain('### Layout di memoria di un processo');
  expect(three?.text).not.toContain('Ciclo di vita');
  const four = extractSections(note('04 - Thread')).find((s) => s.sezione === '4');
  expect(four?.title).toBe('Thread');
  expect(four?.text).toContain('### Processo vs thread');
  expect(four?.text).not.toContain('## 4.1');
});

test('le note senza titolo di capitolo numerato non cambiano', () => {
  for (const n of ['01 - Introduzione ai Sistemi Operativi', '08 - Linux', '09 - Esecuzione Concorrente Asincrona',
    '10 - Deadlock e Posticipazione Indefinita', '11 - Programmazione Concorrente', '12 - Linux Scripting', '13 - Scheduling del Processo'])
    expect(extractSections(note(n)).filter((s) => /^\d+$/.test(s.sezione)), n).toEqual([]);
});
