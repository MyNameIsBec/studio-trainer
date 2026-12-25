import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { CalcExercise } from '@so/shared';
import { createCalcModule } from '../../src/calc/module.ts';
import { registerCalcRoutes } from '../../src/calc/routes.ts';
import { openStore, type ProgressStore } from '../../src/store/db.ts';

const withLaw: CalcExercise = {
  id: 'forza', title: 'Una forza', chapter: 2, study: ['2.2'], source: { note: 'Nota segreta', section: 'Esercizio 1' },
  law: { question: 'Quale legge?', options: ['Coulomb', 'Gauss'], correct: 0, why: ['perché sì', 'perché no'] },
  instance: (seed) => ({
    text: `Dati ${seed}`,
    parts: [
      { id: 'f', label: 'Forza', value: 777 + seed, unit: 'mN', wrong: [{ value: 31.4, message: 'errore tipico' }] },
      { id: 'p', label: 'Quota', value: 0.25, unit: '' },
    ],
    steps: ['passaggio segreto'],
  }),
};
const noLaw: CalcExercise = { ...withLaw, id: 'senza', law: undefined };

let app: FastifyInstance;
let store: ProgressStore;
beforeEach(() => {
  store = openStore(':memory:');
  app = Fastify();
  registerCalcRoutes(app, { module: createCalcModule([withLaw, noLaw]), store, prefix: '/api/fisica' });
});
afterEach(async () => { await app.close(); store.close(); });

const get = (url: string) => app.inject({ method: 'GET', url: `/api/fisica/calc${url}` });
const check = (id: string, payload: object) => app.inject({ method: 'POST', url: `/api/fisica/calc/${id}/check`, payload });
const right = { f: '777 mN', p: '25%' };

test('elenco: solo ciò che serve a scegliere', async () => {
  expect((await get('')).json()).toEqual([
    { id: 'forza', title: 'Una forza', chapter: 2, study: ['2.2'] }, { id: 'senza', title: 'Una forza', chapter: 2, study: ['2.2'] },
  ]);
});

test('elenco: il segno di quelli superati almeno una volta, non dei soli provati', async () => {
  const passed = async () => ((await get('')).json() as { id: string; passed?: true }[]).filter((e) => e.passed).map((e) => e.id);
  await check('senza', { seed: 0, answers: { f: '1 mN', p: '25%' } });
  expect(await passed()).toEqual([]);
  await check('forza', { seed: 0, law: 0, answers: right });
  await check('forza', { seed: 0, law: 1, answers: right });
  expect(await passed()).toEqual(['forza']);
});

test('la vista non contiene valori, unità, legge giusta, passaggi, fonte', async () => {
  const r = await get('/forza');
  expect(r.json()).toEqual({
    id: 'forza', title: 'Una forza', chapter: 2, study: ['2.2'], seed: 0, text: 'Dati 0',
    parts: [{ id: 'f', label: 'Forza', needsUnit: true }, { id: 'p', label: 'Quota', needsUnit: false }],
    law: { question: 'Quale legge?', options: ['Coulomb', 'Gauss'] },
  });
  expect((await get('/forza?seed=5')).json()).toMatchObject({ seed: 5, text: 'Dati 5' });
  expect((await get('/senza')).json()).not.toHaveProperty('law');
});

test('indirizzi e semi non validi', async () => {
  expect((await get('/boh')).statusCode).toBe(404);
  expect((await check('boh', { seed: 0, answers: {} })).statusCode).toBe(404);
  for (const seed of ['-1', '1.5', 'x', '1e30']) expect((await get(`/forza?seed=${seed}`)).statusCode, seed).toBe(400);
  expect((await check('forza', { answers: right })).statusCode).toBe(400);
  expect((await check('forza', { seed: 0, answers: { f: 3 } })).statusCode).toBe(400);
  expect((await check('senza', { seed: 0 })).statusCode).toBe(400);
  expect(store.listAttempts()).toEqual([]);
});

describe('correzione', () => {
  test('solo la legge: spiega e non registra', async () => {
    expect((await check('forza', { seed: 0, law: 1 })).json()).toEqual({
      status: 'legge', law: { ok: false, correct: 0, chosenWhy: 'perché no', correctWhy: 'perché sì' },
    });
    expect(store.listAttempts()).toEqual([]);
  });

  test('tutto giusto: tentativo superato, con passaggi e fonte', async () => {
    const r = (await check('forza', { seed: 0, law: 0, answers: right, durationMs: 1200 })).json();
    expect(r).toMatchObject({ status: 'corretta', passed: true, law: { ok: true }, steps: ['passaggio segreto'], source: withLaw.source });
    expect(r.parts).toEqual([
      { id: 'f', ok: true, message: 'Giusto.', expected: '777 mN' }, { id: 'p', ok: true, message: 'Giusto.', expected: '0,250' },
    ]);
    expect(store.listAttempts()).toMatchObject([
      { kind: 'numeric', exerciseId: 'calc:forza', chapter: 2, outcome: 'pass', durationMs: 1200, simulationId: null },
    ]);
  });

  test('legge sbagliata o mai scelta: risultati giusti, non superato', async () => {
    expect((await check('forza', { seed: 0, law: 1, answers: right })).json()).toMatchObject({ passed: false, law: { ok: false } });
    expect((await check('forza', { seed: 0, law: 99, answers: right })).json()).toMatchObject({ passed: false, law: { chosenWhy: null } });
    expect((await check('forza', { seed: 0, answers: right })).json()).toMatchObject({ passed: false, law: { ok: false, chosenWhy: null } });
    expect((await check('senza', { seed: 0, answers: right })).json()).toMatchObject({ passed: true });
    expect(store.listAttempts().map((a) => a.outcome)).toEqual(['fail', 'fail', 'fail', 'pass']);
  });

  test('errore riconosciuto e campi vuoti', async () => {
    const r = (await check('forza', { seed: 0, law: 0, answers: { f: '31,4 mN' } })).json();
    expect(r.passed).toBe(false);
    expect(r.parts.map((p: { ok: boolean; message: string }) => [p.ok, p.message])).toEqual([[false, 'errore tipico'], [false, 'Nessuna risposta.']]);
    expect(store.listAttempts()).toMatchObject([{ outcome: 'fail' }]);
  });

  test('unità mancante: rimandata senza rivelare né registrare niente', async () => {
    const r = await check('forza', { seed: 0, law: 0, answers: { ...right, f: '777' } });
    expect(r.json()).toEqual({ status: 'da-riscrivere', problems: [{ id: 'f', message: 'Manca l\'unità di misura.' }] });
    expect(store.listAttempts()).toEqual([]);
  });

  test('record: false corregge senza registrare', async () => {
    expect((await check('forza', { seed: 0, law: 0, answers: right, record: false })).json()).toMatchObject({ passed: true });
    expect(store.listAttempts()).toEqual([]);
  });

  test('una parte con un nome ereditato non fa danni', async () => {
    const odd = createCalcModule([{ ...noLaw, instance: () => ({ text: '', steps: [], parts: [{ id: 'constructor', label: '', value: 1, unit: '' }] }) }]);
    expect(odd.check('senza', 0, {})).toMatchObject({ passed: false });
  });
});

test('esercizi scritti male si rifiutano all\'avvio', () => {
  expect(() => createCalcModule([noLaw, noLaw])).toThrow(/ripetuto/);
  expect(() => createCalcModule([{ ...withLaw, law: { ...withLaw.law!, why: ['uno'] } }])).toThrow(/legge/);
  expect(() => createCalcModule([{ ...withLaw, law: { ...withLaw.law!, correct: 2 } }])).toThrow(/legge/);
});

test('esercizio con un elenco di varianti: la vista dice quante sono', () => {
  const base = { title: 'T', chapter: 1, study: ['1.1'], source: { note: 'N', section: 'S' }, instance: () => ({ text: 't', parts: [], steps: [] }) };
  const listed = createCalcModule([{ ...base, id: 'a', variants: 60 }, { ...base, id: 'b' }]);
  expect(listed.view('a', 3)).toMatchObject({ variants: 60 });
  expect(listed.view('b', 3)).not.toHaveProperty('variants');
  const told = createCalcModule([{ ...base, id: 'c', studyWarning: 'Attenzione', instance: () => ({ ...base.instance(), origin: 'Da un appello.' }) }]);
  expect(told.view('c', 3)).toMatchObject({ origin: 'Da un appello.', studyWarning: 'Attenzione' });
  const quoted = { ...base, id: 'd', chapter: 3, studyWarning: 'Attenzione', studyQuote: '«p = 0.060» «s = 7.74»' };
  const shown = (note: string | null) => createCalcModule([quoted], (chapter) => (chapter === 3 ? note : null)).view('d', 0)!.studyWarning;
  expect(shown('Qui **p = 0.060**, e basta')).toBe('Attenzione');
  // corretta la nota, l'avviso sparisce; se la nota non si legge resta
  expect(shown('Qui p = 0.026 e s = 5.94')).toBeUndefined();
  expect(shown(null)).toBe('Attenzione');
  expect(createCalcModule([quoted]).view('d', 0)).not.toHaveProperty('studyQuote');
  for (const field of ['origin', 'studyWarning']) expect(listed.view('b', 3)).not.toHaveProperty(field);
});
