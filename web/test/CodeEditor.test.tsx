import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { EditorView } from '@codemirror/view';
import { afterEach, expect, test } from 'vitest';
import { CodeEditor } from '../src/components/CodeEditor.tsx';

afterEach(cleanup);

// jsdom non impagina: Range non ha getClientRects, che CodeMirror usa per misurare le righe.
Range.prototype.getClientRects ??= () => [] as unknown as DOMRectList;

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

const mount = (props: { readOnly?: boolean } = {}) => {
  const { container } = render(<CodeEditor value={'int a;'} language="c" onChange={() => {}} {...props} />);
  const view = EditorView.findFromDOM(container.querySelector('.cm-editor') as HTMLElement)!;
  /** Vero se l'editor ha usato il tasto; falso se resta al browser, che sposta il focus. */
  const key = (k: string, keyCode: number, shiftKey = false) => !fireEvent.keyDown(view.contentDOM, { key: k, keyCode, shiftKey });
  return { view, key };
};

test('Tab rientra di 4 spazi, Maiusc+Tab riporta indietro', () => {
  const { view, key } = mount();
  expect(key('Tab', 9)).toBe(true);
  expect(view.state.doc.toString()).toBe('    int a;');
  expect(key('Tab', 9, true)).toBe(true);
  expect(view.state.doc.toString()).toBe('int a;');
});

test('Esc e poi Tab esce dall’editor senza modificare il codice, e un avviso lo dice', () => {
  const { view, key } = mount();
  key('Escape', 27);
  expect(key('Tab', 9)).toBe(false);
  expect(view.state.doc.toString()).toBe('int a;');
  expect(screen.getByText(/Esc e poi Tab/)).toBeTruthy();
});

test('in sola lettura Tab non è catturato e l’avviso non c’è', () => {
  const { key } = mount({ readOnly: true });
  expect(key('Tab', 9)).toBe(false);
  expect(screen.queryByText(/Esc e poi Tab/)).toBeNull();
});

test('nome per i lettori di schermo e selezione, con le righe che la precedono', () => {
  let selected: unknown = 'mai';
  const { container } = render(<CodeEditor value={'a\nbb\nc'} language="r" label="Codice R" onChange={() => {}} onSelection={(s) => { selected = s; }} />);
  const view = EditorView.findFromDOM(container.querySelector('.cm-editor') as HTMLElement)!;
  expect(view.contentDOM.getAttribute('aria-label')).toBe('Codice R');
  view.dispatch({ selection: { anchor: 2, head: 4 } });
  expect(selected).toEqual({ text: 'bb', before: 'a\n', linesAbove: 1 });
  view.dispatch({ selection: { anchor: 0 } });
  expect(selected).toBeNull();
});

test('Ctrl+Invio esegue la selezione; senza, la riga del cursore e poi passa alla successiva', () => {
  const ran: unknown[] = [];
  const { container } = render(<CodeEditor value={'a <- 1\nbb <- 2\n\nc'} language="r" onChange={() => {}} onRun={(s) => ran.push(s)} />);
  const view = EditorView.findFromDOM(container.querySelector('.cm-editor') as HTMLElement)!;
  const enter = () => fireEvent.keyDown(view.contentDOM, { key: 'Enter', keyCode: 13, ctrlKey: true });
  view.dispatch({ selection: { anchor: 9 } });
  enter();
  expect(ran).toEqual([{ text: 'bb <- 2', before: 'a <- 1\n', linesAbove: 1 }]);
  expect(view.state.selection.main.head).toBe(15);
  // riga vuota: non si esegue nulla, si passa oltre
  enter();
  expect(ran).toHaveLength(1);
  expect(view.state.selection.main.head).toBe(16);
  view.dispatch({ selection: { anchor: 0, head: 1 } });
  enter();
  expect(ran[1]).toEqual({ text: 'a', before: '', linesAbove: 0 });
  expect(view.state.doc.toString()).toBe('a <- 1\nbb <- 2\n\nc');
});
