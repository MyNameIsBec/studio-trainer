import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { basicSetup } from 'codemirror';
import { EditorState } from '@codemirror/state';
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

/** Il testo selezionato e quante righe lo precedono. */
export interface CodeSelection { text: string; linesAbove: number }

export function CodeEditor(p: {
  value: string; language: Language; onChange(v: string): void; readOnly?: boolean;
  /** Nome dell'editor per i lettori di schermo. */
  label?: string;
  onSelection?(s: CodeSelection | null): void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const onChange = useRef(p.onChange);
  onChange.current = p.onChange;
  const onSelection = useRef(p.onSelection);
  onSelection.current = p.onSelection;

  useEffect(() => {
    const dark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: p.value,
        extensions: [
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
            const text = u.state.sliceDoc(from, to);
            onSelection.current(text.trim() ? { text, linesAbove: u.state.doc.lineAt(from).number - 1 } : null);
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
