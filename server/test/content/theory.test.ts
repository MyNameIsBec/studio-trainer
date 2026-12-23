/** La banca di teoria vera (content/theory) contro le note del vault. */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { CHAPTERS, chapterTitle, EXAM_TOPICS, LAB_CHAPTER, LAB_NOTE } from '@so/shared';
import { extractAutoverifica, extractSections } from '../../../scripts/theory-sections.ts';
import { loadConfig } from '../../src/config.ts';
import { loadMonitorExercises } from '../../src/monitor/module.ts';
import { buildLabSteps } from '../../src/study/lessons.ts';
import { loadTheoryBank, TheoryFileSchema } from '../../src/theory/bank.ts';

const { contentDir, vaultDir } = loadConfig({});
const theoryDir = path.join(contentDir, 'theory');
const bank = loadTheoryBank(theoryDir);
const read = (note: string): string => fs.readFileSync(path.join(vaultDir, note), 'utf8');
const pad = (n: number): string => String(n).padStart(2, '0');
const monitorIds = loadMonitorExercises(path.join(contentDir, 'monitor')).map(({ ex }) => ex.id);
const labSections = buildLabSteps(read(LAB_NOTE)).flatMap((s) => s.sezioni);

describe.each(CHAPTERS.map((c) => c.n))('capitolo %i', (n) => {
  const file = TheoryFileSchema.parse(JSON.parse(fs.readFileSync(path.join(theoryDir, `cap${pad(n)}.json`), 'utf8')));
  const note = read(CHAPTERS[n - 1]!.note);
  const sections = extractSections(note).map((s) => s.sezione);
  const own = file.questions.filter((q) => !q.monitor);
  // Le domande sul laboratorio non contano per le soglie del capitolo.
  const theory = own.filter((q) => !q.sezione.startsWith('lab.'));

  test('chapter, title e note coerenti con CHAPTERS', () => {
    expect(file).toMatchObject({ chapter: n, title: chapterTitle(n), note: CHAPTERS[n - 1]!.note });
  });
  test('≥ 15 domande, ≤ 30% vero/falso', () => {
    expect(theory.length).toBeGreaterThanOrEqual(15);
    expect(own.filter((q) => q.type === 'tf').length).toBeLessThanOrEqual(own.length * 0.3);
  });
  test('sezioni esistenti nella nota', () => {
    const known = new Set([...sections, ...(n === LAB_CHAPTER ? labSections : [])]);
    for (const q of file.questions) expect(known.has(q.sezione), `${q.id}: ${q.sezione}`).toBe(true);
  });
  test('≥ 6 da Autoverifica, se la nota ne ha', () => {
    if (extractAutoverifica(note).length === 0) return;
    expect(theory.filter((q) => q.origine === 'autoverifica').length).toBeGreaterThanOrEqual(6);
  });
  test('copertura ≥ 70% delle sezioni numerate', () => {
    const numbered = [...new Set(sections.filter((s) => /^\d+(\.\d+)*$/.test(s)))];
    const covered = numbered.filter((s) => theory.some((q) => q.sezione === s));
    expect(covered.length / numbered.length, `scoperte: ${numbered.filter((s) => !covered.includes(s)).join(', ')}`).toBeGreaterThanOrEqual(0.7);
  });
});

test('ogni lezione di laboratorio ha almeno 2 domande', () => {
  expect(labSections).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `lab.${n}`));
  for (const s of labSections) expect(bank.byChapter(LAB_CHAPTER).filter((q) => q.sezione === s).length, s).toBeGreaterThanOrEqual(2);
});

test('id unici in tutta la banca', () => {
  const ids = fs.readdirSync(theoryDir).filter((f) => f.endsWith('.json'))
    .flatMap((f) => (JSON.parse(fs.readFileSync(path.join(theoryDir, f), 'utf8')) as { questions: { id: string }[] }).questions.map((q) => q.id));
  expect(new Set(ids).size).toBe(ids.length);
});

test.each(EXAM_TOPICS.filter((t) => !t.extra))('argomento d\'esame $id: ≥ 8 mcq nel suo capitolo', ({ id, chapter }) => {
  expect(bank.byTopic(id).filter((q) => q.type === 'mcq' && q.chapter === chapter).length).toBeGreaterThanOrEqual(8);
});

test('domande di coda: 2–3 mcq per ognuno dei 13 monitor, solo nel cap. 10', () => {
  expect(monitorIds).toHaveLength(13);
  for (const m of monitorIds) {
    const qs = bank.byMonitor(m);
    expect(qs.length, m).toBeGreaterThanOrEqual(2);
    expect(qs.length, m).toBeLessThanOrEqual(3);
    expect(qs.every((q) => q.chapter === 10 && q.type === 'mcq'), m).toBe(true);
  }
  // Un id scritto male non comparirebbe in nessuna prova.
  const cap10 = JSON.parse(fs.readFileSync(path.join(theoryDir, 'cap10.json'), 'utf8')) as { questions: { id: string; monitor?: string }[] };
  for (const q of cap10.questions) if (q.monitor) expect(monitorIds, q.id).toContain(q.monitor);
});

test('extra: ≥ 8 mcq per hard-soft-link e per inode, tutte marcate', () => {
  const xs = bank.byExtra('extra');
  for (const t of ['hard-soft-link', 'inode']) expect(xs.filter((q) => q.topic === t && q.type === 'mcq').length, t).toBeGreaterThanOrEqual(8);
  for (const q of xs) {
    expect(q.extra).toBe(true);
    expect(q.sezione).toBe('extra');
    expect(q.spiegazione.startsWith('Extra (non nel PDF).'), q.id).toBe(true);
  }
});

test('cap13 ha ≥ 3 domande dalla simulazione', () => {
  expect(bank.byChapter(13).filter((q) => q.origine === 'simulazione').length).toBeGreaterThanOrEqual(3);
});
