import { marked } from 'marked';

/** Rende markdown locale (contenuti del repo, fidati) come HTML. */
export function Markdown({ text }: { text: string }) {
  return <div class="markdown" dangerouslySetInnerHTML={{ __html: marked.parse(text, { async: false }) }} />;
}
