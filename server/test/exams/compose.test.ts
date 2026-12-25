import { expect, test } from 'vitest';
import { R_SLOTS, type Attempt, type RHistory } from '@so/shared';
import { appelli, composeMixed, heldAppelli, historyOf, mixedPool, type SeenMap } from '../../src/exams/compose.ts';

const DATES = ['2026-01-22', '2026-02-05', '2026-02-19', '2026-04-10', '2026-06-08'];
const list = DATES.flatMap((d) => R_SLOTS.map((s) => ({ id: `${d}-${s.toLowerCase()}`, exam: `Appello ${d}` })));
const seen = (entries: [string, RHistory, string][]): SeenMap => new Map(entries.map(([id, history, at]) => [id, { history, at }]));
const dates = (ids: { id: string }[]) => ids.map((e) => e.id.slice(0, 10));
const attempt = (exerciseId: string, outcome: Attempt['outcome'], at: string): Attempt =>
  ({ kind: 'r', exerciseId, chapter: 1, outcome, durationMs: 1, at, simulationId: null });

test('appelli: solo quelli con tutti e quattro gli esercizi, in ordine di data', () => {
  const pool = appelli([...list.slice(4), ...list.slice(0, 3), { id: 'altro', exam: 'X' }]);
  expect(pool.map((a) => a.key)).toEqual(DATES.slice(1));
  expect(pool[0]).toEqual({ key: DATES[1], label: `Appello ${DATES[1]}`, exercises: R_SLOTS.map((slot) => ({ slot, id: `${DATES[1]}-${slot.toLowerCase()}` })) });
});

test('mista: un esercizio per posto, sempre da quattro appelli diversi; il seme decide a parità', () => {
  const found = new Set<string>();
  for (let seed = 0; seed < 60; seed++) {
    const items = composeMixed(seed, appelli(list), new Map())!;
    expect(items.map((e) => e.slot)).toEqual([...R_SLOTS]);
    expect(new Set(dates(items)).size).toBe(4);
    found.add(items.map((e) => e.id).join());
  }
  expect(found.size).toBeGreaterThan(20);
  expect(composeMixed(5, appelli(list), new Map())).toEqual(composeMixed(5, appelli(list), new Map()));
  expect(composeMixed(5, appelli(list.slice(0, 12)), new Map())).toBeNull();
});

test('mista: prima i mai visti, anche quando scegliere posto per posto li perderebbe', () => {
  // Nuovi: E1 di gennaio e di febbraio, E2 solo di gennaio, E3 e E4 di un appello a testa.
  const fresh = new Set(['2026-01-22-e1', '2026-02-05-e1', '2026-01-22-e2', '2026-02-19-e3', '2026-04-10-e4']);
  const map = seen(list.filter((e) => !fresh.has(e.id)).map((e) => [e.id, 'superato', '2026-12-01T00:00:00.000Z']));
  for (let seed = 0; seed < 20; seed++) {
    expect(composeMixed(seed, appelli(list), map)!.map((e) => e.id)).toEqual(['2026-02-05-e1', '2026-01-22-e2', '2026-02-19-e3', '2026-04-10-e4']);
  }
});

const SEVEN = [...DATES, '2026-06-25', '2026-07-06'];
const all = appelli(SEVEN.flatMap((d) => R_SLOTS.map((s) => ({ id: `${d}-${s.toLowerCase()}`, exam: `Appello ${d}` }))));
const asAppello = (key: string) => ({ kind: 'appello' as const, exercises: all.find((a) => a.key === key)!.exercises });

test('mista: gli ultimi due appelli restano da parte, anche quando gli altri sono già tutti superati', () => {
  const map = seen(DATES.flatMap((d) => R_SLOTS.map((s): [string, RHistory, string] => [`${d}-${s.toLowerCase()}`, 'superato', '2026-12-01T00:00:00.000Z'])));
  const pool = mixedPool(all, [], map);
  expect(pool.map((a) => a.key)).toEqual(DATES);
  for (let seed = 0; seed < 40; seed++) for (const d of dates(composeMixed(seed, pool, map)!)) expect(DATES).toContain(d);
});

test('da parte finché non si avviano come appello, o non se ne sono visti tutti e quattro gli esercizi', () => {
  const held = (started: Parameters<typeof heldAppelli>[1], map: SeenMap = new Map()) => heldAppelli(all, started, map).map((a) => a.key);
  expect(held([])).toEqual(['2026-06-25', '2026-07-06']);
  expect(held([asAppello('2026-06-25')])).toEqual(['2026-07-06']);
  // Un esercizio capitato in una vecchia prova mista non basta.
  expect(held([{ kind: 'mista', exercises: [{ slot: 'E1', id: '2026-07-06-e1' }] }])).toEqual(['2026-06-25', '2026-07-06']);
  expect(held([], seen(R_SLOTS.map((s) => [`2026-07-06-${s.toLowerCase()}`, 'superato', '2026-12-01'])))).toEqual(['2026-06-25']);
  expect(mixedPool(all, [asAppello('2026-06-25')], new Map())).toHaveLength(6);
});

test('mista: con troppo pochi appelli si usano tutti, piuttosto che nessuna prova', () => {
  expect(mixedPool(appelli(list), [], new Map())).toHaveLength(5);
});

test('mista: tra i visti prima gli sbagliati, poi quelli visti da più tempo', () => {
  const want = ['2026-06-08-e1', '2026-04-10-e2', '2026-02-19-e3', '2026-02-05-e4'];
  const map = seen(list.map((e) => [e.id,
    e.id === want[0] ? 'non-superato' : 'superato',
    e.id === want[0] ? '2026-12-20T00:00:00.000Z' : want.includes(e.id) ? '2026-10-01T00:00:00.000Z' : '2026-12-10T00:00:00.000Z']));
  for (let seed = 0; seed < 20; seed++) expect(composeMixed(seed, appelli(list), map)!.map((e) => e.id)).toEqual(want);
});

test('storia: vale l’ultimo tentativo; la sola soluzione letta conta come visto', () => {
  const map = historyOf(
    [attempt('a', 'pass', '2026-12-01'), attempt('a', 'fail', '2026-12-02'), attempt('b', 'fail', '2026-12-01'), attempt('b', 'pass', '2026-12-03')],
    [{ kind: 'r', exerciseId: 'c', what: 'solution', at: '2026-12-04' }, { kind: 'r', exerciseId: 'd', what: 'hint', at: '2026-12-04' },
      { kind: 'r', exerciseId: 'b', what: 'solution', at: '2026-12-05' }],
  );
  expect([...map]).toEqual([
    ['a', { history: 'non-superato', at: '2026-12-02' }], ['b', { history: 'superato', at: '2026-12-05' }], ['c', { history: 'soluzione-vista', at: '2026-12-04' }],
  ]);
});

test('storia: un esercizio capitato in una prova avviata è visto; tentativi e soluzione letta dicono di più', () => {
  const started = (startedAt: string, ...ids: string[]) => ({ startedAt, exercises: ids.map((id) => ({ slot: 'E1' as const, id })) });
  const map = historyOf(
    [attempt('a', 'pass', '2026-12-02')], [{ kind: 'r', exerciseId: 'b', what: 'solution', at: '2026-12-02' }],
    [started('2026-12-01', 'c'), started('2026-12-05', 'a', 'b', 'c')],
  );
  expect(Object.fromEntries(map)).toEqual({
    a: { history: 'superato', at: '2026-12-05' }, b: { history: 'soluzione-vista', at: '2026-12-05' }, c: { history: 'visto-in-prova', at: '2026-12-05' },
  });
});
