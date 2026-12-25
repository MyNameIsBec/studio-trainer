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
  expect(selected).toEqual({ text: 'bb', before: 'a\n', after: expect.any(String), linesAbove: 1 });
  view.dispatch({ selection: { anchor: 0 } });
  expect(selected).toBeNull();
});

/** Editor R con `onRun` che risponde quando lo decide la prova. */
function runner(value: string) {
  const ran: unknown[] = [];
  let reply: (next: number | undefined) => void = () => {};
  let busy = false;
  const onRun = (r: unknown) => {
    if (busy) return undefined;
    ran.push(r); busy = true;
    return new Promise<number | undefined>((done) => { reply = (next) => { busy = false; done(next); }; });
  };
  const { container, unmount } = render(<CodeEditor value={value} language="r" onChange={() => {}} onRun={onRun} />);
  const view = EditorView.findFromDOM(container.querySelector('.cm-editor') as HTMLElement)!;
  return {
    view, ran, unmount,
    at: (anchor: number, head = anchor) => view.dispatch({ selection: { anchor, head } }),
    enter: () => fireEvent.keyDown(view.contentDOM, { key: 'Enter', keyCode: 13, ctrlKey: true }),
    answer: async (next?: number) => { reply(next); await new Promise((r) => setTimeout(r, 0)); },
  };
}

test('Ctrl+Invio senza selezione: manda il file e la riga, e il cursore va alla successiva quando arriva la risposta', async () => {
  const value = 'a <- 1\nb <- c(\n2)\n\nc';
  const e = runner(value);
  e.at(9);
  e.enter();
  expect(e.ran).toEqual([{ source: value, line: 2 }]);
  expect(e.view.state.selection.main.head).toBe(9);
  // premuto di nuovo durante l'esecuzione: niente richiesta, niente spostamento, niente righe aggiunte
  e.enter(); e.enter();
  expect(e.ran).toHaveLength(1);
  expect(e.view.state.selection.main.head).toBe(9);
  await e.answer(5);
  expect(e.view.state.selection.main.head).toBe(value.length - 1);
  e.enter();
  expect(e.ran[1]).toEqual({ source: value, line: 5 });
  await e.answer(undefined);
  expect(e.view.state.selection.main.head).toBe(value.length - 1);
  expect(e.view.state.doc.toString()).toBe(value);
});

test('Ctrl+Invio: se nel frattempo testo o cursore cambiano, il cursore resta dov’è', async () => {
  const e = runner('a\nb\nc');
  e.enter();
  e.view.dispatch({ changes: { from: 5, insert: 'z' } });
  await e.answer(2);
  expect(e.view.state.selection.main.head).toBe(0);
  e.enter();
  e.at(1);
  await e.answer(3);
  expect(e.view.state.selection.main.head).toBe(1);
  e.enter();
  e.unmount();
  await e.answer(3);
});

test('Ctrl+Invio con una selezione: ciò che c’è prima e dopo, e il cursore non si muove', async () => {
  const e = runner('a <- 1\nbb <- 2\nc');
  e.at(7, 9);
  e.enter();
  expect(e.ran).toEqual([{ text: 'bb', before: 'a <- 1\n', after: ' <- 2\nc', linesAbove: 1 }]);
  await e.answer(3);
  expect(e.view.state.selection.main).toMatchObject({ from: 7, to: 9 });
});
