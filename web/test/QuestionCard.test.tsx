import fs from 'node:fs';
import path from 'node:path';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { optionOrder, type TheoryQuestionView } from '@so/shared';
import { QuestionCard, RichText } from '../src/components/QuestionCard.tsx';
import { memoryStorage } from './storage.ts';

beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

interface Q { id: string; type: 'mcq' | 'tf'; options: string[]; correct: number[]; stem: string; spiegazione: string; sezione: string }
const dir = path.join(process.cwd(), process.cwd().endsWith('web') ? '../content/theory' : 'content/theory');
const bank = fs.readdirSync(dir).flatMap((f) => (JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as { questions: Q[] }).questions);

const view = (q: Q): TheoryQuestionView =>
  ({ id: q.id, chapter: 1, type: q.type, sezione: q.sezione, stem: q.stem, options: q.options, multiple: q.correct.length > 1, extra: false });
const question: TheoryQuestionView = {
  id: 'c01-q001', chapter: 1, type: 'mcq', sezione: '1.1', stem: 'Testo', options: ['alfa', 'beta', 'gamma', 'delta'], multiple: false, extra: false,
};
const shown = (root: ParentNode = document) => [...root.querySelectorAll('.option-body')].map((e) => e.querySelector('.rich-text')!.textContent);
const inputs = () => [...document.querySelectorAll<HTMLInputElement>('.option input')];

/** Il testo di un'opzione com'è mostrato. */
function rendered(option: string): string {
  const r = render(<RichText text={option} />);
  const text = r.container.textContent!;
  r.unmount();
  return text;
}

test('tutta la banca: cliccando per testo le risposte giuste si inviano gli indici originali, ovunque stiano', async () => {
  const moved = new Set<string>();
  for (const q of bank) {
    const texts = q.options.map(rendered);
    expect(new Set(texts).size, q.id).toBe(q.options.length);
    for (const presentation of [1, 2, 3]) {
      const grade = vi.fn(() => new Promise<never>(() => {}));
      const r = render(<QuestionCard question={view(q)} mode="practice" presentation={presentation} grade={grade} />);
      expect(shown(r.container), q.id).toEqual(optionOrder(q, presentation).map((i) => texts[i]));
      if (shown(r.container).join('\n') !== texts.join('\n')) moved.add(q.id);
      const labels = [...r.container.querySelectorAll('.option')];
      for (const c of q.correct) fireEvent.click(labels.find((l) => l.querySelector('.rich-text')!.textContent === texts[c])!.querySelector('input')!);
      fireEvent.submit(r.container.querySelector('form')!);
      expect(grade, q.id).toHaveBeenCalledWith([...q.correct].sort((a, b) => a - b));
      r.unmount();
    }
  }
  const mcq = bank.filter((q) => q.type === 'mcq').length;
  expect(moved.size).toBeGreaterThan(mcq * 0.99);
  for (const q of bank) if (q.type === 'tf') expect(moved.has(q.id), q.id).toBe(false);
}, 180_000);

test('l’esito segna le opzioni giuste per indice originale, non per posizione', () => {
  const result = { questionId: question.id, correct: false, correctIndices: [2], spiegazione: 'perché', sezione: '1.1', link: 'obsidian://x', box: 1 };
  render(<QuestionCard question={question} mode="practice" presentation={7} selected={[0]} result={result} />);
  const marked = (cls: string) => shown(document.querySelector(`.option.${cls}`)!.parentElement!.querySelector(`.option.${cls}`)!);
  expect(marked('ok')).toEqual(['gamma']);
  expect(marked('ko')).toEqual(['alfa']);
});

test('senza presentazione indicata ogni nuova comparsa cambia ordine; quella in vista non si muove', async () => {
  const orders = new Set<string>();
  for (let i = 0; i < 20; i++) {
    const r = render(<QuestionCard question={question} mode="practice" grade={async () => ({ correct: true })} />);
    const before = shown().join();
    fireEvent.click(inputs()[0]!);
    expect(shown().join()).toBe(before);
    fireEvent.click(screen.getByRole('button', { name: 'Conferma' }));
    await waitFor(() => expect(screen.getByText('Giusto.')).toBeTruthy());
    expect(shown().join()).toBe(before);
    orders.add(before);
    r.unmount();
  }
  expect(orders.size).toBeGreaterThan(5);
});

test('stessa presentazione (dopo un ricaricamento): stesso ordine e la risposta resta sulla stessa opzione', () => {
  const picked: number[][] = [];
  const first = render(<QuestionCard question={question} mode="exam" presentation="sim-1" selected={[]} onChange={(s) => picked.push(s)} />);
  const order = shown();
  fireEvent.click(inputs()[0]!);
  first.unmount();
  render(<QuestionCard question={question} mode="exam" presentation="sim-1" selected={picked[0]!} />);
  expect(shown()).toEqual(order);
  expect(inputs().map((i) => i.checked)).toEqual([true, false, false, false]);
  expect(picked[0]).toEqual([question.options.indexOf(order[0]!)]);
});

test('presentazione null: l’ordine del file; browser che non salva: si mescola lo stesso', () => {
  render(<QuestionCard question={question} mode="exam" presentation={null} />);
  expect(shown()).toEqual(question.options);
  cleanup();
  vi.stubGlobal('localStorage', { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } });
  const orders = new Set<string>();
  for (let i = 0; i < 10; i++) {
    const r = render(<QuestionCard question={question} mode="exam" />);
    orders.add(shown().join());
    r.unmount();
  }
  expect(orders.size).toBeGreaterThan(2);
});
