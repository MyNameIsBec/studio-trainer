/** Legge i conti scritti nei passaggi: chi li rifà con i numeri che vede deve arrivare a una risposta accettata. */

/** Il valore di un'espressione numerica in LaTeX; `null` se contiene simboli. */
export function evaluate(tex: string): number | null {
  // funzioni: seno e coseno di un angolo in gradi, arcoseno in gradi, logaritmo ed esponenziale di un numero
  let s = tex.replaceAll('{,}', '.')
    .replace(/\\(sin|cos)\s*([\d.]+)\^\\circ/g, 'Math.$1($2*Math.PI/180)').replace(/\\arcsin\(([^()]*)\)/g, '(180/Math.PI*Math.asin($1))')
    .replace(/\\ln\(([^()]*)\)/g, 'Math.log($1)').replace(/(^|[^\d.])e\^\{([^{}]*)\}/g, '$1Math.exp($2)').replace(/\^\\circ/g, '')
    .replace(/\\(?:left|right|,|!|;)/g, '').replace(/\\[dt]frac/g, '\\frac')
    .replace(/\\times\s*10\^\{(-?\d+)\}/g, 'e$1').replace(/\)\s*e(?=-?\d)/g, ')*1e').replace(/\\cdot/g, '*').replace(/\\pi/g, '(Math.PI)').replaceAll('[', '(').replaceAll(']', ')');
  s = s.replace(/\^\{([^{}]*)\}/g, '**($1)');
  // le frazioni più interne per prime
  for (let before = ''; before !== s;) {
    before = s;
    s = s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '(($1)/($2))').replace(/\\sqrt\{([^{}]*)\}/g, 'Math.sqrt($1)');
  }
  s = s.replace(/\^(\d)/g, '**$1').replace(/(\d|\))\s*\(/g, '$1*(').replace(/\)\s*(\d)/g, ')*$1').replace(/^\s*-\s*(.*)$/s, '0-$1');
  if (!/^[\d\s.+\-*/()e]*$/.test(s.replace(/Math\.\w+/g, '')) || !/\d/.test(s)) return null;
  return Number(new Function(`return (${s});`)());
}

const UNIT = /(?:\\,)?\\mathrm\{([^{}]*)\}/;
const unitText = (tex: string): string => tex.replace(/\\cdot\s*/g, '·').replace(/\\mu\s*/g, 'µ').replace(/\\Omega\s*/g, 'Ω');

export interface Chain {
  /** Il risultato in fondo alla catena di uguaglianze, come mostrato, e la sua unità. */
  result: number;
  unit: string;
  /** I conti che lo precedono, rifatti con i numeri mostrati, ciascuno con la sua unità. */
  sums: { value: number; unit: string }[];
}

/** Le catene «simboli = conto = risultato» di un passaggio. */
export function chains(step: string): Chain[] {
  const formulas = [...step.matchAll(/\$\$([\s\S]+?)\$\$|\$([^$]+)\$/g)].map((m) => m[1] ?? m[2]!);
  return formulas.flatMap((f) => f.split(/,\s*\\quad/)).flatMap((f) => {
    const pieces = f.split('=');
    const last = pieces.at(-1)!;
    const result = evaluate(last.replace(UNIT, ''));
    if (pieces.length < 2 || result === null) return [];
    // un conto senza unità ha quella del primo risultato che lo segue
    const unitFrom = (i: number): string => unitText(pieces.slice(i).map((p) => UNIT.exec(p)?.[1]).find((u) => u !== undefined) ?? '');
    const sums = pieces.slice(0, -1).flatMap((p, i) => {
      if (!/\\[dt]?frac|\\cdot|(?:[\d}]|\\circ)\s*[-+/]\s*\d|\)/.test(p)) return [];
      const value = evaluate(p.replace(UNIT, ''));
      return value === null ? [] : [{ value, unit: unitFrom(i) }];
    });
    return [{ result, unit: unitFrom(pieces.length - 1), sums }];
  });
}
