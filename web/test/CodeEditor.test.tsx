import { cleanup, render } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { EditorView } from '@codemirror/view';
import { afterEach, expect, test } from 'vitest';
import { CodeEditor } from '../src/components/CodeEditor.tsx';

afterEach(cleanup);

test('un tasto premuto tra il render e gli effetti non viene cancellato', async () => {
  let changes = 0;
  function Host() {
    const [code, setCode] = useState('');
    // oltre 50 si smette di aggiornare: con il difetto i due valori si rincorrono all'infinito
    return <CodeEditor value={code} language="c" onChange={(v) => { if (++changes < 50) setCode(v); }} />;
  }
  const { container } = render(<Host />);
  const view = EditorView.findFromDOM(container.querySelector('.cm-editor') as HTMLElement)!;
  const type = (s: string) => view.dispatch({ changes: { from: view.state.doc.length, insert: s } });
  type('a');
  await Promise.resolve(); await Promise.resolve(); // render fatto, effetti non ancora
  type('b');
  await new Promise((r) => setTimeout(r, 300));
  expect(view.state.doc.toString()).toBe('ab');
  expect(changes).toBe(2);
});
