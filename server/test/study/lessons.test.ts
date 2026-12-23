import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { CHAPTERS, resumeStep, type ChapterPath, type PathStep } from '@so/shared';
import { extractSections } from '../../../scripts/theory-sections.ts';
import { loadConfig } from '../../src/config.ts';
import { openStore, type ProgressStore } from '../../src/store/db.ts';
import { buildSteps, createLessons, lessonMinutes, StudyError } from '../../src/study/lessons.ts';
import { loadTheoryBank } from '../../src/theory/bank.ts';

const VAULT = loadConfig({}).vaultDir;
const noteOf = (n: number): string => fs.readFileSync(path.join(VAULT, CHAPTERS[n - 1]!.note), 'utf8');
const words = (n: number): string => Array.from({ length: n }, (_, i) => `parola${i}`).join(' ');

describe('buildSteps sulle 13 note reali', () => {
  const bank = loadTheoryBank(path.join(loadConfig({}).contentDir, 'theory'));

  for (const { n, title } of CHAPTERS) {
    test(`${n}. ${title}: nessun testo perso`, () => {
      const note = noteOf(n);
      const steps = buildSteps(note, n);
      // Fuori: titolo e intestazione della nota (fino al primo "---"), riepilogo e autoverifica.
      const body = note.slice(note.indexOf('\n---\n') + 5, note.indexOf("\n## Riepilogo per l'esame"));
      const text = steps.map((s) => `${s.title}\n${s.markdown}`).join('\n');
      const lost = body.split('\n').map((l) => l.trim()).filter((l) => l !== '')
        .filter((l) => !text.includes(l.replace(/^#+\s+([\d.]+\s+)?/, '')));
      expect(lost).toEqual([]);
      // e niente due volte: le righe lunghe sono uniche nella nota
      const long = body.split('\n').filter((l) => l.length > 80);
      const read = steps.flatMap((s) => s.markdown.split('\n')).filter((l) => l.length > 80);
      expect(read).toEqual(long);
    });

    test(`${n}. ${title}: ogni sezione sta in una sola tappa e ogni domanda è raggiungibile`, () => {
      const steps = buildSteps(noteOf(n), n);
      const covered = steps.flatMap((s) => s.sezioni);
      expect(new Set(covered).size).toBe(covered.length);
      expect(covered.filter((s) => s !== 'intro')).toEqual(extractSections(noteOf(n)).map((s) => s.sezione));
      for (const q of bank.byChapter(n)) expect(covered, q.id).toContain(q.sezione);
      for (const s of steps) expect(s.sezioni.at(-1)).toBe(s.sezione);
    });
  }

  test('verifica: la domanda iniziale, a scelta multipla, più al massimo altre 4; con i giri si vedono tutte', () => {
    const store = openStore(':memory:');
    const lessons = createLessons({ vaultDir: VAULT, bank, store });
    const seen = new Set<string>();
    for (let round = 0; round < 3; round++) {
      const { check, pretest } = lessons.lesson(4, '4.1');
      expect(check).toHaveLength(5);
      expect(pretest).toEqual(check[0]);
      expect(pretest?.type).toBe('mcq');
      for (const q of check) {
        seen.add(q.id);
        store.setBox(q.id, { box: 2, lastReview: new Date().toISOString() });
      }
    }
    expect(seen.size).toBe(bank.byChapter(4).filter((q) => q.sezione === '4.1').length);
    store.close();
  });

  test('riepilogo, autoverifica e barra di navigazione restano fuori', () => {
    for (const { n } of CHAPTERS) {
      const text = buildSteps(noteOf(n), n).map((s) => s.markdown).join('\n');
      expect(text).not.toContain('Riepilogo per l');
      expect(text).not.toContain('Autoverifica');
      expect(text).not.toContain('|Indice]]');
      expect(text).not.toContain('**Capitolo PDF:**');
    }
  });

  test('il manuale (man), prima di 12.1, è la tappa intro del capitolo 12', () => {
    const [intro, first] = buildSteps(noteOf(12), 12);
    expect(intro).toMatchObject({ sezione: 'intro', title: 'Introduzione' });
    expect(intro!.markdown).toContain('## Il manuale (`man`)');
    expect(first!.sezione).toBe('12.1');
  });

  test('una sezione vuota si unisce alla successiva', () => {
    const step = buildSteps(noteOf(9), 9).find((s) => s.sezione === '9.2.1');
    expect(step?.sezioni).toEqual(['9.2', '9.2.1']);
    expect(step?.title).toBe('Soluzioni software al problema della mutua esclusione · Algoritmo di Dekker');
  });
});

describe('buildSteps: regole', () => {
  const steps = (md: string) => buildSteps(md, 7).map((s) => s.sezioni);

  test('meno di 40 parole: con la successiva dello stesso ramo, a catena', () => {
    expect(steps(`## 7.1 A\n${words(39)}\n## 7.2 B\n${words(40)}\n## 7.3 C\n${words(40)}`)).toEqual([['7.1', '7.2'], ['7.3']]);
    expect(steps(`## 7.1 A\n### 7.1.1 B\n${words(5)}\n### 7.1.2 C\n${words(50)}`)).toEqual([['7.1', '7.1.1', '7.1.2']]);
  });

  test('l’ultima del ramo non passa a un altro ramo', () => {
    expect(steps(`### 7.1.1 A\n${words(50)}\n### 7.1.2 B\n${words(5)}\n## 7.2 C\n${words(50)}`)).toEqual([['7.1.1'], ['7.1.2'], ['7.2']]);
    expect(steps(`## 7.1 A\n${words(5)}\n## Approfondimenti (non nel PDF)\n${words(50)}`)).toEqual([['7.1'], ['approfondimenti']]);
  });

  test('nella tappa unita i titoli separano le parti', () => {
    const [s] = buildSteps(`## 7.1 Primo\nbreve\n## 7.2 Secondo\n${words(60)}`, 7);
    expect(s!.title).toBe('Primo · Secondo');
    expect(s!.markdown).toBe(`## 7.1 Primo\n\nbreve\n\n## 7.2 Secondo\n\n${words(60)}`);
  });

  test('introduzione: tappa propria se lunga, altrimenti apre la prima tappa', () => {
    const head = '# 07 - T\n\n[[x|←]] | [[y|Indice]]\n\n**Argomenti:** vari\n\n---\n\n';
    expect(steps(`${head}${words(50)}\n## 7.1 A\n${words(50)}`)).toEqual([['intro'], ['7.1']]);
    const [s] = buildSteps(`${head}Poche parole.\n## 7.1 A\n${words(50)}`, 7);
    expect(s).toMatchObject({ sezione: '7.1', sezioni: ['intro', '7.1'], title: 'A' });
    expect(s!.markdown.startsWith('Poche parole.')).toBe(true);
    expect(steps(`${head}## 7.1 A\n${words(50)}`)).toEqual([['7.1']]);
  });

  test('un titolo senza numero in mezzo alla nota resta nella tappa precedente', () => {
    const [s, ...rest] = buildSteps(`## 7.1 A\n${words(50)}\n## Nota a margine\nda non perdere\n## Autoverifica\n1. no`, 7);
    expect(rest).toEqual([]);
    expect(s!.markdown).toContain('## Nota a margine\n\nda non perdere');
    expect(s!.markdown).not.toContain('1. no');
  });

  test('minuti: parole/180 + 0,5 per domanda, per eccesso, almeno 2', () => {
    expect([lessonMinutes(0, 0), lessonMinutes(180, 2), lessonMinutes(181, 2), lessonMinutes(900, 5)]).toEqual([2, 2, 3, 8]);
  });
});

describe('createLessons', () => {
  let vault: string;
  let store: ProgressStore;
  const bank = loadTheoryBank(path.join(import.meta.dirname, '../fixtures/theory'));
  const file = (): string => path.join(vault, CHAPTERS[6]!.note);
  beforeEach(() => {
    vault = fs.mkdtempSync(path.join(os.tmpdir(), 'so-vault-'));
    store = openStore(':memory:');
    fs.mkdirSync(path.dirname(file()), { recursive: true });
    fs.writeFileSync(file(), `## 7.5 Strategia\n### 7.5.3 Belady\n${words(50)}\n## 7.6 Altro\n${words(50)}`);
  });
  afterEach(() => { store.close(); fs.rmSync(vault, { recursive: true, force: true }); });

  test('la nota si rilegge quando cambia', () => {
    const lessons = createLessons({ vaultDir: vault, bank, store });
    expect(lessons.lesson(7, '7.6').title).toBe('Altro');
    fs.writeFileSync(file(), `## 7.6 Titolo nuovo\n${words(50)}`);
    fs.utimesSync(file(), new Date(), new Date(Date.now() + 5000));
    expect(lessons.lesson(7, '7.6').title).toBe('Titolo nuovo');
  });

  test('una nota mancante segnala solo il suo capitolo', () => {
    const paths = createLessons({ vaultDir: vault, bank, store }).paths();
    expect(paths).toHaveLength(13);
    expect(paths[6]).toMatchObject({ chapter: 7, steps: [{ sezione: '7.5.3' }, { sezione: '7.6' }] });
    expect(paths[6]).not.toHaveProperty('problem');
    expect(paths[0]).toMatchObject({ steps: [], problem: expect.stringContaining('01 - Introduzione') });
  });

  test('vault assente: errore spiegato, e i link degli esercizi restano senza titolo', () => {
    const lessons = createLessons({ vaultDir: path.join(vault, 'nope'), bank, store });
    expect(() => lessons.paths()).toThrow(StudyError);
    expect(() => lessons.lesson(7, '7.6')).toThrow(/Cartella delle note non trovata/);
    expect(lessons.links(['7.6'])).toEqual([{ chapter: 7, sezione: '7.6', title: null }]);
  });

  test('sezione rinominata: errore 404 con il numero e il nome della nota', () => {
    const lessons = createLessons({ vaultDir: vault, bank, store });
    try {
      lessons.lesson(7, '7.9');
      expect.unreachable();
    } catch (e) {
      expect(e).toMatchObject({ status: 404, message: expect.stringMatching(/7\.9.*07 - Gestione/s) });
    }
  });

  test('links: titolo della singola sezione, anche se unita ad altre', () => {
    expect(createLessons({ vaultDir: vault, bank, store }).links(['7.5', '7.5.3', '7.8'])).toEqual([
      { chapter: 7, sezione: '7.5', title: 'Strategia' }, { chapter: 7, sezione: '7.5.3', title: 'Belady' },
      { chapter: 7, sezione: '7.8', title: null },
    ]);
  });
});

describe('resumeStep', () => {
  const step = (sezione: string, status: PathStep['status'], at?: string): PathStep =>
    ({ sezione, sezioni: [sezione], title: sezione, minutes: 2, status, questions: 0, practice: 0, ...(at && { at }) });
  const path1 = (...steps: PathStep[]): ChapterPath[] => [{ chapter: 1, title: 'x', steps }];
  const at = (paths: ChapterPath[]) => resumeStep(paths)?.step.sezione;

  test('prima l’ultima iniziata, poi la prima da fare dopo l’ultima fatta, poi la prima da fare', () => {
    expect(at(path1(step('1.1', 'iniziata', '2026-01-01'), step('1.2', 'iniziata', '2026-01-02'), step('1.3', 'fatta', '2026-01-03')))).toBe('1.2');
    expect(at(path1(step('1.1', 'da-fare'), step('1.2', 'fatta', '2026-01-02'), step('1.3', 'da-fare')))).toBe('1.3');
    expect(at(path1(step('1.1', 'da-fare'), step('1.2', 'fatta', '2026-01-02'), step('approfondimenti', 'da-fare')))).toBe('1.1');
    // una lezione solo aperta tempo fa non scavalca quello che si sta studiando adesso
    expect(at(path1(step('1.1', 'fatta', '2026-01-05'), step('1.2', 'da-fare'), step('1.3', 'iniziata', '2026-01-02')))).toBe('1.2');
    expect(at(path1(step('1.1', 'da-fare')))).toBe('1.1');
    expect(at(path1(step('1.1', 'fatta', '2026-01-02')))).toBeUndefined();
  });
});
