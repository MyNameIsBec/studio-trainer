/** Quanto dura un testo detto a voce: le parole, e per ogni formula i simboli che si pronunciano. */
const WORDS_PER_MINUTE = 130;

const SILENT = /\\(?:mathrm|vec|hat|mathcal|left|right|displaystyle|quad|qquad|[,;!: ])(?![a-z])/g;
const formulaWords = (tex: string): number => (tex.replace(SILENT, ' ').match(/\\[a-zA-Z]+|\d+(?:\{,\}\d+)?|[a-zA-Z]|[=+\-/<>]/g) ?? []).length;

export function speakingMinutes(markdown: string): number {
  let formulas = 0;
  const text = markdown.replace(/\$\$?([^$]+)\$\$?/g, (_, tex: string) => { formulas += formulaWords(tex); return ' '; });
  return ((text.match(/[\p{L}\d]+/gu) ?? []).length + formulas) / WORDS_PER_MINUTE;
}
