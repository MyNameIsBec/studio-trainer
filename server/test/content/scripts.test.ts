import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { createExecutor } from '../../src/runner/executor.ts';
import { detectSandbox } from '../../src/runner/sandbox.ts';
import { createScriptModule, ScriptExerciseSchema } from '../../src/script/module.ts';

const CONTENT = path.join(import.meta.dirname, '../../../content');
const SCRIPTS = path.join(CONTENT, 'scripts');
const caps = await detectSandbox();
const executor = createExecutor(caps);
const mod = createScriptModule(CONTENT, executor);
const all = mod.list();
const ERRATA = fs.existsSync(path.join(CONTENT, 'ERRATA.md')) ? fs.readFileSync(path.join(CONTENT, 'ERRATA.md'), 'utf8') : '';

const exDir = (id: string): string => path.join(SCRIPTS, id);
const exerciseOf = (id: string) => ScriptExerciseSchema.parse(JSON.parse(fs.readFileSync(path.join(exDir(id), 'exercise.json'), 'utf8')));
const casesOf = (id: string) => exerciseOf(id).cases;
const errataOf = (id: string) => exerciseOf(id).errata;
const solutionOf = (id: string) => fs.readFileSync(path.join(exDir(id), 'solution.sh'), 'utf8');
const starterOf = (id: string) => fs.readFileSync(path.join(exDir(id), 'starter.sh'), 'utf8');
const needsBwrap = (id: string): boolean => casesOf(id).some((c) => c.setup?.processes);

function walkDirs(dir: string): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { const p = path.join(dir, e.name); out.push(p, ...walkDirs(p)); }
  }
  return out;
}

const FAMILY: Record<string, string> = {};
for (const n of ['01', '02', '03', '04', '05', '06']) FAMILY[n] = 'bash';
for (const n of ['07', '08', '09', '10']) FAMILY[n] = 'grep';
for (const n of ['11', '12', '13', '14', '15', '16', '17', '18', '19']) FAMILY[n] = 'awk';
for (const n of ['20', '21', '22', '23', '24', '25']) FAMILY[n] = 'bash';

describe('catalogo', () => {
  test('almeno 25 esercizi script, id unici', () => {
    expect(all.length).toBeGreaterThanOrEqual(25);
    expect(new Set(all.map((e) => e.id)).size).toBe(all.length);
  });
  test('6 script d\'esame con campo exam (s20–s25)', () => {
    const exam = all.filter((e) => e.exam);
    expect(exam.length).toBeGreaterThanOrEqual(6);
    expect(exam.map((e) => e.id).sort()).toEqual(all.map((e) => e.id).filter((id) => /^s2[0-5]-/.test(id)).sort());
  });
  test('capitolo 12 e famiglia attesa per id', () => {
    for (const e of all) {
      expect(e.chapter).toBe(12);
      expect(e.family, e.id).toBe(FAMILY[e.id.slice(1, 3)]);
    }
  });
  test('ids s01..s25 tutti presenti', () => {
    for (let i = 1; i <= 25; i++) expect(all.some((e) => e.id.startsWith(`s${String(i).padStart(2, '0')}-`)), `s${i}`).toBe(true);
  });
  test('s23 e s24 usano processi finti (bwrap) e s24 controlla i processi', () => {
    expect(casesOf('s23-pid-processi').some((c) => (c.setup?.processes?.length ?? 0) > 0)).toBe(true);
    expect(casesOf('s24-termina-programma').some((c) => c.expect.processes?.gone?.includes('firefox') && c.expect.processes.running?.includes('firefox-bin'))).toBe(true);
  });
  test('ERRATA.md: ogni voce ha un esercizio e il formato richiesto', () => {
    const ids = new Set(all.map((e) => e.id));
    const heads = [...ERRATA.matchAll(/^## (s\d\d-[a-z0-9-]+) — (.+?) § (.+)$/gm)];
    expect(heads.length).toBeGreaterThan(0);
    for (const h of heads) expect(ids.has(h[1]!), h[1]).toBe(true);
    const sections = ERRATA.split(/^## /m).slice(1).filter((x) => /^s\d\d-/.test(x)); // le voci dei programmi (f/t/j) sono verificate in program.test.ts
    expect(heads.length, 'intestazione malformata (formato `## id — nota § sezione`)').toBe(sections.length);
    for (const s of sections) {
      expect(s, s.slice(0, 30)).toContain('- **Nelle note:**');
      expect(s).toContain('- **Corretto in content/:**');
      expect(s).toContain('- **Motivo:**');
    }
  });
  test('nessuna cartella di fixture vuota (git non la traccia: serve un .keep)', () => {
    for (const id of all.map((e) => e.id)) {
      const fx = path.join(exDir(id), 'fixtures');
      if (!fs.existsSync(fx)) continue;
      for (const d of walkDirs(fx)) expect(fs.readdirSync(d).length, d).toBeGreaterThan(0);
    }
  });
  test('s22 e s25: le directory da escludere esistono dopo il caricamento', () => {
    expect(fs.statSync(path.join(exDir('s22-estensioni'), 'fixtures/base/proj/x.txt')).isDirectory()).toBe(true);
    expect(fs.statSync(path.join(exDir('s25-permessi'), 'fixtures/base/folder/sub')).isDirectory()).toBe(true);
  });
  test('senza bwrap gli esercizi con processi finti danno error senza eseguire nulla', async () => {
    const noBwrap = createScriptModule(CONTENT, createExecutor({ ...caps, bwrap: false }));
    for (const id of ['s23-pid-processi', 's24-termina-programma']) {
      const r = await noBwrap.grade(id, solutionOf(id));
      expect(r.outcome, id).toBe('error');
      expect(r.checks.every((c) => !c.passed)).toBe(true);
    }
  });
});

describe.each(all.map((e) => e.id))('%s', { timeout: 120_000 }, (id) => {
  const run = !needsBwrap(id) || caps.bwrap;
  test('file di contenuto presenti e fixture esistenti', () => {
    const ex = exerciseOf(id);
    for (const f of ['trace.md', 'starter.sh', 'solution.sh']) expect(fs.statSync(path.join(exDir(id), f)).size, f).toBeGreaterThan(0);
    expect(starterOf(id).startsWith('#!/bin/bash')).toBe(true);
    expect(solutionOf(id).startsWith('#!/bin/bash')).toBe(true);
    expect(ex.originalTrace.length).toBeGreaterThan(20);
    expect(ex.source.note.startsWith('Sistemi Operativi/')).toBe(true);
    for (const c of ex.cases) {
      if (c.fixture !== undefined) expect(fs.statSync(path.join(exDir(id), 'fixtures', c.fixture)).isDirectory(), c.name).toBe(true);
    }
  });
  test('la traccia è riscritta: invocazione e LC_ALL dichiarati', () => {
    const t = fs.readFileSync(path.join(exDir(id), 'trace.md'), 'utf8');
    expect(t).toContain('LC_ALL=C.UTF-8');
    expect(t).toMatch(/script\.sh|termina\.sh/);
  });
  test.skipIf(!run)('la soluzione modello passa tutti i casi', async () => {
    const r = await mod.grade(id, solutionOf(id));
    expect(r.checks.filter((c) => !c.passed)).toEqual([]);
    expect(r.outcome).toBe('pass');
  });
  test.skipIf(!run)('lo starter fallisce almeno un caso', async () => {
    expect((await mod.grade(id, starterOf(id))).outcome).toBe('fail');
  });
  test('ha un caso di successo non banale, validazione e argomenti errati', () => {
    const cs = casesOf(id);
    expect(cs.some((c) => c.expect.exit === 0)).toBe(true);
    expect(cs.some((c) => c.expect.exit === 'nonzero' && c.expect.message === true)).toBe(true);
    expect(cs.some((c) => c.expect.exit === 'nonzero' && /argomenti/i.test(c.name))).toBe(true);
  });
  test('validazione: solo exit≠0 e presenza del messaggio, mai il testo', () => {
    for (const c of casesOf(id).filter((k) => k.expect.exit === 'nonzero')) {
      expect(c.expect.message, c.name).toBe(true);
      expect(Object.keys(c.expect).sort(), c.name).toEqual(['exit', 'message']);
    }
  });
  test('ogni errata dell\'esercizio è in content/ERRATA.md', () => {
    const errata = errataOf(id);
    const entries = ERRATA.split(/^## /m).filter((sec) => sec.startsWith(`${id} —`)).length;
    expect(entries, `voci in ERRATA.md per ${id}`).toBe(errata.length);
  });
});
