import fs from 'node:fs';
import path from 'node:path';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { ChapterPath, CodeExerciseView, ExerciseSummary, GradeReport, PathStep, SolutionView } from '@so/shared';

// Come l'editor vero, riferisce con onChange anche il testo che gli arriva da fuori.
vi.mock('../src/components/CodeEditor', async () => {
  const { useLayoutEffect, useRef } = await import('preact/hooks');
  return {
    CodeEditor: (p: { value: string; onChange(v: string): void; readOnly?: boolean }) => {
      const doc = useRef(p.value);
      useLayoutEffect(() => { if (doc.current !== p.value) { doc.current = p.value; p.onChange(p.value); } }, [p.value]);
      return <textarea value={p.value} readOnly={p.readOnly} onInput={(e) => { doc.current = (e.target as HTMLTextAreaElement).value; p.onChange(doc.current); }} />;
    },
  };
});

import { CodeExercisePage } from '../src/pages/CodeExercisePage.tsx';
import { ExerciseList, familyName } from '../src/pages/ExerciseList.tsx';
import { memoryStorage } from './storage.ts';

const view: CodeExerciseView = {
  id: 's01-conteggio-match', kind: 'script', title: 'Conteggio match', chapter: 14, family: 'grep',
  trace: 'Stampa il numero di match(es) nel file.', originalTrace: 'Testo originale della prova',
  starter: '#!/bin/bash\n# TODO\n', language: 'bash', fileName: 'script.sh', hintCount: 3,
  source: { note: '14 - Linux - Scripting', section: '14.2', link: 'obsidian://open?vault=AppuntiObsidian&file=14' },
};
const report: GradeReport = {
  exerciseId: view.id, kind: 'script', outcome: 'fail', durationMs: 5,
  checks: [
    { name: 'ok: stdout', passed: true, severity: 'error', message: 'ok' },
    { name: 'stdout caso 2', passed: false, severity: 'error', message: 'x', expected: 'A', actual: 'B' },
  ],
  warnings: [], notices: [],
};
const solution: SolutionView = { code: 'grep -c x', notes: ['nota modello', '**Deadlock:** serve `notifyAll()`'], errata: ['errata uno'] };
const list: ExerciseSummary[] = [
  { id: 'a', kind: 'script', title: 'Uno', chapter: 14, family: 'grep', exam: 'Prova finale 11/06/2026' },
  { id: 'b', kind: 'script', title: 'Due', chapter: 14, family: 'awk' },
  { id: 'c', kind: 'script', title: 'Tre', chapter: 14, family: 'grep', variant: 'thread-function' },
];

let gradeResolve: ((r: Response) => void) | null = null;
const json = (b: unknown) => new Response(JSON.stringify(b), { headers: { 'content-type': 'application/json' } });

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
  gradeResolve = null;
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
    if (url.endsWith('/grade')) return new Promise<Response>((res) => { gradeResolve = res; });
    if (url.endsWith('/solution')) return Promise.resolve(json(solution));
    if (url.includes('/api/exercises?kind=')) return Promise.resolve(json(list));
    void init;
    return Promise.resolve(json(view));
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

test('carica traccia e starter, corregge e mostra i controlli falliti', async () => {
  render(<CodeExercisePage kind="script" id="s01-conteggio-match" />);
  expect(await screen.findByText(/match\(es\)/)).toBeTruthy();
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe(view.starter);
  expect(screen.queryByRole('button', { name: 'Mostra soluzione modello' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Esegui e correggi' }));
  await waitFor(() => expect((screen.getByRole('button', { name: 'Correzione in corso…' }) as HTMLButtonElement).disabled).toBe(true));
  gradeResolve!(json(report));
  expect(await screen.findByText('Non superato')).toBeTruthy();
  expect(screen.getByText('ok: stdout')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Mostra soluzione modello' })).toBeTruthy();
  const post = (fetch as ReturnType<typeof vi.fn>).mock.calls.find((c) => String(c[0]).endsWith('/grade'))!;
  expect(JSON.parse(post[1].body)).toEqual({ source: view.starter });
});

test('la bozza sopravvive al ricaricamento', async () => {
  const first = render(<CodeExercisePage kind="script" id="s01-conteggio-match" />);
  const ta = (await first.findByRole('textbox')) as HTMLTextAreaElement;
  fireEvent.input(ta, { target: { value: 'echo bozza' } });
  expect(localStorage.getItem('draft:script:s01-conteggio-match')).toBe('echo bozza');
  first.unmount();
  render(<CodeExercisePage kind="script" id="s01-conteggio-match" />);
  await screen.findByText(/match\(es\)/);
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('echo bozza');
});

test('soluzione modello con note ed errata, link alla nota e traccia originale', async () => {
  render(<CodeExercisePage kind="script" id="s01-conteggio-match" />);
  await screen.findByText(/match\(es\)/);
  const link = screen.getByRole('link', { name: /Ripassa la nota/ }) as HTMLAnchorElement;
  expect(link.getAttribute('href')).toBe(view.source.link);
  expect(screen.getByText('Traccia originale').closest('details')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Esegui e correggi' }));
  await waitFor(() => expect(gradeResolve).not.toBeNull());
  gradeResolve!(json(report));
  fireEvent.click(await screen.findByRole('button', { name: 'Mostra soluzione modello' }));
  expect(await screen.findByText('nota modello')).toBeTruthy();
  expect(screen.getByText('errata uno')).toBeTruthy();
  expect(screen.getByText('Deadlock:').tagName).toBe('STRONG');
  expect(screen.getByText('notifyAll()').tagName).toBe('CODE');
  const areas = screen.getAllByRole('textbox') as HTMLTextAreaElement[];
  expect(areas.some((a) => a.value === 'grep -c x' && a.readOnly)).toBe(true);
});

test('elenco raggruppato per famiglia con badge', async () => {
  render(<ExerciseList kind="script" />);
  expect(await screen.findByText('Uno')).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Filtri con grep' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Filtri con awk' })).toBeTruthy();
  expect(screen.getByText('Prova finale 11/06/2026')).toBeTruthy();
  expect(screen.getByText('solo thread function')).toBeTruthy();
  expect(screen.getByRole('link', { name: /Uno/ }).getAttribute('href')).toBe('/script/a');
});

test('errore di correzione: messaggio inline, editor e report precedente restano', async () => {
  render(<CodeExercisePage kind="script" id="s01-conteggio-match" />);
  await screen.findByText(/match\(es\)/);
  fireEvent.input(screen.getByRole('textbox'), { target: { value: 'echo mio' } });
  fireEvent.click(screen.getByRole('button', { name: 'Esegui e correggi' }));
  await waitFor(() => expect(gradeResolve).not.toBeNull());
  gradeResolve!(json(report));
  await screen.findByText('Non superato');
  fireEvent.click(screen.getByRole('button', { name: 'Esegui e correggi' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Correzione in corso…' })).toBeTruthy());
  gradeResolve!(new Response('boom', { status: 500 }));
  expect((await screen.findByRole('alert')).textContent).toContain('500');
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('echo mio');
  expect(screen.getByText('Non superato')).toBeTruthy();
  expect((screen.getByRole('button', { name: 'Esegui e correggi' }) as HTMLButtonElement).disabled).toBe(false);
});

test('navigazione A→B con la risposta di A in ritardo: B e la sua bozza restano intatti', async () => {
  const viewB: CodeExerciseView = { ...view, id: 'b', title: 'Esercizio B', trace: 'Traccia di B', starter: 'starter B' };
  let resolveA: ((r: Response) => void) | null = null;
  vi.stubGlobal('fetch', vi.fn((url: string) => {
    if (url.endsWith('/script/a')) return new Promise<Response>((res) => { resolveA = res; });
    return Promise.resolve(json(viewB));
  }));
  localStorage.setItem('draft:script:b', 'bozza di B');
  const r = render(<CodeExercisePage kind="script" id="a" />);
  r.rerender(<CodeExercisePage kind="script" id="b" />);
  await screen.findByText('Traccia di B');
  resolveA!(json({ ...view, id: 'a', trace: 'Traccia di A' }));
  await new Promise((res) => setTimeout(res, 20));
  expect(screen.queryByText('Traccia di A')).toBeNull();
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('bozza di B');
  expect(localStorage.getItem('draft:script:a')).toBeNull();
  expect(localStorage.getItem('draft:script:b')).toBe('bozza di B');
});

test('navigazione durante la correzione: il pulsante di B è abilitato e il risultato tardivo di A è ignorato', async () => {
  const viewB: CodeExerciseView = { ...view, id: 'b', trace: 'Traccia di B', starter: 'starter B' };
  const viewA: CodeExerciseView = { ...view, id: 'a', trace: 'Traccia di A' };
  vi.stubGlobal('fetch', vi.fn((url: string) => {
    if (url.endsWith('/grade')) return new Promise<Response>((res) => { gradeResolve = res; });
    return Promise.resolve(json(url.endsWith('/script/b') ? viewB : viewA));
  }));
  const r = render(<CodeExercisePage kind="script" id="a" />);
  await screen.findByText('Traccia di A');
  fireEvent.click(screen.getByRole('button', { name: 'Esegui e correggi' }));
  await waitFor(() => expect(gradeResolve).not.toBeNull());
  const resolveA = gradeResolve!;
  r.rerender(<CodeExercisePage kind="script" id="b" />);
  await screen.findByText('Traccia di B');
  expect((screen.getByRole('button', { name: 'Esegui e correggi' }) as HTMLButtonElement).disabled).toBe(false);
  resolveA(json(report));
  await new Promise((res) => setTimeout(res, 20));
  expect(screen.queryByText('Non superato')).toBeNull();
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('starter B');
  expect((screen.getByRole('button', { name: 'Esegui e correggi' }) as HTMLButtonElement).disabled).toBe(false);
});

test('CodeExercisePage monitor: dopo la correzione compaiono le domande di coda', async () => {
  const monitorView: CodeExerciseView = { ...view, id: 'm01-aeroporto', kind: 'monitor', language: 'java' };
  const question = {
    id: 'c10-q002', chapter: 10, type: 'mcq', sezione: '10.2', stem: 'Può esserci deadlock?',
    options: ['sì, sempre', 'no, mai', 'solo senza notifyAll', 'dipende dalla JVM'], multiple: false, extra: false, monitor: 'm01-aeroporto',
  };
  vi.stubGlobal('fetch', vi.fn((url: string) => {
    if (url.endsWith('/grade')) return Promise.resolve(json({ ...report, exerciseId: 'm01-aeroporto', kind: 'monitor' }));
    if (url === '/api/theory/quiz?monitor=m01-aeroporto') return Promise.resolve(json([question]));
    return Promise.resolve(json(monitorView));
  }));
  render(<CodeExercisePage kind="monitor" id="m01-aeroporto" />);
  await screen.findByText(/match\(es\)/);
  expect(screen.queryByText('Deadlock e posticipazione indefinita')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Esegui e correggi' }));
  expect(await screen.findByRole('heading', { name: 'Deadlock e posticipazione indefinita' })).toBeTruthy();
  expect(screen.getByText('solo senza notifyAll')).toBeTruthy();
  expect(screen.getAllByRole('radio')).toHaveLength(4);
});

test('sezioni che servono: link alla lezione, e di nuovo sotto un esito non superato', async () => {
  const studyLinks = [{ chapter: 11, sezione: '11.1.1', title: 'Variabile condition' }, { chapter: 12, sezione: 'approfondimenti', title: 'Approfondimenti (non nel PDF)' }, { chapter: 9, sezione: '9.4', title: null }];
  const base = fetch;
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => (url.endsWith(view.id) ? Promise.resolve(json({ ...view, studyLinks })) : base(url, init))));
  render(<CodeExercisePage kind="script" id="s01-conteggio-match" />);
  expect((await screen.findByRole('link', { name: '§11.1.1 Variabile condition' })).getAttribute('href')).toBe('/studia/11/11.1.1');
  expect(screen.getByRole('link', { name: 'Approfondimenti del capitolo 12' }).getAttribute('href')).toBe('/studia/12/approfondimenti');
  expect(screen.getByRole('link', { name: '§9.4' })).toBeTruthy(); // nota non leggibile: resta il numero
  for (const [outcome, links] of [['fail', 2], ['error', 2], ['pass', 1]] as const) {
    fireEvent.click(await screen.findByRole('button', { name: 'Esegui e correggi' }));
    await screen.findByRole('button', { name: 'Correzione in corso…' });
    gradeResolve!(json({ ...report, outcome }));
    await waitFor(() => expect(screen.getAllByRole('link', { name: '§11.1.1 Variabile condition' })).toHaveLength(links));
  }
  expect(screen.queryByText(/Prima di riprovare/)).toBeNull();
});

const step = (sezione: string, status: PathStep['status']): PathStep =>
  ({ sezione, sezioni: [sezione], title: `Titolo ${sezione}`, minutes: 2, status, optional: false, questions: 0, practice: 0 });

test('aperto da una lezione: "Continua il percorso" con la prossima tappa, anche dopo averlo superato', async () => {
  const paths: ChapterPath[] = [{ chapter: 12, title: 'x', steps: [step('12.5', 'fatta'), step('12.6', 'da-fare')] }];
  const base = fetch;
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => (url === '/api/study' ? Promise.resolve(json(paths)) : base(url, init))));
  render(<CodeExercisePage kind="script" id="s01-conteggio-match" step="12/12.5" />);
  const next = await screen.findByRole('link', { name: 'Continua il percorso: §12.6 Titolo 12.6' });
  expect(next.getAttribute('href')).toBe('/studia/12/12.6');
  fireEvent.click(screen.getByRole('button', { name: 'Esegui e correggi' }));
  await waitFor(() => expect(gradeResolve).not.toBeNull());
  gradeResolve!(json({ ...report, outcome: 'pass' }));
  await screen.findByText('Superato');
  expect(screen.getByRole('link', { name: /Continua il percorso/ }).className).toBe('primary');
});

test('percorso finito o non leggibile: resta il ritorno al percorso; dall’elenco nessun link', async () => {
  const r = render(<CodeExercisePage kind="script" id="s01-conteggio-match" step="12/12.5" />); // /api/study risponde altro
  expect((await screen.findByRole('link', { name: 'Torna al percorso' })).getAttribute('href')).toBe('/studia');
  r.unmount();
  render(<CodeExercisePage kind="script" id="s01-conteggio-match" />);
  await screen.findByText(/match\(es\)/);
  expect(screen.queryByRole('link', { name: /percorso/ })).toBeNull();
  expect((fetch as ReturnType<typeof vi.fn>).mock.calls.filter((c) => c[0] === '/api/study')).toHaveLength(1);
});

const editorText = () => (screen.getByRole('textbox') as HTMLTextAreaElement).value;
const open = async () => {
  render(<CodeExercisePage kind="script" id="s01-conteggio-match" />);
  await screen.findByText(/match\(es\)/);
};

test('ricomincia da capo: chiede conferma, e il testo sostituito si riprende una volta', async () => {
  await open();
  const reset = () => screen.getByRole('button', { name: 'Ricomincia da capo' }) as HTMLButtonElement;
  expect(reset().disabled).toBe(true); // c'è già lo scheletro
  fireEvent.input(screen.getByRole('textbox'), { target: { value: 'echo mio' } });
  fireEvent.click(reset());
  expect(editorText()).toBe('echo mio');
  fireEvent.click(screen.getByRole('button', { name: 'No, tienilo' }));
  expect(editorText()).toBe('echo mio');
  expect(screen.queryByRole('button', { name: 'Sì, ricomincia' })).toBeNull();

  fireEvent.click(reset());
  fireEvent.click(screen.getByRole('button', { name: 'Sì, ricomincia' }));
  expect(editorText()).toBe(view.starter);
  expect(localStorage.getItem('draft:script:s01-conteggio-match')).toBe(view.starter);
  fireEvent.click(screen.getByRole('button', { name: 'Annulla il ripristino' }));
  expect(editorText()).toBe('echo mio');
  expect(localStorage.getItem('draft:script:s01-conteggio-match')).toBe('echo mio');
  expect(screen.queryByRole('button', { name: 'Annulla il ripristino' })).toBeNull();
});

test('suggerimenti e promemoria del tipo di esercizio', async () => {
  const base = fetch;
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => (url.startsWith('/api/promemoria/')
    ? Promise.resolve(json({ title: `Scheda ${url.split('/').at(-1)}`, markdown: `testo di ${url.split('/').at(-1)}` }))
    : base(url, init))));
  await open();
  expect(screen.getByRole('button', { name: 'Suggerimento 1 di 3' })).toBeTruthy();
  const toggle = screen.getByRole('button', { name: 'Promemoria' });
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(toggle);
  expect(await screen.findByText('testo di bash')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Scheda grep-awk' }));
  expect(screen.getByText('testo di grep-awk').closest('[hidden]')).toBeNull();
  expect(screen.getByText('testo di bash').closest('[hidden]')).toBeTruthy();
  fireEvent.click(toggle);
  expect(screen.queryByText('testo di grep-awk')).toBeNull();
});

test.each([
  ['program', 'fork-pipe', 'c-processi'], ['program', 'pthread', 'c-pthread'], ['program', 'java-thread', 'java-monitor'], ['monitor', 'monitor', 'java-monitor'],
] as const)('%s %s: promemoria %s', async (kind, family, key) => {
  const urls: string[] = [];
  vi.stubGlobal('fetch', vi.fn((url: string) => {
    urls.push(url);
    return Promise.resolve(json(url.startsWith('/api/promemoria/') ? { title: 'Scheda', markdown: 'testo' } : { ...view, kind, family, hintCount: 0 }));
  }));
  render(<CodeExercisePage kind={kind} id={view.id} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Promemoria' }));
  await screen.findByText('testo');
  expect(urls.filter((u) => u.startsWith('/api/promemoria/'))).toEqual([`/api/promemoria/${key}`]);
  expect(screen.queryByRole('button', { name: /Suggerimento/ })).toBeNull();
});

test('il titolo compare una volta sola: quello della traccia, se c’è', async () => {
  const base = fetch;
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) =>
    (url.endsWith('/con-titolo') ? Promise.resolve(json({ ...view, trace: '# Conteggio match (solo `grep`)\n\nTesto.' })) : base(url, init))));
  const r = render(<CodeExercisePage kind="script" id="con-titolo" />);
  await screen.findByText('Testo.');
  expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['Conteggio match (solo grep)']);
  r.unmount();
  render(<CodeExercisePage kind="script" id="s01-conteggio-match" />);
  expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('Conteggio match');
});

test('ogni famiglia dei contenuti ha un nome leggibile', () => {
  const root = path.join(import.meta.dirname, '../../content');
  const families = ['scripts', 'program'].flatMap((d) => fs.readdirSync(path.join(root, d)).map((e) => path.join(root, d, e, 'exercise.json')))
    .filter((f) => fs.existsSync(f)).map((f) => (JSON.parse(fs.readFileSync(f, 'utf8')) as { family: string }).family);
  expect(families.length).toBeGreaterThan(0);
  for (const f of new Set(families)) expect(familyName(f), f).not.toBe(f);
  expect(familyName('fork-pipe')).toBe('Processi: fork e pipe');
  expect(familyName('sconosciuta')).toBe('sconosciuta');
});

const KEY = 'draft:script:s01-conteggio-match';
const BACKUP = `${KEY}:prima`;
const type = (v: string) => fireEvent.input(screen.getByRole('textbox'), { target: { value: v } });
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const reset = () => { click('Ricomincia da capo'); click('Sì, ricomincia'); };
const has = (name: string) => screen.queryByRole('button', { name }) !== null;
/** Tutto ciò che il browser conserva dell'esercizio: nulla di scritto dallo studente deve uscirne. */
const stored = () => `${localStorage.getItem(KEY)}\n${localStorage.getItem(BACKUP)}`;
const UNDO = 'Annulla il ripristino';
const SWAP = 'Scambia con il testo di prima';

test('dopo il ripristino e una ricarica della pagina il testo si riprende', async () => {
  await open(); type('echo mio'); reset(); cleanup();
  await open();
  expect(editorText()).toBe(view.starter);
  click(UNDO);
  expect(editorText()).toBe('echo mio');
  expect(localStorage.getItem(KEY)).toBe('echo mio');
  expect(localStorage.getItem(BACKUP)).toBeNull();
  expect(has(UNDO)).toBe(false);
});

test('dopo il ripristino e il passaggio a un altro esercizio il testo si riprende', async () => {
  const base = fetch;
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => (url.endsWith('/script/b') ? Promise.resolve(json({ ...view, id: 'b', trace: 'Traccia di B' })) : base(url, init))));
  const r = render(<CodeExercisePage kind="script" id="s01-conteggio-match" />);
  await screen.findByText(/match\(es\)/);
  type('echo mio'); reset();
  r.rerender(<CodeExercisePage kind="script" id="b" />);
  await screen.findByText('Traccia di B');
  expect(has(UNDO)).toBe(false);
  r.rerender(<CodeExercisePage kind="script" id="s01-conteggio-match" />);
  await screen.findByText(/match\(es\)/);
  click(UNDO);
  expect(editorText()).toBe('echo mio');
});

test('scrivendo sullo scheletro il testo di prima resta: «Scambia» non perde nessuno dei due', async () => {
  await open(); type('echo vecchio'); reset(); type('echo nuovo');
  expect(has(UNDO)).toBe(false);
  click(SWAP);
  expect(editorText()).toBe('echo vecchio');
  expect(localStorage.getItem(KEY)).toBe('echo vecchio');
  click(SWAP);
  expect(editorText()).toBe('echo nuovo');
  expect(stored()).toContain('echo vecchio');
});

test('due ripristini di fila: entrambi i testi si ritrovano', async () => {
  await open(); type('echo primo'); reset(); type('echo secondo'); reset();
  click(UNDO);
  expect(editorText()).toBe('echo secondo');
  click(SWAP);
  expect(editorText()).toBe('echo primo');
  expect(stored()).toContain('echo secondo');
});

test('due schede: ripristinare da quella rimasta indietro non cancella il lavoro dell\'altra', async () => {
  await open(); type('echo di A');
  localStorage.setItem(KEY, 'echo di B, più nuovo');
  reset();
  click(UNDO);
  expect(editorText()).toBe('echo di B, più nuovo');
  click(SWAP);
  expect(editorText()).toBe('echo di A');
  expect(stored()).toContain('echo di B, più nuovo');
});

const full = () => vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new DOMException('pieno', 'QuotaExceededError'); });
const unload = () => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; };

test('memoria piena: non si ricomincia da capo, e lo si dice', async () => {
  await open(); type('echo mio');
  const spy = full();
  reset();
  expect(editorText()).toBe('echo mio');
  expect(screen.getByText(/non ricomincio da capo/)).toBeTruthy();
  expect(localStorage.getItem(KEY)).toBe('echo mio');
  spy.mockRestore();
});

test('memoria che si riempie dopo il ripristino: «Annulla» riporta il testo e la copia resta', async () => {
  await open(); type('echo mio'); reset();
  const spy = full();
  click(UNDO);
  expect(editorText()).toBe('echo mio');
  expect(localStorage.getItem(BACKUP)).toContain('echo mio');
  expect(screen.getByText(/non sta salvando/)).toBeTruthy();
  expect(unload()).toBe(true);
  spy.mockRestore();
  type('echo mio!');
  expect(screen.queryByText(/non sta salvando/)).toBeNull();
  expect(unload()).toBe(false);
});

test('memoria piena mentre si scrive: la pagina funziona, avvisa e protegge la chiusura', async () => {
  await open();
  const spy = full();
  type('echo non salvato');
  expect(editorText()).toBe('echo non salvato');
  expect(screen.getByText(/non sta salvando/)).toBeTruthy();
  expect(unload()).toBe(true);
  // tornando sull'esercizio senza ricaricare il testo c'è ancora
  cleanup(); await open();
  expect(editorText()).toBe('echo non salvato');
  spy.mockRestore();
  type('echo salvato');
  expect(unload()).toBe(false);
});

test('memoria negata: l\'esercizio si apre lo stesso, si scrive e l\'avviso c\'è', async () => {
  const spy = vi.spyOn(localStorage, 'getItem').mockImplementation(() => { throw new DOMException('negata', 'SecurityError'); });
  const spy2 = full();
  await open();
  expect(editorText()).toBe(view.starter);
  expect(screen.getByText(/non sta salvando/)).toBeTruthy();
  type('echo x');
  expect(editorText()).toBe('echo x');
  reset();
  expect(editorText()).toBe('echo x');
  spy.mockRestore(); spy2.mockRestore();
  type('echo y');
});

test('A ricomincia, B scrive altro, A annulla: il lavoro di B resta', async () => {
  await open(); type('echo di A'); reset();
  localStorage.setItem(KEY, 'lavoro nuovo di B');
  click(UNDO);
  expect(editorText()).toBe('echo di A');
  expect(stored()).toContain('lavoro nuovo di B');
  click(SWAP);
  expect(editorText()).toBe('lavoro nuovo di B');
});

test('tre testi messi da parte si ritrovano tutti a turno', async () => {
  await open(); type('uno'); reset(); type('due'); reset(); type('tre');
  const seen = [editorText()];
  for (let i = 0; i < 4; i++) { click(SWAP); seen.push(editorText()); }
  expect(new Set(seen)).toEqual(new Set(['uno', 'due', 'tre']));
});

test.each([['ripristino', () => reset()], ['«Annulla»', () => click(SWAP)]] as const)(
  'testo non salvato in A, lavoro di B nel browser: il %s non cancella quello di B', async (_name, act) => {
    await open(); type('vecchio'); reset(); type('altro');
    const spy = full();
    type('echo di A');
    spy.mockRestore();
    localStorage.setItem(KEY, 'echo di B');
    act();
    expect(stored()).toContain('echo di B');
    expect(`${stored()}\n${editorText()}`).toContain('echo di A');
  });

/** Ciò che il browser manda a questa scheda quando un'altra scrive (o toglie) una chiave. */
const otherTab = async (key: string, value: string | null) => {
  if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value);
  await act(() => { window.dispatchEvent(Object.assign(new Event('storage'), { key, newValue: value })); });
};

test('due schede: quella vecchia segue la bozza dell’altra senza riscriverla', async () => {
  await open(); type('echo vecchio');
  const spy = vi.spyOn(localStorage, 'setItem');
  await otherTab(KEY, 'echo di B');
  expect(editorText()).toBe('echo di B');
  expect(spy.mock.calls).toEqual([[KEY, 'echo di B']]); // solo la scrittura di B: nessun rimbalzo
  spy.mockRestore();
  await otherTab(KEY, null);
  expect(editorText()).toBe(view.starter);
  expect(localStorage.getItem(KEY)).toBeNull();
  type('echo poi');
  expect(localStorage.getItem(KEY)).toBe('echo poi');
});

test('due schede: un testo non salvato non viene sostituito', async () => {
  await open();
  const spy = full(); type('echo non salvato'); spy.mockRestore();
  await otherTab(KEY, 'echo di B');
  expect(editorText()).toBe('echo non salvato');
  type('a posto');
});

test('due schede: la copia messa da parte dall’altra compare e sparisce', async () => {
  await open();
  await otherTab(BACKUP, JSON.stringify(['echo di B']));
  expect(has(UNDO)).toBe(true);
  await otherTab(BACKUP, null);
  expect(has(UNDO)).toBe(false);
});

test('due schede: cambiando esercizio o chiudendo la pagina non si ascolta più quella di prima', async () => {
  const base = fetch;
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => (url.endsWith('/script/b') ? Promise.resolve(json({ ...view, id: 'b', trace: 'Traccia di B' })) : base(url, init))));
  const removed = vi.spyOn(window, 'removeEventListener');
  const r = render(<CodeExercisePage kind="script" id="s01-conteggio-match" />);
  await screen.findByText(/match\(es\)/);
  r.rerender(<CodeExercisePage kind="script" id="b" />);
  await screen.findByText('Traccia di B');
  await otherTab(KEY, 'echo del primo');
  expect(editorText()).toBe(view.starter);
  removed.mockClear();
  r.unmount();
  expect(removed.mock.calls.map((c) => c[0])).toContain('storage');
  removed.mockRestore();
});

test('fuori da R la correzione non annuncia R', async () => {
  render(<CodeExercisePage kind="script" id="s01-conteggio-match" />);
  await screen.findByText(/match\(es\)/);
  fireEvent.click(screen.getByRole('button', { name: 'Esegui e correggi' }));
  await screen.findByRole('button', { name: 'Correzione in corso…' });
  expect(screen.queryByText(/R sta lavorando/)).toBeNull();
});
