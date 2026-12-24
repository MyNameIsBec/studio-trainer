import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { CHAPTERS, LAB_CHAPTER, LAB_NOTE, nextStep, resumeStep, parseStudyRef, type ChapterPath, type ExerciseSummary, type PathStep } from '@so/shared';
import { extractSections } from '../../../scripts/theory-sections.ts';
import { loadConfig } from '../../src/config.ts';
import { openStore, type ProgressStore } from '../../src/store/db.ts';
import { MONITOR_ORDER } from '../../src/study/monitor-order.ts';
import { buildLabSteps, buildSteps, createLessons, lessonMinutes, StudyError } from '../../src/study/lessons.ts';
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
      const lab = n === LAB_CHAPTER ? buildLabSteps(fs.readFileSync(path.join(VAULT, LAB_NOTE), 'utf8')).flatMap((s) => s.sezioni) : [];
      for (const q of bank.byChapter(n)) expect([...covered, ...lab], q.id).toContain(q.sezione);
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

describe('laboratorio: la nota sui processi in C fa parte del capitolo 3', () => {
  const note = fs.readFileSync(path.join(VAULT, LAB_NOTE), 'utf8');

  test('sezioni 1–9 come lab.N, senza riepilogo e autoverifica, nessun testo perso', () => {
    const steps = buildLabSteps(note);
    expect(steps.flatMap((s) => s.sezioni)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `lab.${n}`));
    const body = note.slice(note.indexOf('\n---\n') + 5, note.indexOf('\n## 10. '));
    const text = steps.map((s) => `${s.title}\n${s.markdown}`).join('\n');
    const lost = body.split('\n').map((l) => l.trim()).filter((l) => l !== '' && !l.startsWith('## ')).filter((l) => !text.includes(l.replace(/^#+\s+/, '')));
    expect(lost).toEqual([]);
    expect(text).not.toContain('Autoverifica');
    expect(steps.find((s) => s.sezioni.includes('lab.3'))!.title).toContain('fork()');
    expect(steps.map((s) => s.title).join()).not.toContain('`'); // il titolo è testo semplice
  });

  test('stessa regola delle sezioni corte, con i titoli in testa', () => {
    const [s] = buildLabSteps(`# T\n\n---\n\n## 1. Primo\nbreve\n## 2. \`fork()\`\n${words(60)}\n## 11. Autoverifica\n1. no`);
    expect(s).toMatchObject({ chapter: 3, sezione: 'lab.2', sezioni: ['lab.1', 'lab.2'], title: 'Primo · fork()' });
    expect(s!.markdown).toBe(`## 1. Primo\n\nbreve\n\n## 2. \`fork()\`\n\n${words(60)}`);
  });
});

describe('percorso sui contenuti reali', () => {
  const { contentDir } = loadConfig({});
  const bank = loadTheoryBank(path.join(contentDir, 'theory'));
  const exercises: ExerciseSummary[] = ([['scripts', 'script'], ['program', 'program'], ['monitor', 'monitor']] as const).flatMap(([dir, kind]) =>
    fs.readdirSync(path.join(contentDir, dir)).filter((d) => fs.existsSync(path.join(contentDir, dir, d, 'exercise.json'))).sort()
      .map((d) => ({ ...(JSON.parse(fs.readFileSync(path.join(contentDir, dir, d, 'exercise.json'), 'utf8')) as ExerciseSummary), kind })));
  let store: ProgressStore;
  beforeEach(() => { store = openStore(':memory:'); });
  afterEach(() => store.close());
  const create = () => createLessons({ vaultDir: VAULT, bank, store, exercises: () => exercises });

  test('un esercizio si propone solo quando tutte le sue sezioni sono già state lette, e una volta sola', () => {
    const lessons = create();
    const read = new Set<string>();
    const offered: string[] = [];
    for (const { chapter, steps } of lessons.paths()) {
      for (const s of steps) {
        s.sezioni.forEach((x) => read.add(`${chapter}/${x}`));
        for (const it of lessons.lesson(chapter, s.sezione).practice) {
          const missing = it.study!.map((r) => parseStudyRef(r)!).filter((r) => !read.has(`${r.chapter}/${r.sezione}`));
          expect(missing.length === 0, `${it.id} in ${chapter}/${s.sezione}`).toBe(it.after === null);
          if (it.after === null) offered.push(it.id);
        }
      }
    }
    expect(offered.sort()).toEqual(exercises.filter((e) => e.study).map((e) => e.id).sort());
  });

  test('monitor: l’ordine esplicito li elenca tutti: tre semplici, poi quelli d’esame entro il decimo posto', () => {
    const monitors = exercises.filter((e) => e.kind === 'monitor');
    expect([...MONITOR_ORDER].sort()).toEqual(monitors.map((e) => e.id).sort());
    const exam = MONITOR_ORDER.map((id) => monitors.find((e) => e.id === id)!.exam !== undefined);
    expect(exam.slice(0, 4)).toEqual([false, false, false, true]);
    expect(exam.slice(10)).toEqual([false, false, false]);
  });

  test('monitor: ogni tappa segue l’ordine esplicito, e al paragrafo 11.2 il primo è uno semplice', () => {
    const lessons = create();
    const lists = lessons.paths().flatMap((p) => p.steps.map((s) => lessons.lesson(p.chapter, s.sezione).practice.filter((x) => x.kind === 'monitor')));
    const offered = lists.filter((l) => l.length > 0);
    expect(offered.length).toBeGreaterThan(0);
    expect(lessons.lesson(11, '11.2').practice.find((x) => x.kind === 'monitor')?.id).toBe('m04-biblioteca');
    for (const list of offered) {
      // Prima gli esercizi pronti, poi quelli che aspettano altre sezioni: l'ordine vale dentro ogni gruppo.
      for (const group of [list.filter((x) => x.after === null), list.filter((x) => x.after !== null)]) {
        expect(group.map((x) => x.id)).toEqual(MONITOR_ORDER.filter((id) => group.some((x) => x.id === id)));
      }
    }
  });

  test('approfondimenti obbligatori solo dove un esercizio li usa', () => {
    const steps = create().paths().flatMap((p) => p.steps.map((s) => ({ ...s, chapter: p.chapter })));
    const required = steps.filter((s) => s.sezione === 'approfondimenti' && !s.optional);
    expect(required.map((s) => s.chapter)).toEqual([4, 12]);
    for (const s of required) expect(s.title).toBe('Approfondimenti');
    expect(steps.filter((s) => s.optional).every((s) => s.sezione === 'approfondimenti')).toBe(true);
  });

  test('capitolo 12: gli approfondimenti (test, if, for) vengono dopo grep e prima di AWK', () => {
    expect(create().paths()[11]!.steps.map((s) => s.sezione).slice(-3)).toEqual(['12.5', 'approfondimenti', '12.6']);
  });

  test('capitolo 3: il laboratorio segue 3.5 e gli esercizi sui processi stanno lì', () => {
    const lessons = create();
    const ids = lessons.paths()[2]!.steps.flatMap((s) => s.sezioni);
    expect(ids.slice(ids.indexOf('3.5'))).toEqual(['3.5', ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `lab.${n}`)]);
    const ready = (sezione: string) => lessons.lesson(3, sezione).practice.filter((p) => p.after === null).map((p) => p.id);
    expect(ready('lab.5')).toEqual(['f04-exit-status']);
    expect(ready('lab.8')).toHaveLength(8);
    const step = lessons.lesson(3, 'lab.8');
    expect(step).toMatchObject({ optional: false });
    // La tappa unisce le sezioni brevi (lab.7 e lab.8): le domande sono di quelle.
    expect(step.pretest).not.toBeNull();
    expect(step.check.length).toBeGreaterThanOrEqual(2);
    for (const q of [step.pretest!, ...step.check]) expect(step.sezioni).toContain(q.sezione);
    expect(step.link).toContain('Laboratorio');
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

  test('laboratorio non leggibile: il capitolo 3 resta, e si dice che cosa manca', () => {
    fs.writeFileSync(path.join(vault, CHAPTERS[2]!.note), `## 3.5 Chiamate\n${words(50)}`);
    const lessons = createLessons({ vaultDir: vault, bank, store });
    expect(lessons.paths()[2]).toMatchObject({ steps: [{ sezione: '3.5' }], problem: expect.stringContaining('Programmazione dei Processi in C') });
    expect(() => lessons.lesson(3, 'lab.3')).toThrow(/Nota non leggibile.*Programmazione dei Processi in C/);
    fs.mkdirSync(path.dirname(path.join(vault, LAB_NOTE)), { recursive: true });
    fs.writeFileSync(path.join(vault, LAB_NOTE), `## 1. Uno\n${words(50)}`);
    expect(lessons.paths()[2]!.steps.map((s) => s.sezione)).toEqual(['3.5', 'lab.1']);
    expect(lessons.links(['lab.1'])).toEqual([{ chapter: 3, sezione: 'lab.1', title: 'Uno' }]);
  });

  test('quando la banca avrà domande sul laboratorio, la tappa le propone', () => {
    fs.writeFileSync(path.join(vault, CHAPTERS[2]!.note), `## 3.5 Chiamate\n${words(50)}`);
    fs.mkdirSync(path.dirname(path.join(vault, LAB_NOTE)), { recursive: true });
    fs.writeFileSync(path.join(vault, LAB_NOTE), `## 7. File\nbreve\n## 8. Pipe\n${words(50)}`);
    const q = { ...bank.byChapter(7).find((x) => x.type === 'mcq')!, id: 'c03-q999', sezione: 'lab.8' };
    const withLab = { ...bank, byChapter: (n: number) => (n === 3 ? [q] : []) };
    const step = createLessons({ vaultDir: vault, bank: withLab, store }).lesson(3, 'lab.7');
    expect(step.pretest?.id).toBe('c03-q999');
    expect(step.check.map((x) => x.sezione)).toEqual(['lab.8']);
  });

  test('un errore nel costruire le tappe non diventa "nota non leggibile"', () => {
    const broken = { ...bank, byChapter: () => { throw new TypeError('difetto nel codice'); } };
    expect(() => createLessons({ vaultDir: vault, bank: broken, store }).lesson(7, '7.6')).toThrow('difetto nel codice');
  });

  test('links: titolo della singola sezione, anche se unita ad altre', () => {
    expect(createLessons({ vaultDir: vault, bank, store }).links(['7.5', '7.5.3', '7.8'])).toEqual([
      { chapter: 7, sezione: '7.5', title: 'Strategia' }, { chapter: 7, sezione: '7.5.3', title: 'Belady' },
      { chapter: 7, sezione: '7.8', title: null },
    ]);
  });
});

describe('resumeStep e nextStep', () => {
  const step = (sezione: string, status: PathStep['status'], at?: string, optional = false): PathStep =>
    ({ sezione, sezioni: [sezione], title: sezione, minutes: 2, status, optional, questions: 0, practice: 0, ...(at && { at }) });
  const path1 = (...steps: PathStep[]): ChapterPath[] => [{ chapter: 1, title: 'x', steps }];
  const at = (paths: ChapterPath[]) => resumeStep(paths)?.step.sezione;

  test('la prima obbligatoria non finita dopo l’ultima completata, poi la prima rimasta indietro', () => {
    expect(at(path1(step('1.1', 'da-fare'), step('1.2', 'fatta', '2026-01-02'), step('1.3', 'da-fare')))).toBe('1.3');
    expect(at(path1(step('1.1', 'fatta', '2026-01-01'), step('1.2', 'iniziata', '2026-01-02')))).toBe('1.2');
    expect(at(path1(step('1.1', 'da-fare'), step('1.2', 'fatta', '2026-01-02'), step('approfondimenti', 'da-fare', undefined, true)))).toBe('1.1');
    expect(at(path1(step('1.1', 'fatta', '2026-01-02')))).toBeUndefined();
  });

  test('una lezione solo aperta (da "Ti serve") non sposta il percorso, nemmeno se è la più recente', () => {
    expect(at(path1(step('1.1', 'fatta', '2026-01-01'), step('1.2', 'da-fare'), step('1.3', 'iniziata', '2026-01-09')))).toBe('1.2');
    expect(at(path1(step('1.1', 'da-fare'), step('1.2', 'iniziata', '2026-01-09')))).toBe('1.1');
  });

  test('gli approfondimenti obbligatori si propongono', () => {
    expect(at(path1(step('1.1', 'fatta', '2026-01-01'), step('approfondimenti', 'da-fare'), step('1.2', 'da-fare')))).toBe('approfondimenti');
  });

  test('nextStep: la prossima da finire dopo una tappa, anche nel capitolo dopo', () => {
    const paths: ChapterPath[] = [
      { chapter: 3, title: 'a', steps: [step('3.5', 'fatta', '1'), step('lab.1', 'fatta', '2'), step('approfondimenti', 'da-fare', undefined, true)] },
      { chapter: 4, title: 'b', steps: [step('4', 'da-fare')] },
    ];
    expect(nextStep(paths, 3, 'lab.1')).toMatchObject({ chapter: 4, step: { sezione: '4' } });
    expect(nextStep(paths, 4, '4')).toBeNull();
    expect(nextStep(paths, 9, 'boh')).toBeNull();
  });
});
