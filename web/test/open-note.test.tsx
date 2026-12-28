import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { obsidianLink } from '@so/shared';
import { openNotes } from '../src/open-note.ts';
import { NotePage } from '../src/pages/NotePage.tsx';

const LINK = obsidianLink('Statistica/ANOVA con R.md');
const reply = (status: number, body: unknown) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })));
const go = vi.fn();
const leave = vi.fn();
let stop: () => void;
beforeEach(() => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
  const open = openNotes(go, leave);
  document.addEventListener('click', open);
  stop = () => document.removeEventListener('click', open);
});
afterEach(() => { stop(); cleanup(); vi.unstubAllGlobals(); vi.clearAllMocks(); });
const click = (href: string): boolean => { render(<a href={href}><b>nota</b></a>); return fireEvent.click(screen.getByText('nota')); };

test('senza vault il collegamento apre la nota inclusa, nella sua materia', async () => {
  reply(200, { vault: false, title: 'ANOVA con R', prefix: '/statistica', text: '' });
  expect(click(LINK)).toBe(false);
  await waitFor(() => expect(go).toHaveBeenCalledWith('/statistica/nota?file=Statistica%2FANOVA%20con%20R'));
  expect(leave).not.toHaveBeenCalled();
});

test('con il vault, o senza risposta, si apre Obsidian come prima', async () => {
  reply(200, { vault: true });
  click(LINK);
  await waitFor(() => expect(leave).toHaveBeenCalledWith(LINK));
  cleanup();
  vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
  click(LINK);
  await waitFor(() => expect(leave).toHaveBeenCalledTimes(2));
  expect(go).not.toHaveBeenCalled();
});

test('gli altri collegamenti non si toccano', () => {
  reply(200, { vault: true });
  expect(click('#sezione')).toBe(true);
  expect(fetch).not.toHaveBeenCalled();
});

test('la pagina della nota: testo senza intestazione, immagini dichiarate mancanti; nota non inclusa', async () => {
  reply(200, { vault: false, title: 'Esami', prefix: '', text: '---\ntags: [x]\n---\n## Prova\n\n![[foto.jpeg]]\n\nTesto' });
  render(<NotePage file="Esami" />);
  await screen.findByRole('heading', { name: 'Esami' });
  expect(screen.getByRole('heading', { name: 'Prova' })).toBeTruthy();
  expect(document.body.textContent).toContain('immagine non inclusa');
  expect(document.body.textContent).not.toContain('tags');
  cleanup();
  reply(404, { error: 'non è fra quelle incluse' });
  render(<NotePage file="Altra" />);
  expect((await screen.findByRole('alert')).textContent).toContain('non è fra quelle incluse');
});
