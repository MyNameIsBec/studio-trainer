/**
 * Una formula TeX detta in italiano, per il nome accessibile di una domanda e delle sue opzioni.
 * Conosce solo ciò che serve alle domande: davanti a un comando ignoto restituisce il sorgente, che si capisce comunque.
 */
const WORDS: Record<string, string> = {
  times: 'per', cdot: 'per', pm: 'più o meno', propto: 'proporzionale a', approx: 'circa', neq: 'diverso da', ne: 'diverso da',
  le: 'minore o uguale a', leq: 'minore o uguale a', ge: 'maggiore o uguale a', geq: 'maggiore o uguale a', gg: 'molto maggiore di', ll: 'molto minore di',
  to: 'tende a', infty: 'infinito', parallel: 'parallelo', perp: 'perpendicolare', circ: 'gradi', nabla: 'nabla', partial: 'derivata parziale',
  int: 'integrale di', oint: 'integrale chiuso di', sum: 'somma di', sin: 'seno di', cos: 'coseno di', tan: 'tangente di', ln: 'logaritmo naturale di', log: 'logaritmo di',
  varepsilon: 'epsilon', epsilon: 'epsilon', alpha: 'alfa', beta: 'beta', gamma: 'gamma', delta: 'delta', Delta: 'delta maiuscola', theta: 'theta', kappa: 'kappa',
  lambda: 'lambda', mu: 'mi', nu: 'ni', pi: 'pi greco', rho: 'ro', sigma: 'sigma', tau: 'tau', phi: 'fi', varphi: 'fi', Phi: 'fi maiuscola', chi: 'chi',
  omega: 'omega', Omega: 'omega maiuscola',
};
const SIGNS: Record<string, string> = { '=': 'uguale a', '+': 'più', '-': 'meno', '/': 'fratto', '<': 'minore di', '>': 'maggiore di', '*': 'per', '|': 'barra' };
const ACCENTS: Record<string, string> = { vec: 'vettore', hat: 'versore' };
const POWERS: Record<string, string> = { 2: 'al quadrato', 3: 'al cubo', gradi: 'gradi' };

class Unknown extends Error {}

export function spokenFormula(tex: string): string {
  const tokens: string[] = tex.match(/\\(?:[a-zA-Z]+|[\s\S])|\d+(?:(?:\{,\}|[.,])\d+)*|\s+|[\s\S]/g) ?? [];
  let at = 0;
  const skipSpaces = () => { while (/^\s+$/.test(tokens[at] ?? '')) at++; };

  /** Il testo di `\mathrm{m/s}` e simili: sono unità o parole, non prodotti di variabili. */
  const plain = (): string => {
    skipSpaces();
    const end = tokens.indexOf('}', at);
    if (tokens[at] !== '{' || end < 0) throw new Unknown();
    const source = tokens.slice(at + 1, end);
    const inside = source.map((t) => (/^\\[,; ]$/.test(t) ? ' ' : t === '\\mu' ? 'micro' : t === '\\Omega' ? 'ohm' : t === '\\cdot' ? ' per ' : t));
    if (inside.some((t) => /[\\{]/.test(t))) throw new Unknown();
    at = end + 1;
    const said = inside.join('');
    // Solo le unità con un prodotto (N·m²/C²) si dicono per intero: le altre hanno già il loro nome.
    return !source.includes('\\cdot') ? said : said.replace(/ {2,}/g, ' ').replace(/\^([23])/g, (_, n: string) => ` ${POWERS[n]!}`);
  };

  /** Un esponente o un pedice: se dentro c'è un'operazione, si dice dove finisce. Un solo segno davanti (10^{-19}) non conta. */
  const script = (end: string): string => {
    const from = at;
    const inside = one();
    const source = tokens.slice(from, at).join('').replace(/^\s*\{\s*[-+]/, '');
    return /[-+=/<>*]|\\(?:times|cdot|pm)\b/.test(source) ? `${inside}, ${end}` : inside;
  };

  /** Un gruppo fra graffe, o il solo elemento che segue. */
  const one = (): string => {
    skipSpaces();
    const t = tokens[at++];
    if (t === undefined || t === '}') throw new Unknown();
    if (t === '{') {
      const inside = many();
      if (tokens[at++] !== '}') throw new Unknown();
      return inside;
    }
    if (t === '^') {
      const power = script('fine esponente');
      return POWERS[power] ?? `alla ${power}`;
    }
    if (t === '_') {
      skipSpaces();
      // "max", "eq", "int": è una parola, non un prodotto.
      const word = /^\{[a-zA-Z]{2,}\}/.test(tokens.slice(at).join(''));
      return `pedice ${word ? plain() : script('fine pedice')}`;
    }
    if (!t.startsWith('\\')) return SIGNS[t] ?? t.replace('{,}', ',');
    const name = t.slice(1);
    if (/^[,;!: ]$/.test(name) || name === 'left' || name === 'right') return '';
    if (name === 'frac' || name === 'dfrac') return `frazione ${one()} fratto ${one()}, fine frazione`;
    if (name === 'sqrt') {
      const inside = one();
      return `radice di ${inside}${inside.includes(' ') ? ', fine radice' : ''}`;
    }
    if (ACCENTS[name]) return `${ACCENTS[name]} ${one()}`;
    if (name === 'mathrm' || name === 'text') return plain();
    // La f.e.m. si scrive con la E corsiva: detta solo «E» sarebbe il campo elettrico.
    if (name === 'mathcal') return one().replace(/^E$/, 'f.e.m. E');
    if (name === 'Omega' && /^\d/.test(tokens.slice(0, at - 1).findLast((x) => !/^(?:\s+|\\[,;!: ])$/.test(x)) ?? '')) return 'ohm';
    if (!Object.hasOwn(WORDS, name)) throw new Unknown();
    return WORDS[name]!;
  };

  const many = (): string => {
    const parts: string[] = [];
    for (skipSpaces(); at < tokens.length && tokens[at] !== '}'; skipSpaces()) parts.push(one());
    return parts.filter((p) => p.trim() !== '').join(' ').replace(/ (?=[,;)])/g, '').replace(/\( /g, '(');
  };

  try {
    const spoken = many();
    return at === tokens.length ? spoken : tex;
  } catch (e) {
    if (e instanceof Unknown) return tex;
    throw e;
  }
}
