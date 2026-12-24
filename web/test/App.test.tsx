import { cleanup, render, screen, waitFor } from '@testing-library/preact';
import { expect, test, vi } from 'vitest';
import { App } from '../src/App.tsx';

test('nav con le sezioni', () => {
  window.history.pushState(null, '', '/so');
  render(<App />);
  for (const l of ['Teoria', 'Script', 'C / Thread', 'Monitor', 'Simulazione', 'Numerici', 'Dashboard'])
    expect(screen.getByRole('link', { name: l })).toBeTruthy();
  // La home carica il piano: non deve restare montata nel test dopo.
  cleanup();
});

test('rotte della teoria: elenco, capitolo, insieme extra', async () => {
  const urls: string[] = [];
  vi.stubGlobal('fetch', vi.fn((url: string) => {
    urls.push(url);
    const body = url.endsWith('/chapters') ? { chapters: [], extraSets: [] } : [];
    return Promise.resolve(new Response(JSON.stringify(body)));
  }));
  for (const [path, api] of [
    ['/teoria', '/api/theory/chapters'],
    ['/teoria/capitolo/7', '/api/theory/quiz?chapter=7&size=10'],
    ['/teoria/extra/extra', '/api/theory/quiz?set=extra&size=10'],
    ['/teoria/capitolo/7?ripasso=1', '/api/theory/quiz?chapter=7&size=10&ripasso=1'],
    ['/teoria/extra/extra?ripasso=1', '/api/theory/quiz?set=extra&size=10&ripasso=1'],
  ]) {
    window.history.pushState(null, '', path);
    const r = render(<App />);
    await waitFor(() => expect(urls).toContain(api));
    r.unmount();
  }
  vi.unstubAllGlobals();
  window.history.pushState(null, '', '/');
});
