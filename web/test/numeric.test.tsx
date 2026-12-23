import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  banker, bankerFields, generateBelady, gradeBelady, paging, placement, scheduling, solveBanker, translation,
  type BankerInstance, type Difficulty, type FieldResult, type PagingInstance, type SchedInstance,
  type TranslationInstance,
} from '@so/shared';
import { App } from '../src/App.tsx';
import { BankerForm } from '../src/pages/numeric/BankerForm.tsx';
import { findInstance, type ModuleId } from '../src/pages/numeric/instance.ts';
import { NumericPage } from '../src/pages/numeric/NumericPage.tsx';
import { BeladyForm, PagingForm } from '../src/pages/numeric/PagingForm.tsx';
import { PlacementForm } from '../src/pages/numeric/PlacementForm.tsx';
import { SchedulingForm } from '../src/pages/numeric/SchedulingForm.tsx';
import { TranslationForm } from '../src/pages/numeric/TranslationForm.tsx';

// Node 26 espone un `localStorage` globale non funzionante che oscura quello di jsdom.
function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => { m.delete(k); },
    setItem: (k, v) => { m.set(k, String(v)); },
  };
}

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(() => Promise.resolve(new Response('{"ok":true}', { status: 201 })));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('localStorage', memoryStorage());
  window.history.pushState(null, '', '/');
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const posted = () => fetchMock.mock.calls
  .filter(([url]) => url === '/api/attempts')
  .map(([, init]) => JSON.parse((init as RequestInit).body as string));

function open(module: ModuleId, v: string, d: Difficulty, seed: number) {
  window.history.pushState(null, '', `/numerici/${module}?v=${v}&d=${d}&seed=${seed}`);
  return render(<NumericPage module={module} />);
}

const fieldEls = () => [...document.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-field]')];
const el = (field: string) => {
  const found = document.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-field="${field}"]`);
  if (!found) throw new Error(`manca il campo ${field}`);
  return found;
};
const set = (field: string, value: string) => {
  const e = el(field);
  if (e instanceof HTMLSelectElement) {
    fireEvent.change(e, { target: { value } });
    expect(e.value).toBe(value);
  } else fireEvent.input(e, { target: { value } });
};
const correct = () => fireEvent.click(screen.getByRole('button', { name: 'Correggi' }));
const wrong = () => screen.queryAllByTestId('field-wrong');
const right = () => screen.queryAllByTestId('field-ok');

/** Ciò che lo studente scriverebbe per dare la soluzione esatta: i valori attesi del correttore. */
const typed = (r: FieldResult) => r.expected === 'vuota' ? '' : r.expected;
const fill = (results: FieldResult[]) => results.forEach((r) => set(r.field, typed(r)));

interface Case { v: string; d: Difficulty; seed: number }

/** Il correttore del modulo sull'istanza che la pagina mostra per questi parametri. */
function graded(module: ModuleId, c: Case): FieldResult[] {
  const { instance } = findInstance(module, c.v, c.d, c.seed);
  if (module === 'scheduling') return scheduling.grade(instance as SchedInstance, {} as never);
  if (module === 'banker') return banker.grade(instance as BankerInstance, {});
  if (module === 'placement') return placement.grade(instance as never, {});
  if (module === 'translation') return translation.grade(instance as TranslationInstance, {});
  if (c.v === 'BELADY') return gradeBelady(instance as never, {} as never);
  return paging.grade(instance as PagingInstance, { rows: [] });
}

const VARIANTS: Record<ModuleId, string[]> = {
  scheduling: ['FIFO', 'RR', 'SPF', 'HRRN', 'SRT', 'MLFQ'],
  paging: ['FIFO', 'LRU', 'LFU', 'NUR', 'SECOND_CHANCE', 'CLOCK', 'OPT', 'BELADY'],
  banker: ['state', 'request'],
  placement: ['first', 'best', 'worst', 'next'],
  translation: ['paging', 'segmentation', 'segpaging'],
};
const MODULES = Object.keys(VARIANTS) as ModuleId[];

/** Una dozzina di istanze per modulo, facendo girare varianti e difficoltà. */
const cases = (module: ModuleId): Case[] => Array.from({ length: 12 }, (_, k) => ({
  v: VARIANTS[module][k % VARIANTS[module].length]!,
  d: (Math.floor(k / 2) % 3 + 1) as Difficulty,
  seed: 100 + 37 * k,
}));

// decine di istanze e di render: con la macchina carica sforano i 5 s predefiniti
describe('istanza conforme alla variante scelta', { timeout: 30_000 }, () => {
  test.each(MODULES)('%s: su 100 seed la variante è sempre quella chiesta', (module) => {
    for (const v of VARIANTS[module]) {
      for (let seed = 0; seed < 100; seed++) {
        const d = (seed % 3 + 1) as Difficulty;
        const found = findInstance(module, v, d, seed);
        expect(found.variant).toBe(v);
        // il seed restituito, riaperto, dà la stessa istanza
        expect(findInstance(module, v, d, found.seed).instance).toEqual(found.instance);
      }
    }
  });
});

// decine di istanze e di render: con la macchina carica sforano i 5 s predefiniti
describe('soluzione esatta e modulo in bianco, attraverso il form vero', { timeout: 30_000 }, () => {
  test.each(MODULES)('%s: la soluzione esatta non lascia campi errati', (module) => {
    for (const c of cases(module)) {
      open(module, c.v, c.d, c.seed);
      const expected = graded(module, c);
      // il form chiede esattamente i campi che il correttore valuta
      expect(fieldEls().map((e) => e.dataset.field).sort()).toEqual(expected.map((r) => r.field).sort());
      fill(expected);
      correct();
      expect(wrong().map((e) => e.textContent), `${c.v} d${c.d} seed ${c.seed}`).toEqual([]);
      expect(right()).toHaveLength(expected.length);
      cleanup();
    }
  });

  test.each(MODULES)('%s: il form in bianco non ha campi corretti', (module) => {
    for (const c of cases(module)) {
      open(module, c.v, c.d, c.seed);
      const expected = graded(module, c);
      correct();
      // l'unica risposta «vuota» giusta: la sequenza sicura di uno stato unsafe
      const due = expected.filter((r) => r.expected !== 'vuota');
      expect(right(), `${c.v} d${c.d} seed ${c.seed}`).toHaveLength(expected.length - due.length);
      expect(wrong()).toHaveLength(due.length);
      cleanup();
    }
  });
});

/** Primo seed la cui istanza soddisfa la condizione. */
function seedWhere<I>(module: ModuleId, v: string, d: Difficulty, ok: (i: I) => boolean): { instance: I; seed: number } {
  for (let seed = 1; seed < 2000; seed++) {
    const found = findInstance(module, v, d, seed);
    if (ok(found.instance as I)) return { instance: found.instance as I, seed: found.seed };
  }
  throw new Error('nessun seed adatto');
}

describe('valori inviati dal form', () => {
  const submit = () => {
    const spy = vi.fn();
    return { spy, answer: () => { correct(); return spy.mock.calls.at(-1)![0]; } };
  };

  test('scheduling: CPU inattiva → null, casella non compilata → ""', () => {
    const { instance } = seedWhere<SchedInstance>('scheduling', 'FIFO', 2,
      (i) => scheduling.solve(i).timeline.includes(null));
    const { spy, answer } = submit();
    render(<SchedulingForm instance={instance} onSubmit={spy} results={null} />);
    set('timeline[0]', '-');
    set('P1.completion', '7');
    set('P1.waiting', 'boh');
    set('avg.turnaround', '3,67');
    const a = answer();
    expect(a.timeline.slice(0, 2)).toEqual([null, '']);
    expect(a.timeline).toHaveLength(scheduling.solve(instance).timeline.length);
    expect(a.perProc.P1).toEqual({ completion: 7, turnaround: '', waiting: 'boh', response: '' });
    expect(a.avg).toEqual({ turnaround: 3.67, waiting: '', response: '' });
  });

  test('sostituzione pagine: «-» (anche lungo) → null, fault non risposto → ""', () => {
    const { instance } = seedWhere<PagingInstance>('paging', 'LRU', 1, () => true);
    const { spy, answer } = submit();
    render(<PagingForm instance={instance} onSubmit={spy} results={null} />);
    set('rows[0].frames[0]', 'a');
    set('rows[0].frames[1]', '–');
    set('rows[0].fault', 's');
    set('rows[1].fault', 'n');
    const a = answer();
    expect(a.rows[0].frames).toEqual(['A', null, '']);
    expect(a.rows[0].fault).toBe(true);
    expect(a.rows[1].fault).toBe(false);
    expect(a.rows[2].fault).toBe('');
    expect(a.faults).toBe('');
  });

  test('Belady: totali numerici e sì/no', () => {
    const { spy, answer } = submit();
    render(<BeladyForm instance={generateBelady(3)} onSubmit={spy} results={null} />);
    expect(answer()).toEqual({ faultsSmall: '', faultsLarge: '', anomaly: '' });
    set('faultsSmall', '9');
    set('anomaly', 'no');
    expect(answer()).toEqual({ faultsSmall: 9, faultsLarge: '', anomaly: false });
  });

  test('banchiere: sequenza vuota → [], id scritti anche senza «P»', () => {
    const { instance } = seedWhere<BankerInstance>('banker', 'state', 1, () => true);
    const { spy, answer } = submit();
    render(<BankerForm instance={instance} onSubmit={spy} results={null} />);
    expect(answer().sequence).toEqual([]);
    expect(answer().available).toBe('');
    set('sequence', 'p1, 3 → P2');
    expect(answer().sequence).toEqual(['P1', 'P3', 'P2']);
    set('sequence', 'p1p3p2');
    expect(answer().sequence).toEqual(['P1', 'P3', 'P2']);
  });

  test('banchiere con più risorse: available e claims sono vettori', () => {
    const { instance } = seedWhere<BankerInstance>('banker', 'request', 3, (i) => i.mode === 'multi');
    const { spy, answer } = submit();
    render(<BankerForm instance={instance} onSubmit={spy} results={null} />);
    set('claims[0][1]', '4');
    const a = answer();
    expect(a.available).toEqual(['', '', '']);
    expect(a.claims[0]).toEqual(['', 4, '']);
    expect(a.requestGranted).toBe('');
    expect('safe' in a).toBe(false);
  });

  test('posizionamento: «non entra» → null, casella non compilata → ""', () => {
    const { instance } = seedWhere<never>('placement', 'first', 1, () => true);
    const { spy, answer } = submit();
    render(<PlacementForm instance={instance} onSubmit={spy} results={null} />);
    set('assignments[0]', '-');
    set('assignments[1]', '0');
    const a = answer();
    expect(a.assignments.slice(0, 3)).toEqual([null, 0, '']);
    expect(a.holesAfter.every((x: unknown) => x === '')).toBe(true);
  });

  test('traduzione: cifre → numero, testo → stringa, «-» nel frame → null', () => {
    const { instance } = seedWhere<TranslationInstance>('translation', 'segpaging', 1, () => true);
    const { spy, answer } = submit();
    render(<TranslationForm instance={instance} onSubmit={spy} results={null} />);
    expect(answer()).toEqual({ frame: '', real: '' });
    set('frame', '-');
    set('real', ' Page Fault ');
    expect(answer()).toEqual({ frame: null, real: 'Page Fault' });
    set('real', '2120');
    expect(answer().real).toBe(2120);
  });
});

describe('tracce', () => {
  test('le convenzioni RR sono mostrate prima di rispondere', () => {
    open('scheduling', 'RR', 2, 5);
    expect(screen.getByText(/il nuovo arrivato entra in coda prima del processo appena interrotto/)).toBeTruthy();
  });

  test('traduzione con paginazione: solo le righe residenti, e si dice che le altre non sono in memoria', () => {
    const { instance, seed } = seedWhere<TranslationInstance>('translation', 'paging', 3,
      (i) => i.kind === 'paging' && i.pageTable.length > 8);
    open('translation', 'paging', 3, seed);
    if (instance.kind !== 'paging') throw new Error();
    const table = screen.getByRole('table', { name: 'Tabella delle pagine' });
    expect(table.querySelectorAll('tbody tr')).toHaveLength(instance.pageTable.filter((f) => f !== null).length);
    expect(screen.getByText(/Le pagine non elencate non sono in memoria/)).toBeTruthy();
  });

  test('NUR: le scritture sono segnate nella stringa dei riferimenti', () => {
    const { instance, seed } = seedWhere<PagingInstance>('paging', 'NUR', 2, () => true);
    open('paging', 'NUR', 2, seed);
    expect(screen.getAllByTitle('scrittura')).toHaveLength(instance.refs.filter((r) => r.write).length);
  });

  test('banchiere: si chiedono solo i campi di bankerFields', () => {
    const { instance, seed } = seedWhere<BankerInstance>('banker', 'request', 1, () => true);
    open('banker', 'request', 1, seed);
    expect(bankerFields(instance)).not.toContain('safe');
    expect(document.querySelector('[data-field="safe"]')).toBeNull();
    expect(document.querySelector('[data-field="requestGranted"]')).not.toBeNull();
    expect(solveBanker(instance).requestGranted).toBeDefined();
  });
});

describe('correzione campo per campo', () => {
  test('una cella sbagliata è evidenziata, con il valore atteso scritto e collegato al campo', () => {
    const c: Case = { v: 'FIFO', d: 1, seed: 7 };
    open('scheduling', c.v, c.d, c.seed);
    const expected = graded('scheduling', c);
    fill(expected);
    const first = expected[0]!;
    set('timeline[0]', first.expected === '-' ? 'P1' : '-');
    correct();
    expect(wrong()).toHaveLength(1);
    const mark = wrong()[0]!.querySelector('.mark')!;
    expect(mark.textContent).toContain('✗');
    expect(mark.textContent).toContain(first.expected === '-' ? '–' : first.expected);
    expect(el('timeline[0]').getAttribute('aria-describedby')).toBe(mark.id);
    expect(el('timeline[0]').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('status').textContent).toContain(`${expected.length - 1} campi corretti su ${expected.length}`);
  });

  test('modificando un campo dopo la correzione il suo esito sparisce', () => {
    open('placement', 'first', 1, 3);
    correct();
    const before = wrong().length;
    set('holesAfter[0]', '1');
    expect(wrong()).toHaveLength(before - 1);
  });

  test('la soluzione passo passo mostra testo e tabelle', () => {
    open('placement', 'best', 1, 3);
    expect(screen.queryByRole('heading', { name: 'Soluzione passo passo' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Soluzione passo passo' }));
    const section = screen.getByRole('heading', { name: 'Soluzione passo passo' }).closest('section')!;
    expect(section.textContent).toContain('Best-fit, richiesta 0');
    expect(section.querySelectorAll('table th').length).toBeGreaterThan(0);
  });
});

describe('tentativi registrati', () => {
  const c: Case = { v: 'first', d: 1, seed: 11 };

  test('un solo tentativo, con l\'esito della prima correzione', async () => {
    open('placement', c.v, c.d, c.seed);
    correct();
    fill(graded('placement', c));
    correct();
    expect(wrong()).toHaveLength(0);
    await waitFor(() => expect(posted()).toHaveLength(1));
    expect(posted()[0]).toEqual({
      kind: 'numeric', exerciseId: 'placement:first', chapter: 5, outcome: 'fail',
      durationMs: expect.any(Number), simulationId: null,
    });
    expect(Number.isInteger(posted()[0].durationMs)).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith('/api/attempts', expect.objectContaining({ method: 'POST' }));
  });

  test('tutto giusto alla prima: pass; riaprendo lo stesso seed non si aggiunge nulla', async () => {
    open('placement', c.v, c.d, c.seed);
    fill(graded('placement', c));
    correct();
    await screen.findByText('Tentativo salvato.');
    expect(posted()[0].outcome).toBe('pass');
    cleanup();
    open('placement', c.v, c.d, c.seed);
    correct();
    expect(posted()).toHaveLength(1);
    expect(screen.getByText(/già registrato/)).toBeTruthy();
  });

  test('soluzione aperta prima di correggere: niente pass, neanche riaprendo', async () => {
    open('placement', c.v, c.d, c.seed);
    fireEvent.click(screen.getByRole('button', { name: 'Soluzione passo passo' }));
    cleanup();
    open('placement', c.v, c.d, c.seed);
    fill(graded('placement', c));
    correct();
    await waitFor(() => expect(posted()).toHaveLength(1));
    expect(posted()[0].outcome).toBe('fail');
  });

  test('soluzione aperta dopo la correzione: l\'esito resta quello', async () => {
    open('placement', c.v, c.d, c.seed);
    fill(graded('placement', c));
    correct();
    fireEvent.click(screen.getByRole('button', { name: 'Soluzione passo passo' }));
    correct();
    await waitFor(() => expect(posted()).toHaveLength(1));
    expect(posted()[0].outcome).toBe('pass');
  });

  test('se il salvataggio fallisce si vede, e riprovando si invia lo stesso esito', async () => {
    fetchMock.mockImplementationOnce(() => Promise.resolve(new Response('', { status: 500 })));
    open('placement', c.v, c.d, c.seed);
    correct();
    const retry = await screen.findByRole('button', { name: 'Riprova a salvare' });
    fill(graded('placement', c));
    fireEvent.click(retry);
    await waitFor(() => expect(posted()).toHaveLength(2));
    expect(posted()[1]).toEqual(posted()[0]);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Riprova a salvare' })).toBeNull());
  });

  test('salvataggio fallito e pagina lasciata: riaprendo il tentativo si registra, senza pass', async () => {
    fetchMock.mockImplementationOnce(() => Promise.resolve(new Response('', { status: 500 })));
    open('placement', c.v, c.d, c.seed);
    correct();
    await screen.findByRole('button', { name: 'Riprova a salvare' });
    cleanup();
    open('placement', c.v, c.d, c.seed);
    fill(graded('placement', c));
    correct();
    await screen.findByText('Tentativo salvato.');
    expect(posted()).toHaveLength(2);
    expect(posted()[1].outcome).toBe('fail');
  });

  test.each([
    ['scheduling', 'MLFQ', 'scheduling:MLFQ', 13], ['paging', 'CLOCK', 'paging:CLOCK', 7],
    ['paging', 'BELADY', 'paging:BELADY', 7], ['banker', 'state', 'banker:single', 10],
    ['translation', 'segmentation', 'translation:segmentation', 6],
  ] as const)('%s %s: exerciseId e capitolo', async (module, v, exerciseId, chapter) => {
    open(module, v, 1, 9);
    correct();
    await waitFor(() => expect(posted()).toHaveLength(1));
    expect(posted()[0]).toMatchObject({ exerciseId, chapter, kind: 'numeric', outcome: 'fail' });
  });
});

describe('seed, difficoltà e variante', () => {
  const value = (label: string) => (screen.getByLabelText(label) as HTMLInputElement).value;

  test('l\'URL ricorda l\'esercizio e riaprendolo si ritrova', () => {
    render(<NumericPage module="paging" />);
    const url = window.location.search;
    expect(url).toMatch(/seed=\d+/);
    const text = document.querySelector('form.numeric-form')!.textContent;
    cleanup();
    render(<NumericPage module="paging" />);
    expect(window.location.search).toBe(url);
    expect(document.querySelector('form.numeric-form')!.textContent).toBe(text);
  });

  test('scegliendo una variante l\'istanza è rigenerata, non ritoccata', () => {
    open('scheduling', 'any', 2, 4);
    fireEvent.change(screen.getByLabelText('Variante'), { target: { value: 'SRT' } });
    const seed = Number(value('Seed'));
    const d = Number(value('Difficoltà')) as Difficulty;
    expect(scheduling.generate(seed, d).algo).toBe('SRT');
    expect(window.location.search).toContain(`v=SRT&d=2&seed=${seed}`);
  });

  test('il seed si applica solo su conferma; «Nuovo esercizio» lo cambia', () => {
    open('placement', 'first', 1, 11);
    const before = window.location.search;
    fireEvent.input(screen.getByLabelText('Seed'), { target: { value: '500' } });
    expect(window.location.search).toBe(before);
    fireEvent.submit(screen.getByLabelText('Seed').closest('form')!);
    const applied = findInstance('placement', 'first', 1, 500).seed;
    expect(value('Seed')).toBe(String(applied));
    set('holesAfter[0]', '1');
    fireEvent.click(screen.getByRole('button', { name: 'Nuovo esercizio' }));
    expect(value('Seed')).not.toBe(String(applied));
    expect(el('holesAfter[0]').value).toBe('');
  });

  test('Belady è una variante dei pagine senza difficoltà', () => {
    open('paging', 'BELADY', 2, 3);
    expect((screen.getByLabelText('Difficoltà') as HTMLSelectElement).disabled).toBe(true);
    expect(fieldEls().map((e) => e.dataset.field)).toEqual(['faultsSmall', 'faultsLarge', 'anomaly']);
  });

  test('parametri non validi nell\'URL sono ignorati', () => {
    window.history.pushState(null, '', '/numerici/banker?v=boh&d=9&seed=abc');
    render(<NumericPage module="banker" />);
    expect(value('Variante')).toBe('any');
    expect(value('Difficoltà')).toBe('1');
    expect(value('Seed')).toMatch(/^\d+$/);
  });
});

describe('tastiera', () => {
  const focusKey = (field: string, key: string, more: object = {}) => {
    el(field).focus();
    fireEvent.keyDown(el(field), { key, ...more });
  };
  const focused = () => (document.activeElement as HTMLElement).dataset.field;

  test('timeline: frecce fra le celle, cifra = processo, «-» = inattiva, Backspace cancella', () => {
    open('scheduling', 'FIFO', 1, 7);
    focusKey('timeline[0]', 'ArrowRight');
    expect(focused()).toBe('timeline[1]');
    focusKey('timeline[1]', 'ArrowLeft');
    expect(focused()).toBe('timeline[0]');
    focusKey('timeline[0]', '2');
    expect(el('timeline[0]').value).toBe('P2');
    expect(focused()).toBe('timeline[1]');
    focusKey('timeline[1]', '-');
    expect(el('timeline[1]').value).toBe('-');
    focusKey('timeline[1]', 'Backspace');
    expect(el('timeline[1]').value).toBe('');
  });

  test('tabella dei tempi: frecce su, giù, destra', () => {
    open('scheduling', 'FIFO', 1, 7);
    focusKey('P1.completion', 'ArrowDown');
    expect(focused()).toBe('P2.completion');
    focusKey('P2.completion', 'ArrowRight');
    expect(focused()).toBe('P2.turnaround');
    focusKey('P2.turnaround', 'ArrowUp');
    expect(focused()).toBe('P1.turnaround');
  });

  test('tabella delle pagine: scrivendo si scende nella colonna e poi si passa alla successiva', () => {
    open('paging', 'FIFO', 1, 7);
    el('rows[0].frames[0]').focus();
    for (const [field, text] of [
      ['rows[0].frames[0]', 'a'], ['rows[0].frames[1]', '-'], ['rows[0].frames[2]', '-'], ['rows[0].fault', 's'],
    ] as const) {
      expect(focused()).toBe(field);
      set(field, text);
    }
    expect(focused()).toBe('rows[1].frames[0]');
    expect(el('rows[0].frames[0]').value).toBe('A');
    expect(el('rows[0].fault').value).toBe('sì');
    // «=» ricopia la cella a sinistra
    fireEvent.keyDown(el('rows[1].frames[0]'), { key: '=' });
    expect(el('rows[1].frames[0]').value).toBe('A');
    expect(focused()).toBe('rows[1].frames[1]');
  });

  /** Come nel browser dopo un clic: il cursore è nella cella piena, senza selezione. */
  const edit = (field: string, value: string, inputType: string, data: string | null = null) =>
    fireEvent.input(el(field), { target: { value }, inputType, data });

  test('una cella già piena si corregge: sostituendo e cancellando', () => {
    open('paging', 'FIFO', 1, 7);
    set('rows[0].fault', 's');
    edit('rows[0].fault', 'sìn', 'insertText', 'n');
    expect(el('rows[0].fault').value).toBe('no');
    el('rows[0].fault').focus();
    edit('rows[0].fault', 'n', 'deleteContentBackward');
    expect(el('rows[0].fault').value).toBe('');
    expect(focused()).toBe('rows[0].fault');

    set('rows[0].frames[0]', 'a');
    edit('rows[0].frames[0]', 'BA', 'insertText', 'b'); // cursore prima della lettera
    expect(el('rows[0].frames[0]').value).toBe('B');
    el('rows[0].frames[0]').focus();
    edit('rows[0].frames[0]', '', 'deleteContentForward');
    expect(el('rows[0].frames[0]').value).toBe('');
    expect(focused()).toBe('rows[0].frames[0]');
  });

  test('dall\'ultima cella di una griglia si passa al campo successivo', () => {
    const last = (prefix: string) => fieldEls().filter((e) => e.dataset.field!.startsWith(prefix)).at(-1)!.dataset.field!;

    open('scheduling', 'FIFO', 1, 7);
    const slot = last('timeline');
    focusKey(slot, '1');
    expect(focused()).toBe('P1.completion');
    cleanup();

    open('paging', 'FIFO', 1, 7);
    const fault = fieldEls().at(-2)!.dataset.field!;
    el(fault).focus();
    set(fault, 'n');
    expect(focused()).toBe('faults');
    cleanup();

    open('placement', 'first', 1, 11);
    focusKey(last('assignments'), '0');
    expect(focused()).toBe('holesAfter[0]');
  });

  test('accanto all\'esito si può passare a un altro esercizio', () => {
    open('placement', 'first', 1, 11);
    correct();
    fireEvent.click(screen.getByRole('button', { name: 'Un altro esercizio' }));
    expect(wrong()).toHaveLength(0);
    expect(window.location.search).not.toContain('seed=11&');
    expect((screen.getByLabelText('Seed') as HTMLInputElement).value).not.toBe(String(findInstance('placement', 'first', 1, 11).seed));
  });

  test('Invio passa al campo dopo senza correggere; Ctrl+Invio corregge', async () => {
    open('placement', 'first', 1, 11);
    focusKey('assignments[0]', 'Enter');
    expect(focused()).toBe('assignments[1]');
    expect(right().length + wrong().length).toBe(0);
    expect(posted()).toHaveLength(0);
    focusKey('assignments[1]', 'Enter', { ctrlKey: true });
    await waitFor(() => expect(posted()).toHaveLength(1));
  });

  test('accanto a «Correggi» si vede quanti campi mancano', () => {
    open('translation', 'segpaging', 1, 2);
    expect(screen.getByText('2 campi da compilare')).toBeTruthy();
    set('frame', '1');
    expect(screen.getByText('1 campo da compilare')).toBeTruthy();
  });
});

describe('rifiniture', () => {
  test('il riepilogo concorda al singolare', () => {
    open('translation', 'segmentation', 1, 2);
    fill(graded('translation', { v: 'segmentation', d: 1, seed: 2 }));
    correct();
    expect(screen.getByRole('status').textContent).toContain('1 campo corretto su 1');
  });

  test('banchiere: rispondendo «unsafe» la sequenza vuota non risulta da compilare', () => {
    open('banker', 'state', 1, 2);
    const blank = () => Number(/(\d+) camp/.exec(screen.getByText(/da compilare/).textContent!)![1]);
    const before = blank();
    set('safe', 'no');
    expect(blank()).toBe(before - 2);
  });

  test('banchiere: la traccia non suggerisce un ordine dei processi', () => {
    open('banker', 'state', 1, 2);
    expect(document.querySelector('form.numeric-form')!.textContent).not.toContain('P1 P2');
  });
});

describe('indice e rotte', () => {
  test('/numerici elenca i cinque moduli con il capitolo', () => {
    window.history.pushState(null, '', '/numerici');
    render(<App />);
    const links = screen.getAllByRole('link').filter((a) => a.getAttribute('href')!.startsWith('/numerici/'));
    expect(links.map((a) => a.getAttribute('href'))).toEqual(MODULES.map((m) => `/numerici/${m}`));
    for (const n of [13, 7, 10, 5, 6]) expect(screen.getByText(new RegExp(`Capitolo ${n}\\.`))).toBeTruthy();
  });

  test('/numerici/:modulo apre il modulo; un modulo ignoto è segnalato', () => {
    window.history.pushState(null, '', '/numerici/banker');
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Algoritmo del banchiere' })).toBeTruthy();
    cleanup();
    window.history.pushState(null, '', '/numerici/boh');
    render(<App />);
    expect(screen.getByText('Modulo inesistente.')).toBeTruthy();
  });
});
