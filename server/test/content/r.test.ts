import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { loadRExercises } from '../../src/r/module.ts';

/** Solo la forma: che soluzioni ed errori diano l'esito giusto lo verifica `npm run verify:r`, che esegue R. */
const exercises = loadRExercises(path.join(import.meta.dirname, '../../../content/statistica')).map((e) => ({ ...e, id: e.data.id }));

test('ci sono esercizi', () => expect(exercises.length).toBeGreaterThan(0));

// Un id scritto male non darebbe errore: la domanda non comparirebbe sotto nessun esercizio.
test('ogni domanda di interpretazione cita un esercizio che c’è', () => {
  const dir = path.join(import.meta.dirname, '../../../content/statistica/theory');
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')) : [];
  const ids = new Set(exercises.map((e) => e.id));
  for (const f of files) {
    const { questions } = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as { questions: { id: string; exercise?: string }[] };
    for (const q of questions) if (q.exercise !== undefined) expect([...ids], `${f} ${q.id}`).toContain(q.exercise);
  }
});

describe.each(exercises)('$id', ({ dir, data }) => {
  const read = (f: string) => fs.readFileSync(path.join(dir, f), 'utf8');

  test('id, cartella e prova', () => {
    expect(data.id).toBe(path.basename(dir));
    expect(data.id).toMatch(new RegExp(`^2026-\\d\\d-\\d\\d-e${data.slot.slice(1)}$`));
    expect(data.chapter).toBeLessThanOrEqual(5);
  });

  test('la traccia nomina ogni oggetto da creare; lo starter non ne crea', () => {
    const trace = read('trace.md');
    for (const c of data.checks) {
      expect(trace).toContain(`\`${c.object}\``);
      expect(read('starter.R')).not.toMatch(new RegExp(`^\\s*${c.object.replaceAll('.', '\\.')}\\s*(<-|=)`, 'm'));
    }
  });

  test('la traccia nomina le funzioni vietate', () => {
    for (const f of data.forbidden ?? []) expect(read('trace.md')).toContain(`\`${f}\``);
  });

  test('niente massima verosimiglianza', () => {
    for (const text of [read('trace.md'), read('commento.md'), JSON.stringify(data)]) expect(text).not.toMatch(/verosimiglianza/i);
  });

  test('suggerimenti distinti, che non iniziano come un elenco numerato', () => {
    expect(new Set(data.hints).size).toBe(3);
    for (const h of data.hints) expect(h).not.toMatch(/^\s*\d+[.)]\s/m);
  });
});
