import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { basicSetup } from 'codemirror';
import { EditorState, Prec } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { indentWithTab } from '@codemirror/commands';
import { StreamLanguage, indentUnit, type LanguageSupport } from '@codemirror/language';
import { r } from '@codemirror/legacy-modes/mode/r';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import { cpp } from '@codemirror/lang-cpp';
import { java } from '@codemirror/lang-java';
import { oneDark } from '@codemirror/theme-one-dark';

type Language = 'bash' | 'c' | 'java' | 'r';

function languageExtension(language: Language): LanguageSupport | StreamLanguage<unknown> {
  if (language === 'bash') return StreamLanguage.define(shell);
  if (language === 'r') return StreamLanguage.define(r);
  return language === 'c' ? cpp() : java();
}

/**
 * CodeMirror misura l'altezza delle righe solo se l'editor è sullo schermo; aperto più in basso usa una stima e i
 * numeri di riga restano sfasati. Lo si porta sullo schermo, invisibile, per la sola prima misura.
 */
function measureOnScreen(host: HTMLElement, v: EditorView): void {
  const { width } = host.getBoundingClientRect();
  host.style.cssText = `position:fixed;top:0;left:0;width:${width}px;visibility:hidden`;
  v.coordsAtPos(0); // misura subito, prima che il browser disegni
  host.style.cssText = '';
}

/** Il testo scelto, ciò che lo precede e lo segue, e quante righe ci sono sopra. */
export interface CodeSelection { text: string; before: string; after: string; linesAbove: number }
/** Ctrl+Invio senza selezione: tutto il testo e la riga del cursore; quale istruzione sia lo decide R. */
export interface CursorLine { source: string; line: number }
export type CodeRun = CodeSelection | CursorLine;

const selectionOf = (state: EditorState, from: number, to: number): CodeSelection =>
  ({ text: state.sliceDoc(from, to), before: state.sliceDoc(0, from), after: state.sliceDoc(to), linesAbove: state.doc.lineAt(from).number - 1 });

/** Come in RStudio: esegue la selezione, o l'istruzione del cursore e poi porta il cursore alla successiva. */
function runFrom(v: EditorView, onRun: (run: CodeRun) => Promise<number | undefined> | undefined): void {
  const { doc, selection } = v.state;
  const { from, to, empty, head } = selection.main;
  if (!empty) { void onRun(selectionOf(v.state, from, to)); return; }
  void onRun({ source: doc.toString(), line: doc.lineAt(head).number })?.then((next) => {
    // solo se nel frattempo lo studente non ha scritto né spostato il cursore (e l'editor c'è ancora)
    if (next === undefined || !v.dom.isConnected || !v.state.doc.eq(doc) || !v.state.selection.eq(selection) || next > doc.lines) return;
    v.dispatch({ selection: { anchor: doc.line(next).from }, scrollIntoView: true });
  });
}

export function CodeEditor(p: {
  value: string; language: Language; onChange(v: string): void; readOnly?: boolean;
  /** Nome dell'editor per i lettori di schermo. */
  label?: string;
  onSelection?(s: CodeSelection | null): void;
  /**
   * Se c'è, Ctrl+Invio (Cmd su Mac) esegue la selezione o l'istruzione del cursore. Risponde con la riga a cui portare il
   * cursore; `undefined` se non esegue (un'esecuzione è già in corso).
   */
  onRun?(run: CodeRun): Promise<number | undefined> | undefined;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const onChange = useRef(p.onChange);
  onChange.current = p.onChange;
  const onSelection = useRef(p.onSelection);
  onSelection.current = p.onSelection;
  const onRun = useRef(p.onRun);
  onRun.current = p.onRun;

  useEffect(() => {
    const dark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: p.value,
        extensions: [
          // prima di basicSetup, che con Ctrl+Invio aggiunge una riga vuota
          ...(p.onRun ? [Prec.highest(keymap.of([{ key: 'Mod-Enter', run: (v) => { runFrom(v, (s) => onRun.current?.(s)); return true; } }]))] : []),
          basicSetup,
          keymap.of([indentWithTab]), // Esc e poi Tab esce: lo gestisce già CodeMirror
          indentUnit.of('    '), // come gli scheletri
          languageExtension(p.language),
          ...(dark ? [oneDark] : []),
          EditorState.readOnly.of(p.readOnly ?? false),
          ...(p.label ? [EditorView.contentAttributes.of({ 'aria-label': p.label })] : []),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) onChange.current(u.state.doc.toString());
            if (!onSelection.current || !(u.selectionSet || u.docChanged)) return;
            const { from, to } = u.state.selection.main;
            onSelection.current(u.state.sliceDoc(from, to).trim() ? selectionOf(u.state, from, to) : null);
          }),
        ],
      }),
    });
    view.current = v;
    measureOnScreen(host.current!, v);
    return () => { v.destroy(); view.current = null; };
  }, [p.language, p.readOnly]);

  // Valore cambiato dall'esterno (es. altra bozza): allinea il documento. Subito dopo il render, non dopo il
  // disegno: con un tasto premuto nel frattempo `p.value` sarebbe già vecchio e cancellerebbe quel carattere.
  useLayoutEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== p.value) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: p.value } });
  }, [p.value]);

  return (
    <>
      <div class="code-editor" ref={host} />
      {!p.readOnly && <p class="hint editor-hint">Tab e Maiusc+Tab spostano il rientro; Esc e poi Tab esce dall’editor.</p>}
    </>
  );
}
