import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  banker, bankerFields, generateBelady, gradeBelady, paging, placement, scheduling, solveBanker, translation,
  type BankerInstance, type Difficulty, type FieldResult, type PagingInstance, type SchedInstance,
  type TranslationInstance,
} from '@so/shared';
import { App } from '../src/App.tsx';
import { BankerForm } from '../src/pages/numeric/BankerForm.tsx';
import {
  asChoice, asInt, asNumber, asSequence, findInstance, parseSeed, type ModuleId,
} from '../src/pages/numeric/instance.ts';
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
  vi.stubGlobal('sessionStorage', memoryStorage());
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
      const extra = (f: string) => f.startsWith('timeline') && !expected.some((r) => r.field === f);
      expect(fieldEls().map((e) => e.dataset.field!).filter((f) => !extra(f)).sort())
        .toEqual(expected.map((r) => r.field).sort());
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
    set('timeline[2]', 'P1');
    set('P1.waiting', 'boh');
    set('avg.turnaround', '3,67');
    const a = answer();
    expect(a.timeline).toEqual([null, '', 'P1']); // le caselle vuote in coda non si inviano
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
    expect(answer()).toEqual({ frame: null, real: 'page fault' });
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

  test('salvataggio fallito e pagina lasciata: riaprendo si rinvia esattamente il primo esito', async () => {
    fetchMock.mockImplementationOnce(() => Promise.resolve(new Response('', { status: 500 })));
    open('placement', c.v, c.d, c.seed);
    fill(graded('placement', c));
    correct();
    await screen.findByRole('button', { name: 'Riprova a salvare' });
    cleanup();
    open('placement', c.v, c.d, c.seed);
    await screen.findByText(/Tentativo salvato/);
    expect(posted()).toHaveLength(2);
    expect(posted()[1]).toEqual(posted()[0]);
    expect(posted()[1].outcome).toBe('pass');
    set('holesAfter[0]', '1');
    correct();
    expect(posted()).toHaveLength(2);
  });

  test('con il salvataggio in corso l\'esercizio è già corretto: riaprendo non se ne aggiunge un altro', async () => {
    let finish!: (r: Response) => void;
    fetchMock.mockImplementationOnce(() => new Promise<Response>((r) => { finish = r; }));
    open('placement', c.v, c.d, c.seed);
    correct();
    cleanup();
    open('placement', c.v, c.d, c.seed);
    correct();
    expect(posted()).toHaveLength(1);
    finish(new Response('{"ok":true}', { status: 201 }));
    await screen.findByText(/Tentativo salvato/);
    expect(posted()).toHaveLength(1);
  });

  test('la memoria segue il contenuto dell\'istanza, non come la si è aperta', async () => {
    const found = findInstance('placement', 'any', 1, 11);
    open('placement', 'any', 1, found.seed);
    correct();
    await screen.findByText(/Tentativo salvato/);
    cleanup();
    open('placement', found.variant, 1, found.seed);
    correct();
    expect(posted()).toHaveLength(1);
  });

  test('alla seconda correzione si dice che conta la prima; modificando il riepilogo sparisce', () => {
    open('placement', c.v, c.d, c.seed);
    correct();
    expect(screen.queryByText(/conta la prima correzione/i)).toBeNull();
    set('holesAfter[0]', '1');
    expect(screen.queryByRole('status')).toBeNull();
    correct();
    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByText(/conta la prima correzione/i)).toBeTruthy();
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
    expect(screen.getByRole('status').textContent).toContain('Tutto corretto: 1 campo su 1');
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

/** Un tasto alla volta, sul campo che ha il fuoco: se il keydown non è annullato il carattere si scrive. */
function press(key: string) {
  const target = document.activeElement as HTMLInputElement;
  if (!fireEvent.keyDown(target, { key }) || key.length !== 1 || !(target instanceof HTMLInputElement)) return;
  const { value, selectionStart: a, selectionEnd: b } = target;
  const next = value.slice(0, a ?? value.length) + key + value.slice(b ?? value.length);
  fireEvent.input(target, { target: { value: next }, data: key, inputType: 'insertText' });
}
const typeKeys = (s: string) => [...s].forEach(press);
const where = () => (document.activeElement as HTMLElement).dataset.field;

describe('digitazione nella tabella delle pagine', () => {
  const start = () => { open('paging', 'FIFO', 1, 7); el('rows[0].fault').focus(); };

  test.each([['si', 'sì'], ['sì', 'sì'], ['SI', 'sì'], ['no', 'no'], ['s', 'sì'], ['n', 'no']])(
    'scrivendo «%s» in «Fault?» la colonna dopo non si sposta', (text, shown) => {
      start();
      typeKeys(text);
      expect(el('rows[0].fault').value).toBe(shown);
      expect(where()).toBe('rows[1].frames[0]');
      expect(el('rows[1].frames[0]').value).toBe('');
      typeKeys('-');
      expect(el('rows[1].frames[0]').value).toBe('-');
    });

  test('nelle celle dei frame si accettano solo le pagine dei riferimenti e il trattino', () => {
    const { instance } = findInstance('paging', 'FIFO', 1, 7);
    const page = (instance as PagingInstance).refs[0]!.page;
    open('paging', 'FIFO', 1, 7);
    el('rows[0].frames[0]').focus();
    for (const key of ['=', 'z', 'x', ' ', '?', '7']) {
      press(key);
      expect(where()).toBe('rows[0].frames[0]');
      expect(el('rows[0].frames[0]').value).toBe('');
    }
    typeKeys(page.toLowerCase());
    expect(el('rows[0].frames[0]').value).toBe(page);
    expect(where()).toBe('rows[0].frames[1]');
    el('rows[0].frames[0]').focus();
    press('z');
    expect(el('rows[0].frames[0]').value).toBe(page);
    expect(where()).toBe('rows[0].frames[0]');
  });

  test('anche le pagine chiamate I, O, S, N si possono scrivere', () => {
    const instance: PagingInstance = {
      algo: 'FIFO', frames: 2, refs: ['I', 'O', 'S', 'N', 'I', 'O'].map((p) => ({ page: p })),
    };
    render(<PagingForm instance={instance} onSubmit={() => {}} results={null} />);
    const column = (k: number, a: string, b: string, fault: string) => {
      typeKeys(a + b);
      expect(el(`rows[${k}].frames[0]`).value).toBe(a.toUpperCase());
      expect(el(`rows[${k}].frames[1]`).value).toBe(b.toUpperCase());
      expect(where()).toBe(`rows[${k}].fault`);
      typeKeys(fault);
    };
    el('rows[0].frames[0]').focus();
    column(0, 'i', '-', 'si');
    column(1, 'i', 'o', 'si');
    column(2, 's', 'o', 'si');
    column(3, 's', 'n', 'no');
    // con una sola lettera si passa avanti con Invio
    typeKeys('in'); press('s'); press('Enter');
    column(5, 'i', 'o', 'no');
    expect(where()).toBe('faults');
  });

  test('Tab, Invio e l\'avanzamento automatico seguono la colonna', () => {
    open('paging', 'FIFO', 1, 7);
    el('rows[0].frames[2]').focus();
    press('Tab');
    expect(where()).toBe('rows[0].fault');
    press('Tab');
    expect(where()).toBe('rows[1].frames[0]');
    fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey: true });
    expect(where()).toBe('rows[0].fault');
    press('Enter');
    expect(where()).toBe('rows[1].frames[0]');
  });
});

describe('grafie accettate, senza accettare risposte sbagliate', () => {
  test.each([
    'P1, P3, P2', '<P1, P3, P2>', '[P1 P3 P2]', '(p1;p3;p2).', 'P1, P3 e P2', 'P 1, P 3, P 2', 'P1 -> P3 → P2',
    '{P1} {P3} {P2}', '1 3 2', 'p1p3p2', '«P1, P3, P2»', 'P1/P3/P2',
  ])('sequenza «%s»', (text) => expect(asSequence(text)).toEqual(['P1', 'P3', 'P2']));

  test('sequenze sbagliate restano sbagliate', () => {
    expect(asSequence('132')).toEqual(['P132']);
    expect(asSequence('P1, P3, P2, P9')).toEqual(['P1', 'P3', 'P2', 'P9']);
    expect(asSequence('P1 P1 P3 P2')).toEqual(['P1', 'P1', 'P3', 'P2']);
    expect(asSequence('P1 Q2 P3')).toContain('Q2');
    for (const junk of ['?', 'e', '...']) expect(asSequence(junk)).not.toEqual([]);
    for (const empty of ['', '  ', '-', '–', '[]', '<>']) expect(asSequence(empty)).toEqual([]);
  });

  test('interi con il separatore delle migliaia; le medie tengono la virgola', () => {
    for (const s of ['12345', '12 345', '12\u2009345', '12\u202f345', '12.345', "12'345", '12’345'])
      expect(asInt(s)).toBe(12345);
    expect(asInt('1.234.567')).toBe(1234567);
    for (const s of ['12.34', '12.3456', '12,345', '1 2345', '0.500', '12 34']) expect(asInt(s)).not.toBe(Number(s.replace(/\D/g, '')));
    expect(asNumber('11,6')).toBe(11.6);
    expect(asNumber('11.625')).toBe(11.625);
    expect(asNumber('1 000')).toBe('1 000');
    expect(asChoice('12 345')).toBe(12345);
  });

  test.each(['page fault', 'Page Fault', 'pagefault', 'page-fault', '«page fault»', '"Page fault".', 'PAGE FAULT!'])(
    'esito «%s»', (s) => expect(asChoice(s)).toBe('page fault'));
  test.each(['violazione', 'Violazione.', '«violazione»', 'VIOLAZIONE;'])(
    'esito «%s»', (s) => expect(asChoice(s)).toBe('violazione'));
  test.each(['no page fault', 'page', 'fault', 'violazioni', 'non violazione', 'page fault 3'])(
    'non è un esito: «%s»', (s) => expect(['page fault', 'violazione']).not.toContain(asChoice(s)));
});

describe('enunciato, Gantt e soluzione', () => {
  test.each([
    ['scheduling', 'RR', /Applica RR con quanto \d/], ['scheduling', 'any', /Applica (FIFO|RR|SPF|HRRN|SRT|MLFQ)/],
    ['paging', 'LRU', /Applica LRU con \d frame/], ['paging', 'BELADY', /FIFO con 3 e con 4 frame/],
    ['banker', 'request', /richiesta di P\d/], ['placement', 'any', /Applica (First|Best|Worst|Next)-fit/],
    ['translation', 'segmentation', /segmentazione/],
  ] as const)('%s %s: una riga dice che cosa fare, prima delle convenzioni', (module, v, text) => {
    open(module, v, 1, 5);
    const task = screen.getByTestId('task');
    expect(task.textContent).toMatch(text);
    const rules = screen.getByRole('region', { name: 'Convenzioni' });
    expect(task.compareDocumentPosition(rules) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('il Gantt non rivela la durata: caselle fino al multiplo di 5, quelle dopo la fine restano vuote', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const { instance } = findInstance('scheduling', 'FIFO', 2, seed);
      const i = instance as SchedInstance;
      const cells = Math.ceil((i.procs.reduce((a, p) => a + p.burst, 0) + Math.max(...i.procs.map((p) => p.arrival))) / 5) * 5;
      open('scheduling', 'FIFO', 2, seed);
      expect(document.querySelectorAll('[data-field^="timeline"]')).toHaveLength(cells);
      cleanup();
    }
  });

  test('un buco in mezzo al Gantt resta errato, le caselle vuote in coda no', () => {
    const c: Case = { v: 'FIFO', d: 1, seed: 7 };
    open('scheduling', c.v, c.d, c.seed);
    const expected = graded('scheduling', c);
    fill(expected);
    set('timeline[1]', '');
    correct();
    expect(wrong()).toHaveLength(1);
    expect(screen.getByRole('status').textContent).toContain(`su ${expected.length}`);
  });

  test('scheduling: la soluzione finisce con il Gantt completo su una riga e la tabella dei tempi', () => {
    open('scheduling', 'RR', 2, 3);
    const { instance } = findInstance('scheduling', 'RR', 2, 3);
    fireEvent.click(screen.getByRole('button', { name: 'Soluzione passo passo' }));
    const tables = [...document.querySelectorAll('.steps table')];
    const [gantt, times] = tables.slice(-2);
    expect(gantt!.querySelectorAll('tr')).toHaveLength(2);
    expect(gantt!.querySelectorAll('tbody td')).toHaveLength(scheduling.solve(instance as SchedInstance).timeline.length);
    expect(times!.textContent).toContain('Turnaround');
  });

  test('pagine: la soluzione inizia con la griglia come quella da compilare, i passaggi si aprono a parte', () => {
    open('paging', 'LRU', 1, 7);
    const { instance } = findInstance('paging', 'LRU', 1, 7);
    const i = instance as PagingInstance;
    fireEvent.click(screen.getByRole('button', { name: 'Soluzione passo passo' }));
    const grid = document.querySelector('.steps table')!;
    expect(grid.querySelectorAll('thead th')).toHaveLength(i.refs.length + 1);
    expect(grid.querySelectorAll('tbody tr')).toHaveLength(i.frames + 1);
    const details = document.querySelector('.steps details')!;
    expect(details.hasAttribute('open')).toBe(false);
    expect(details.textContent).toContain('Riferimento 1');
  });
});

describe('uscire dal Gantt', () => {
  const start = () => {
    open('scheduling', 'FIFO', 1, 7);
    el('timeline[0]').focus();
    typeKeys('111');
  };

  test('Invio su una casella vuota oltre l\'ultima riempita porta ai tempi', () => {
    start();
    expect(where()).toBe('timeline[3]');
    press('Enter');
    expect(where()).toBe('P1.completion');
  });

  test('Invio su una casella riempita, o prima di una riempita, va a quella dopo', () => {
    start();
    el('timeline[1]').focus();
    press('Enter');
    expect(where()).toBe('timeline[2]');
    press('Backspace');
    press('Enter');
    expect(where()).toBe('P1.completion'); // ora da qui in poi è tutto vuoto
    el('timeline[2]').focus();
    set('timeline[4]', 'P1');
    press('Enter');
    expect(where()).toBe('timeline[3]');
  });

  test('Ctrl+Invio su una casella vuota corregge lo stesso', async () => {
    start();
    fireEvent.keyDown(document.activeElement!, { key: 'Enter', ctrlKey: true });
    await waitFor(() => expect(posted()).toHaveLength(1));
  });
});

describe('invio in sospeso', () => {
  test('se il rinvio fallisce non si dice che è già registrato', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(new Response('', { status: 500 })));
    open('placement', 'first', 1, 11);
    correct();
    await screen.findByRole('alert');
    cleanup();
    open('placement', 'first', 1, 11);
    await screen.findByRole('alert');
    expect(screen.queryByText(/già registrato/)).toBeNull();
    expect(screen.getByText(/La prima correzione di questo esercizio conta già/)).toBeTruthy();
  });
});

describe('risposte scritte e seed', () => {
  test('le risposte sopravvivono al ricaricamento della stessa istanza', () => {
    open('placement', 'first', 1, 11);
    set('holesAfter[0]', '250');
    set('assignments[0]', '-');
    cleanup();
    open('placement', 'first', 1, 11);
    expect(el('holesAfter[0]').value).toBe('250');
    expect(el('assignments[0]').value).toBe('-');
    cleanup();
    open('placement', 'first', 1, 400);
    expect(el('holesAfter[0]').value).toBe('');
  });

  test('il seed scritto dalla pagina viene riaccettato', () => {
    const found = findInstance('paging', 'OPT', 1, 999_999_999);
    expect(parseSeed(String(found.seed))).toBe(found.seed);
    expect(parseSeed('1000000000000000000')).toBeNull();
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

// jsdom non misura le larghezze: qui si controlla la struttura, le misure vere si fanno nel browser
test.each(MODULES)('%s: ogni tabella scorre nel suo riquadro, mai la pagina', (module) => {
  for (const v of VARIANTS[module]) {
    open(module, v, 2, 7);
    correct();
    fireEvent.click(screen.getByRole('button', { name: 'Soluzione passo passo' }));
    const tables = [...document.querySelectorAll('table')];
    if (v !== 'BELADY') expect(tables.length).toBeGreaterThan(0);
    expect(tables.filter((t) => !t.closest('.scroll')).map((t) => t.getAttribute('aria-label') ?? t.textContent)).toEqual([]);
    cleanup();
  }
});
