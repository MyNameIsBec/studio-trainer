import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { HintPanel } from '../src/components/HintPanel.tsx';

const json = (b: unknown) => new Response(JSON.stringify(b), { headers: { 'content-type': 'application/json' } });
let urls: string[];
let answer: (url: string) => Promise<Response>;

beforeEach(() => {
  urls = [];
  answer = (url) => Promise.resolve(json({ n: Number(url.at(-1)), text: `testo del suggerimento **${url.at(-1)}**` }));
  vi.stubGlobal('fetch', vi.fn((url: string) => { urls.push(url); return answer(url); }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

test('un suggerimento alla volta: il successivo solo dopo il precedente', async () => {
  render(<HintPanel kind="script" id="s01" count={3} />);
  expect(urls).toEqual([]);
  expect(screen.queryByText(/testo del suggerimento/)).toBeNull();
  for (const n of [1, 2, 3]) {
    expect(screen.getAllByRole('button')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: `Suggerimento ${n} di 3` }));
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(n));
  }
  expect(screen.queryByRole('button')).toBeNull();
  expect(urls).toEqual([1, 2, 3].map((n) => `/api/exercises/script/s01/hints/${n}`));
  expect(screen.getAllByRole('listitem')[0]!.querySelector('strong')?.textContent).toBe('1');
});

test('due clic mentre arriva la risposta non ne chiedono un secondo', async () => {
  let resolve!: (r: Response) => void;
  answer = () => new Promise((res) => { resolve = res; });
  render(<HintPanel kind="program" id="f01" count={3} />);
  const b = screen.getByRole('button', { name: 'Suggerimento 1 di 3' });
  fireEvent.click(b);
  fireEvent.click(b);
  resolve(json({ n: 1, text: 'primo' }));
  await screen.findByText('primo');
  expect(urls).toHaveLength(1);
});

test('errore: messaggio, e si può riprovare lo stesso', async () => {
  answer = () => Promise.resolve(new Response('no', { status: 500 }));
  render(<HintPanel kind="script" id="s01" count={3} />);
  fireEvent.click(screen.getByRole('button', { name: 'Suggerimento 1 di 3' }));
  expect((await screen.findByRole('alert')).textContent).toContain('500');
  expect((screen.getByRole('button', { name: 'Suggerimento 1 di 3' }) as HTMLButtonElement).disabled).toBe(false);
});

test('senza suggerimenti non mostra nulla', () => {
  const r = render(<HintPanel kind="monitor" id="m01" count={0} />);
  expect(r.container.textContent).toBe('');
});
