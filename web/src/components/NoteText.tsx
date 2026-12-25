import { createContext, type ComponentChildren, type JSX } from 'preact';
import { useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Tokens } from 'marked';
import { isSafeHref, keyTerms, parseNote, wikilinkHref, type NoteToken } from '../note-markdown.ts';
import { spokenFormula } from '../spoken-formula.ts';
import { subjectKey, useSubject } from '../subject.ts';

const COVER_KEY = 'studia:copri-termini';

export interface NoteTextProps {
  text: string;
  /** false: testo in chiaro e senza comandi, per rileggere dopo un errore. */
  cover?: boolean;
  /** Il testo dà il nome a un comando (il punto accanto a una casella): le formule si dicono a parole, come in `RichText`. */
  naming?: boolean;
}

const Naming = createContext(false);

/** Testo di una nota con i termini chiave coperti, da ricordare prima di scoprirli. */
export function NoteText({ text, cover = true, naming = false }: NoteTextProps) {
  const coverKey = subjectKey(useSubject().id, COVER_KEY);
  const { tokens, terms, numbers } = useMemo(() => {
    const parsed = parseNote(text);
    const found = keyTerms(parsed);
    return { tokens: parsed, terms: found, numbers: new Map([...found].map((t, i) => [t, i + 1])) };
  }, [text]);
  const [enabled, setEnabled] = useState(() => localStorage.getItem(coverKey) !== 'no');
  const [revealed, setRevealed] = useState<ReadonlySet<NoteToken>>(new Set());
  const last = useRef<NoteToken | null>(null);

  const hidden = cover && enabled ? [...terms].filter((t) => !revealed.has(t)) : [];
  const toggle = () => {
    localStorage.setItem(coverKey, enabled ? 'no' : 'si');
    last.current = null;
    setRevealed(new Set());
    setEnabled(!enabled);
  };
  const reveal = (t: NoteToken) => {
    last.current = t;
    setRevealed(new Set([...revealed, t]));
  };
  const allOrNone = () => {
    last.current = null;
    setRevealed(hidden.length > 0 ? new Set(terms) : new Set());
  };

  const strong = (t: NoteToken, children: ComponentChildren): JSX.Element => {
    if (hidden.includes(t)) return <Cover key="coperto" number={numbers.get(t)!} length={(t as Tokens.Strong).text.length} onReveal={() => reveal(t)} />;
    // Il pulsante sparisce: il focus passa al termine, così lo si legge e con Tab si va al prossimo.
    return <strong key="visibile" data-scoperto={terms.has(t) && cover && enabled ? '' : undefined} tabIndex={last.current === t ? -1 : undefined} ref={(el) => { if (el && last.current === t) { last.current = null; el.tabIndex = -1; el.focus({ preventScroll: true }); } }}>{children}</strong>;
  };

  return (
    <div class="note">
      {cover && terms.size > 0 && (
        <>
        {/* La riga resta, vuota: scoprendo l'ultimo termine il testo non deve saltare. */}
        <p class="hint">{hidden.length > 0 ? 'I termini chiave sono coperti: prova a dirli a mente, poi scoprili.' : '\u00a0'}</p>
        <div class="note-tools">
          <label><input type="checkbox" checked={enabled} onChange={toggle} /> Copri i termini chiave</label>
          {enabled && <button type="button" onClick={allOrNone}>{hidden.length > 0 ? `Scopri tutti (${hidden.length})` : 'Copri di nuovo'}</button>}
        </div>
        </>
      )}
      <div class="markdown"><Naming.Provider value={naming}>{renderAll(tokens, strong)}</Naming.Provider></div>
    </div>
  );
}

function Cover({ number, length, onReveal }: { number: number; length: number; onReveal(): void }) {
  return <button type="button" class="cover" aria-label={`Termine ${number} coperto, scopri`} style={{ width: `${Math.min(24, Math.max(4, length))}ch` }} onClick={onReveal} />;
}

type Strong = (t: NoteToken, children: ComponentChildren) => JSX.Element;

const renderAll = (tokens: NoteToken[] | undefined, strong: Strong): ComponentChildren =>
  (tokens ?? []).map((t, i) => <Node key={i} token={t} strong={strong} />);

function Node({ token, strong }: { token: NoteToken; strong: Strong }): JSX.Element | null {
  const inner = () => renderAll('tokens' in token ? token.tokens : undefined, strong);
  switch (token.type) {
    case 'space': case 'def': return null;
    case 'paragraph': return <p>{inner()}</p>;
    case 'text': case 'escape': return <>{'tokens' in token && token.tokens ? inner() : (token as Tokens.Text).text}</>;
    case 'strong': return strong(token, inner());
    case 'em': return <em>{inner()}</em>;
    case 'del': return <del>{inner()}</del>;
    case 'br': return <br />;
    case 'hr': return <hr />;
    case 'codespan': return <code>{(token as Tokens.Codespan).text}</code>;
    case 'code': {
      const { lang, text } = token as Tokens.Code;
      return lang === 'mermaid' ? <Diagram source={text} /> : <pre><code>{text}</code></pre>;
    }
    case 'blockquote': return <blockquote>{inner()}</blockquote>;
    case 'heading': {
      // Il titolo della pagina è l'unico h1.
      const Tag = `h${Math.max(2, (token as Tokens.Heading).depth)}` as 'h2';
      const { text } = token as Tokens.Heading;
      const lab = /^(\d+)\.\s/.exec(text)?.[1];
      return <Tag data-sezione={lab ? `lab.${lab}` : /^\d+(\.\d+)*(?=\s)/.exec(text)?.[0]}>{inner()}</Tag>;
    }
    case 'list': {
      const { ordered, start, items } = token as Tokens.List;
      const children = items.map((item, i) => <li key={i}>{renderAll(item.tokens, strong)}</li>);
      return ordered ? <ol start={start === '' ? 1 : start}>{children}</ol> : <ul>{children}</ul>;
    }
    case 'table': {
      const { header, rows } = token as Tokens.Table;
      return (
        <div class="table-scroll">
          <table>
            <thead><tr>{header.map((c, i) => <th key={i} scope="col">{renderAll(c.tokens, strong)}</th>)}</tr></thead>
            <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{renderAll(c.tokens, strong)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      );
    }
    case 'link': {
      const { href } = token as Tokens.Link;
      return isSafeHref(href) ? <a href={href}>{inner()}</a> : <>{inner()}</>;
    }
    case 'wikilink': {
      const { target, label } = token as Tokens.Generic;
      return <WikiLink target={target} label={label} />;
    }
    case 'formula': return <NoteFormula tex={(token as Tokens.Generic).tex} source={token.raw} />;
    case 'formulaBlock': return <NoteFormula tex={(token as Tokens.Generic).tex} source={token.raw.trim()} display />;
    default: return <span data-unknown={token.type}>{token.raw}</span>;
  }
}

function NoteFormula(props: { tex: string; source: string; display?: boolean }) {
  return <Formula {...props} label={useContext(Naming) ? spokenFormula(props.tex) : undefined} />;
}

function WikiLink({ target, label }: { target: string; label: string }) {
  return <a href={wikilinkHref(target, label, useSubject())}>{label}</a>;
}

/** Carica una volta sola; se fallisce, il tentativo dopo riprova. */
function lazy<T>(load: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | null = null;
  return () => (pending ??= load().catch((e: unknown) => { pending = null; throw e; }));
}
const loadKatex = lazy(async () => (await Promise.all([import('katex'), import('katex/dist/katex.min.css')]))[0].default);
const loadMermaid = lazy(async () => (await import('mermaid')).default);

/**
 * Senza `label` lo screen reader legge ed esplora il MathML di KaTeX: va bene nel testo. Quel MathML però non dà un
 * nome a un comando (un'opzione di sola formula resterebbe muta): lì serve `label`, che lo sostituisce.
 */
export function Formula({ tex, source, display = false, label }: { tex: string; source: string; display?: boolean; label?: string }) {
  const [html, setHtml] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    setHtml(null); setFailed(false);
    loadKatex().then((katex) => katex.renderToString(tex, { displayMode: display, throwOnError: true, strict: 'ignore' })).then(
      (h) => { if (alive) setHtml(h); },
      () => { if (alive) setFailed(true); },
    );
    return () => { alive = false; };
  }, [tex, display]);
  const hidden = label === undefined ? undefined : true;
  const drawn = html !== null
    ? <span class="formula" aria-hidden={hidden} dangerouslySetInnerHTML={{ __html: html }} />
    : <code class={failed ? 'formula-source' : 'formula-pending'} aria-hidden={hidden}>{source}</code>;
  return label === undefined ? drawn : <span role="math" aria-label={label}>{drawn}</span>;
}

const DARK = '(prefers-color-scheme: dark)';
let diagrams = 0;

function Diagram({ source }: { source: string }) {
  const [svg, setSvg] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [dark, setDark] = useState(() => window.matchMedia?.(DARK).matches ?? false);
  useEffect(() => {
    const query = window.matchMedia?.(DARK);
    const update = () => setDark(query.matches);
    query?.addEventListener('change', update);
    return () => query?.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    let alive = true;
    setFailed(false);
    loadMermaid().then((mermaid) => {
      mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', suppressErrorRendering: true, theme: dark ? 'dark' : 'neutral' });
      return mermaid.render(`diagramma-${++diagrams}`, source);
    }).then(
      (r) => { if (alive) setSvg(r.svg); },
      () => { if (alive) { setSvg(null); setFailed(true); } },
    );
    return () => { alive = false; };
  }, [source, dark]);
  if (svg !== null) return <div class="diagram" dangerouslySetInnerHTML={{ __html: svg }} />;
  return (
    <>
      {failed && <p class="hint">Diagramma non disegnabile: ecco il sorgente.</p>}
      <pre class={failed ? undefined : 'diagram-pending'}><code>{source}</code></pre>
    </>
  );
}
