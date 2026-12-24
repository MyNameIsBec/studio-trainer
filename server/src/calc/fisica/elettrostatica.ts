/** I 7 esercizi di «Esercizi - Elettrostatica - Campo e Potenziale». */
import type { CalcExercise } from '@so/shared';
import { COSTANTI, E_CHARGE, G, instanceFrom, K, M_E, M_P, num, qty, signed, wellConditioned } from './lib.ts';

const tex = String.raw;
const source = (n: number) => ({ note: 'Esercizi - Elettrostatica - Campo e Potenziale', section: `Esercizio ${n}` });

const nube: CalcExercise = {
  id: 'nube-temporalesca', title: 'Forza fra le cariche di una nube', chapter: 2, study: ['2.2'], source: source(1),
  law: {
    question: 'Le due zone cariche sono piccole rispetto alla loro distanza. Quale legge dà la forza?',
    options: [
      tex`$F = k\dfrac{|q_1||q_2|}{r}$`,
      tex`$F = k\dfrac{|q_1|}{r^2}$`,
      tex`$F = k\dfrac{|q_1||q_2|}{r^2}$`,
      tex`$F = \dfrac{\sigma}{2\varepsilon_0}$`,
    ],
    correct: 2,
    why: [
      'Con $r$ alla prima potenza si ottiene l\'energia potenziale della coppia, in joule, non la forza.',
      'Con una sola carica si ottiene il campo elettrico, in N/C: per la forza serve anche la carica che lo subisce.',
      'È la legge di Coulomb fra cariche puntiformi: dipende dal prodotto delle cariche e dal quadrato della distanza.',
      'È il campo di un piano carico molto esteso; qui le cariche si trattano come punti.',
    ],
  },
  instance: instanceFrom({
    original: { top: 40, bottom: -40, km: 2 },
    draw: (r) => {
      const s = r.sign();
      return { top: s * r.num(15, 60, 0.5), bottom: -s * r.num(15, 60, 0.5), km: r.num(1, 6, 0.05) };
    },
    solve: ({ top, bottom, km }) => {
      const r = km * 1e3;
      const f = K * top * bottom / r ** 2;
      return {
        text: tex`Durante un temporale la parte alta di una nube ha una carica di $${signed(top, 'C')}$ e la parte bassa una carica di $${signed(bottom, 'C')}$. Le due zone, una sopra l'altra, distano $${qty(km, 'km')}$ e si possono trattare come cariche puntiformi.

Trova la forza elettrica che agisce sulla carica **in alto**.

Usa ${COSTANTI.k}.`,
        parts: [{
          id: 'F', label: 'Componente verticale della forza sulla carica in alto (asse rivolto verso l\'**alto**: positiva se punta in su)',
          value: f, unit: 'N',
          wrong: [
            { value: -f, message: 'Il modulo è giusto, il verso no: cariche di segno opposto si attraggono, quindi quella in alto è tirata verso il basso.' },
            { value: f * r, message: 'Hai diviso per la distanza e non per il suo quadrato.' },
            { value: f * 1e6, message: 'La distanza va convertita in metri prima di elevarla al quadrato: 1 km = 10³ m, quindi un fattore 10⁶.' },
            { value: f * 1e3, message: 'La conversione da km a m va elevata al quadrato insieme alla distanza.' },
          ],
        }],
        steps: [
          tex`Distanza in metri: $r = ${qty(km, 'km')} = ${num(r)}\,\mathrm{m}$.`,
          tex`Legge di Coulomb, per il modulo: $$F = k\frac{|q_1||q_2|}{r^2} = 8{,}99\times 10^{9}\cdot\frac{${num(Math.abs(top))}\cdot ${num(Math.abs(bottom))}}{(${num(r)})^2} = ${qty(Math.abs(f), 'N')}$$`,
          tex`Verso: le cariche hanno segno opposto, quindi si attraggono. Quella in alto è tirata verso il basso: $F_y = ${qty(f, 'N')}$.`,
        ],
      };
    },
  }),
};

interface Three { q1: number; q2: number; q3: number; d1: number; d2: number }

/** Componente lungo x della forza su `q` in `x` dovuta a `other` in `y` (µC e cm). */
const coulombX = (q: number, x: number, other: number, y: number): number =>
  K * q * other * 1e-12 / ((x - y) * 1e-2) ** 2 * Math.sign(x - y);

const threeForces = ({ q1, q2, q3, d1, d2 }: Three) => {
  const [x1, x2, x3] = [0, d1, d1 + d2];
  return {
    on1: [coulombX(q1, x1, q2, x2), coulombX(q1, x1, q3, x3)] as const,
    on2: [coulombX(q2, x2, q1, x1), coulombX(q2, x2, q3, x3)] as const,
    on3: [coulombX(q3, x3, q1, x1), coulombX(q3, x3, q2, x2)] as const,
  };
};

const toward = (f: number): string => (f > 0 ? 'destra' : 'sinistra');
const pairs = (a: number, b: number): string => (a * b > 0 ? 'si respingono' : 'si attraggono');

const treCariche: CalcExercise = {
  id: 'tre-cariche-allineate', title: 'Tre cariche allineate', chapter: 2, study: ['2.2', '2.3'], source: source(2),
  law: {
    question: 'Come si trova la forza totale su una delle tre cariche?',
    options: [
      'Si calcola con Coulomb la forza dovuta a ciascuna delle altre due e si sommano le componenti, con il loro segno.',
      'Si calcola con Coulomb la forza dovuta a ciascuna delle altre due e si sommano i moduli.',
      'Si considera solo la carica più vicina, che fa da schermo all\'altra.',
      'Si sommano le altre due cariche e si mette il totale nel loro punto medio.',
    ],
    correct: 0,
    why: [
      'Vale il principio di sovrapposizione: ogni coppia agisce come se la terza carica non ci fosse, e le forze si sommano come vettori.',
      'I moduli si sommano solo se le due forze hanno lo stesso verso: va controllato ogni volta.',
      'Una carica puntiforme non fa da schermo: anche la più lontana agisce, con la sua distanza.',
      'Vale solo molto lontano dalle cariche. Qui le distanze sono confrontabili e ogni carica va trattata da sola.',
    ],
  },
  instance: instanceFrom<Three>({
    original: { q1: 6, q2: 1.5, q3: -2, d1: 3, d2: 2 },
    draw: (r) => ({
      q1: r.sign() * r.num(1, 9, 0.1), q2: r.sign() * r.num(1, 9, 0.1), q3: r.sign() * r.num(1, 9, 0.1),
      d1: r.num(2, 8, 0.1), d2: r.num(2, 8, 0.1),
    }),
    sensible: (d) => {
      const f = threeForces(d);
      return [f.on1, f.on2, f.on3].every((terms) => wellConditioned(...terms));
    },
    solve: (d) => {
      const { q1, q2, q3, d1, d2 } = d;
      const f = threeForces(d);
      const sum = ([a, b]: readonly [number, number]) => a + b;
      const [f12, f13, f23] = [Math.abs(f.on1[0]), Math.abs(f.on1[1]), Math.abs(f.on2[1])];
      const part = (n: 1 | 2 | 3, terms: readonly [number, number], near: number | null) => {
        const [a, b] = terms;
        const total = a + b;
        const flipped = Math.sign(a) === Math.sign(b) ? 'Le due forze hanno lo stesso verso: i moduli si sommano.' : 'Le due forze hanno versi opposti: i moduli si sottraggono.';
        return {
          id: `F${n}`, label: tex`Forza totale su $q_${n}$: componente lungo $x$ (positiva verso **destra**)`, value: total, unit: 'N',
          wrong: [
            { value: a - b, message: `${flipped} Il verso della forza dovuta a una delle due cariche è sbagliato.` },
            { value: b - a, message: `${flipped} Il verso della forza dovuta a una delle due cariche è sbagliato.` },
            { value: -total, message: 'Il modulo è giusto, il verso no: controlla per ogni coppia se si attrae o si respinge.' },
            // a distanze uguali non c'è una carica più vicina
            ...(near === null
              ? terms.map((value) => ({ value, message: 'Hai contato solo una delle due cariche: agisce anche l\'altra.' }))
              : [{ value: near, message: 'Hai contato solo la carica vicina: agisce anche l\'altra.' }]),
          ],
        };
      };
      const charges = [q1, q2, q3];
      const acts = (n: number, other: number) => (charges[n - 1]! * charges[other - 1]! > 0 ? 'spinge' : 'tira');
      const step = (n: number, terms: readonly [number, number], others: [number, number]) =>
        tex`Su $q_${n}$: $q_${others[0]}$ la ${acts(n, others[0])} verso ${toward(terms[0])}, $q_${others[1]}$ la ${acts(n, others[1])} verso ${toward(terms[1])}. $$F_{${n},x} = ${num(terms[0])} ${terms[1] > 0 ? '+' : '-'} ${num(Math.abs(terms[1]))} = ${qty(sum(terms), 'N')}$$ cioè $${qty(Math.abs(sum(terms)), 'N')}$ verso ${toward(sum(terms))}.`;
      return {
        text: tex`Tre cariche puntiformi stanno su una retta orizzontale; da sinistra a destra: $q_1 = ${signed(q1, 'µC')}$, $q_2 = ${signed(q2, 'µC')}$, $q_3 = ${signed(q3, 'µC')}$. La distanza fra $q_1$ e $q_2$ è $${qty(d1, 'cm')}$, quella fra $q_2$ e $q_3$ è $${qty(d2, 'cm')}$.

Trova la forza elettrica totale su ciascuna carica.

Usa ${COSTANTI.k}.`,
        parts: [part(1, f.on1, f.on1[0]), part(2, f.on2, d1 === d2 ? null : d1 < d2 ? f.on2[0] : f.on2[1]), part(3, f.on3, f.on3[1])],
        steps: [
          tex`I moduli, coppia per coppia, con le distanze in metri. Fra $q_1$ e $q_3$ la distanza è $d_1 + d_2 = ${qty(d1 + d2, 'cm')}$: $$F_{12} = k\frac{|q_1 q_2|}{d_1^2} = ${qty(f12, 'N')},\quad F_{13} = k\frac{|q_1 q_3|}{(d_1+d_2)^2} = ${qty(f13, 'N')},\quad F_{23} = k\frac{|q_2 q_3|}{d_2^2} = ${qty(f23, 'N')}$$`,
          tex`I versi: $q_1$ e $q_2$ ${pairs(q1, q2)}, $q_1$ e $q_3$ ${pairs(q1, q3)}, $q_2$ e $q_3$ ${pairs(q2, q3)}.`,
          step(1, f.on1, [2, 3]), step(2, f.on2, [1, 3]), step(3, f.on3, [1, 2]),
          'Controllo: sono tutte forze interne, quindi la somma delle tre risultanti deve essere zero.',
        ],
      };
    },
  }),
};

/** `name` ha l'articolo; `text`: come la traccia presenta la particella; `q` in unità di e. */
export interface Particle { name: string; text: string; symbol: string; m: number; q: number }

export const ELECTRON: Particle = { name: 'l\'elettrone', text: tex`un elettrone ($m = 9{,}11\times 10^{-31}\,\mathrm{kg}$)`, symbol: 'm_e', m: M_E, q: -1 };
export const PROTON: Particle = { name: 'il protone', text: tex`un protone ($m = 1{,}67\times 10^{-27}\,\mathrm{kg}$)`, symbol: 'm_p', m: M_P, q: 1 };
export const DEUTERON: Particle = { name: 'il deutone', text: tex`un deutone (carica $+e$, $m = 3{,}34\times 10^{-27}\,\mathrm{kg}$)`, symbol: 'm', m: 3.34e-27, q: 1 };
export const ALPHA: Particle = { name: 'la particella alfa', text: tex`una particella alfa (carica $+2e$, $m = 6{,}64\times 10^{-27}\,\mathrm{kg}$)`, symbol: 'm', m: 6.64e-27, q: 2 };

const droplet = (m: number, q: number): Particle => ({
  name: 'la gocciolina', symbol: 'm', m, q,
  text: tex`una gocciolina d'olio di massa $${qty(m, 'kg')}$ con ${Math.abs(q)} elettroni ${q < 0 ? 'in eccesso' : 'in meno'}`,
});

const peso: CalcExercise = {
  id: 'campo-bilancia-peso', title: 'Campo che bilancia il peso', chapter: 2, study: ['2.3'], source: source(3),
  law: {
    question: 'Quale condizione dà il campo che tiene ferma una particella carica contro il suo peso?',
    options: [
      tex`$|q|E = m$`,
      tex`$k\dfrac{|q|}{r^2} = mg$`,
      tex`$|q|E = \tfrac{1}{2}mv^2$`,
      tex`$|q|E = mg$`,
    ],
    correct: 3,
    why: [
      'A destra c\'è una massa, a sinistra una forza: manca $g$.',
      'È il campo che la particella crea intorno a sé, uguagliato a una forza: le dimensioni non tornano, e il campo da trovare è quello esterno.',
      'Una forza non può essere uguale a un\'energia; e qui la particella è ferma.',
      'La particella è in equilibrio quando la forza elettrica $qE$ e il peso $mg$ hanno lo stesso modulo e versi opposti.',
    ],
  },
  instance: instanceFrom<{ negative: Particle; positive: Particle; place: string; g: number }>({
    original: { negative: ELECTRON, positive: PROTON, place: 'sulla Terra', g: G },
    draw: (r) => {
      const [place, g] = r.pick([['sulla Terra', G], ['sulla Luna', 1.62], ['su Marte', 3.71]] as const);
      return {
        place, g,
        negative: r.pick([ELECTRON, droplet(r.num(1e-15, 9e-15, 1e-17), -r.num(2, 9, 1))]),
        positive: r.pick([PROTON, DEUTERON, ALPHA, droplet(r.num(1e-15, 9e-15, 1e-17), r.num(2, 9, 1))]),
      };
    },
    solve: ({ negative, positive, place, g }) => {
      const part = (id: string, p: Particle, other: Particle) => {
        const e = p.m * g / (p.q * E_CHARGE);
        const up = p.q > 0 ? 'La carica è positiva: la forza ha il verso del campo, che deve puntare in alto.' : 'La carica è negativa: la forza è opposta al campo, che quindi deve puntare in basso.';
        return {
          id, label: tex`${p.q < 0 ? '(a)' : '(b)'} Campo per ${p.name}: componente verticale (positiva verso l'**alto**)`, value: e, unit: 'N/C',
          wrong: [
            { value: -e, message: `Il modulo è giusto, il verso no. ${up}` },
            { value: e / g, message: 'Hai usato la massa al posto del peso: manca g.' },
            ...(Math.abs(p.q) > 1 ? [{ value: e * Math.abs(p.q), message: `La carica non è una sola carica elementare: sono ${Math.abs(p.q)}.` }] : []),
            ...(other.m !== p.m ? [{ value: other.m * g / (p.q * E_CHARGE), message: 'Hai usato la massa dell\'altra particella.' }] : []),
          ],
        };
      };
      const step = (p: Particle) => {
        const e = p.m * g / (p.q * E_CHARGE);
        const charge = Math.abs(p.q) === 1 ? 'e' : `${Math.abs(p.q)}e`;
        return tex`Per ${p.name}: $$E = \frac{${p.symbol}\,g}{${charge}} = \frac{${num(p.m)}\cdot ${num(g)}}{${num(Math.abs(p.q) * E_CHARGE)}} = ${qty(Math.abs(e), 'N/C')}$$ La carica è ${p.q > 0 ? 'positiva, quindi il campo punta verso l\'alto' : 'negativa, quindi il campo punta verso il basso'}: $E_y = ${qty(e, 'N/C')}$.`;
      };
      return {
        text: tex`Si vuole tenere sospesa una particella carica con un campo elettrico verticale, ${place} ($g = ${qty(g, 'm/s²')}$).

Trova il campo che bilancia il peso di:

- (a) ${negative.text};
- (b) ${positive.text}.

Usa ${COSTANTI.e}.`,
        parts: [part('Ea', negative, positive), part('Eb', positive, negative)],
        steps: [
          tex`Equilibrio: la forza elettrica deve puntare in alto ed essere grande quanto il peso, $|q|E = mg$, quindi $E = \dfrac{mg}{|q|}$. Il segno della carica decide solo il verso del campo.`,
          step(negative), step(positive),
        ],
      };
    },
  }),
};

const moto = (p: Particle, field: number, v: number) => {
  const a = p.q * E_CHARGE * field / p.m;
  return { a, t: v / a, d: v ** 2 / (2 * a), kJoule: 0.5 * p.m * v ** 2 };
};

const accelerato: CalcExercise = {
  id: 'protone-accelerato', title: 'Particella accelerata da un campo uniforme', chapter: 2, study: ['2.5', '2.8'], source: source(4),
  law: {
    question: 'Una carica parte da ferma in un campo elettrico uniforme. Che moto fa?',
    options: [
      tex`Uniformemente accelerato, con $a = \dfrac{E}{m}$`,
      tex`Uniformemente accelerato, con $a = \dfrac{qE}{m}$`,
      tex`Uniforme, con $v = \dfrac{qE}{m}$`,
      tex`Circolare uniforme, con $r = \dfrac{mv}{qE}$`,
    ],
    correct: 1,
    why: [
      'Il campo è forza per unità di carica: senza $q$ non è una forza.',
      'La forza $qE$ è costante, quindi per la seconda legge di Newton lo è anche l\'accelerazione: valgono le formule del moto uniformemente accelerato.',
      'Una forza costante dà un\'accelerazione costante, non una velocità costante.',
      'È il moto in un campo magnetico, dove la forza è perpendicolare alla velocità. Qui la forza ha sempre la stessa direzione.',
    ],
  },
  instance: instanceFrom({
    original: { p: PROTON, field: 640, v: 1.2e6 },
    draw: (r) => ({ p: r.pick([PROTON, DEUTERON, ALPHA]), field: r.num(200, 990, 10), v: r.num(0.4e6, 2.5e6, 0.05e6) }),
    // una distanza da laboratorio, o poco più, come nell'originale
    sensible: ({ p, field, v }) => { const { d } = moto(p, field, v); return d >= 1 && d <= 30; },
    solve: ({ p, field, v }) => {
      const { a, t, d, kJoule } = moto(p, field, v);
      const q = p.q * E_CHARGE;
      const kev = kJoule / (1e3 * E_CHARGE);
      const charge = p.q === 1 ? 'e' : `${p.q}e`;
      return {
        text: tex`In una regione c'è un campo elettrico uniforme di $${qty(field, 'N/C')}$. Una particella, inizialmente ferma, vi è lasciata libera: è ${p.text}. Il peso è trascurabile.

Trova l'accelerazione, il tempo necessario per arrivare a $${qty(v, 'm/s')}$, la distanza percorsa in quel tempo e l'energia cinetica finale.

Usa ${COSTANTI.e}.`,
        parts: [
          {
            id: 'a', label: 'Accelerazione (modulo)', value: a, unit: 'm/s²',
            wrong: [
              { value: E_CHARGE * field / M_E, message: 'Hai usato la massa dell\'elettrone.' },
              ...(p.q > 1 ? [{ value: a / p.q, message: `La carica di questa particella è ${p.q}e, non e.` }] : []),
              ...(p.m !== M_P ? [{ value: q * field / M_P, message: 'Hai usato la massa del protone.' }] : []),
            ],
          },
          {
            id: 't', label: tex`Tempo per arrivare a $v$`, value: t, unit: 's',
            wrong: [
              { value: t / 2, message: 'C\'è un fattore 2 di troppo: qui basta v = at, partendo da fermo.' },
              { value: a / v, message: 'Hai invertito il rapporto: da v = at segue t = v/a.' },
            ],
          },
          {
            id: 'd', label: 'Distanza percorsa', value: d, unit: 'm',
            wrong: [
              { value: 2 * d, message: 'Manca il fattore ½: la velocità cresce da zero, non vale v per tutto il tempo. d = v²/(2a) = ½at².' },
              { value: d / 2, message: 'C\'è un fattore ½ di troppo: d = v²/(2a) = ½at².' },
            ],
          },
          {
            id: 'K', label: 'Energia cinetica finale (in J o in eV)', value: kev, unit: 'keV',
            wrong: [
              { value: 2 * kev, message: 'Manca il fattore ½ dell\'energia cinetica: K = ½mv².' },
              { value: kev / v, message: 'La velocità va al quadrato: K = ½mv².' },
            ],
          },
        ],
        steps: [
          tex`La forza è costante, $F = qE$, quindi lo è anche l'accelerazione: $$a = \frac{qE}{m} = \frac{${charge}\,E}{m} = \frac{${num(q)}\cdot ${num(field)}}{${num(p.m)}} = ${qty(a, 'm/s²')}$$`,
          tex`Da $v = at$, partendo da ferma: $$t = \frac{v}{a} = \frac{${num(v)}}{${num(a)}} = ${qty(t, 's')}$$`,
          tex`Da $v^2 = 2ad$: $$d = \frac{v^2}{2a} = \frac{(${num(v)})^2}{2\cdot ${num(a)}} = ${qty(d, 'm')}$$`,
          tex`Energia cinetica: $$K = \tfrac{1}{2}mv^2 = \tfrac{1}{2}\cdot ${num(p.m)}\cdot(${num(v)})^2 = ${qty(kJoule, 'J')}$$ e, dividendo per $1{,}60\times 10^{-16}\,\mathrm{J/keV}$, $K = ${qty(kev, 'keV')}$.`,
          tex`Controllo: il lavoro del campo $qEd$ deve dare la stessa energia, $${qty(q * field * d, 'J')}$.`,
        ],
      };
    },
  }),
};

const piastre: CalcExercise = {
  id: 'piastre-parallele', title: 'Elettrone fra due piastre parallele', chapter: 2, study: ['2.4', '2.5'], source: source(5),
  law: {
    question: 'Fra due piastre piane e vicine, a una data differenza di potenziale, come si trova il campo?',
    options: [
      tex`$E = \Delta V\cdot d$`,
      tex`$E = k\dfrac{\Delta V}{d^2}$`,
      tex`$E = \dfrac{\Delta V}{d}$`,
      tex`$E = e\,\Delta V$`,
    ],
    correct: 2,
    why: [
      'Le dimensioni non tornano: il campo si misura in V/m, quindi la tensione va divisa per la distanza.',
      'Il quadrato della distanza compare per una carica puntiforme, non per un campo uniforme.',
      'Fra le piastre il campo è uniforme, quindi la differenza di potenziale è $Ed$.',
      'È un\'energia: il lavoro su una carica $e$ che attraversa tutta la differenza di potenziale.',
    ],
  },
  instance: instanceFrom({
    original: { mm: 5.33, volt: 600, fromPlus: 2.9 },
    draw: (r) => {
      const mm = r.num(2, 9, 0.01);
      return { mm, volt: r.num(100, 990, 10), fromPlus: r.num(0.2 * mm, 0.8 * mm, 0.01) };
    },
    solve: ({ mm, volt, fromPlus }) => {
      const field = volt / (mm * 1e-3);
      const f = E_CHARGE * field;
      const s = Number((mm - fromPlus).toPrecision(12));
      const w = f * s * 1e-3;
      return {
        text: tex`Fra due piastre piane e parallele, con cariche opposte e distanti $${qty(mm, 'mm')}$, c'è una differenza di potenziale di $${qty(volt, 'V')}$. Un elettrone si trova fra le piastre, a $${qty(fromPlus, 'mm')}$ da quella **positiva**.

Trova il campo, la forza sull'elettrone e il lavoro che una forza esterna deve compiere per portarlo lentamente fino alla piastra **negativa**.

Usa ${COSTANTI.e}.`,
        parts: [
          {
            id: 'E', label: 'Campo elettrico fra le piastre (modulo)', value: field, unit: 'V/m',
            wrong: [
              { value: volt / mm, message: 'La distanza va convertita in metri: 1 mm = 10⁻³ m.' },
              { value: volt * mm * 1e-3, message: 'Hai moltiplicato per la distanza: il campo è la tensione divisa per la distanza.' },
              { value: volt / (fromPlus * 1e-3), message: 'Conta la distanza fra le piastre, non quella dell\'elettrone: il campo è uniforme.' },
            ],
          },
          {
            id: 'F', label: 'Forza sull\'elettrone (modulo)', value: f, unit: 'N',
            wrong: [
              { value: f * 1e-3, message: 'La distanza fra le piastre va convertita in metri.' },
              { value: E_CHARGE * volt, message: 'eΔV è un\'energia: la forza è eE.' },
            ],
          },
          {
            id: 'W', label: 'Lavoro della forza esterna, con il segno', value: w, unit: 'J',
            wrong: [
              { value: -w, message: 'Questo è il lavoro del campo. L\'elettrone è respinto dalla piastra negativa: chi lo spinge là compie lavoro positivo.' },
              { value: f * fromPlus * 1e-3, message: 'Hai usato la distanza dalla piastra positiva: il tratto da percorrere è quello che manca fino alla negativa.' },
              { value: f * mm * 1e-3, message: 'L\'elettrone non parte dalla piastra positiva: percorre solo una parte della distanza.' },
            ],
          },
        ],
        steps: [
          tex`Il campo fra le piastre è uniforme: $$E = \frac{\Delta V}{d} = \frac{${num(volt)}}{${num(mm * 1e-3)}} = ${qty(field, 'V/m')}$$`,
          tex`Forza sull'elettrone: $F = eE = 1{,}60\times 10^{-19}\cdot ${num(field)} = ${qty(f, 'N')}$, diretta verso la piastra positiva.`,
          tex`Tratto fino alla piastra negativa: $s = ${num(mm)} - ${num(fromPlus)} = ${qty(s, 'mm')}$.`,
          tex`La forza esterna è opposta a quella del campo e nel verso dello spostamento, quindi il lavoro è positivo: $$W = eEs = ${num(f)}\cdot ${num(s * 1e-3)} = ${qty(w, 'J')}$$`,
        ],
      };
    },
  }),
};

const dueCariche: CalcExercise = {
  id: 'potenziale-due-cariche', title: 'Potenziale ed energia di due cariche', chapter: 2, study: ['2.4'], source: source(6),
  law: {
    question: 'Come si trova il potenziale in un punto vicino a due cariche puntiformi?',
    options: [
      tex`$V = k\dfrac{Q_1}{r_1} + k\dfrac{Q_2}{r_2}$, con i segni delle cariche`,
      tex`$V = k\dfrac{|Q_1|}{r_1} + k\dfrac{|Q_2|}{r_2}$, con i moduli`,
      tex`$V = k\dfrac{Q_1}{r_1^2} + k\dfrac{Q_2}{r_2^2}$`,
      tex`$V = k\dfrac{Q_1Q_2}{r}$`,
    ],
    correct: 0,
    why: [
      'Il potenziale è uno scalare: i contributi si sommano con il loro segno, senza direzioni.',
      'Una carica negativa dà un potenziale negativo: il segno va tenuto.',
      'Con il quadrato della distanza si ottiene il campo, che però si somma come vettore.',
      'È l\'energia potenziale della coppia, in joule: il potenziale non dipende da una carica di prova.',
    ],
  },
  instance: instanceFrom({
    original: { q1: 5, q2: -3, cm: 35 },
    draw: (r) => {
      const s = r.sign();
      return { q1: s * r.num(1, 9, 0.1), q2: r.pick([-s, -s, s]) * r.num(1, 9, 0.1), cm: r.num(10, 80, 1) };
    },
    sensible: ({ q1, q2 }) => wellConditioned(q1, q2),
    solve: ({ q1, q2, cm }) => {
      const r = cm * 1e-2;
      const v = K * (q1 + q2) * 1e-9 / (r / 2);
      const uJ = K * q1 * q2 * 1e-18 / r;
      const u = uJ * 1e9;
      const opposite = q1 * q2 < 0;
      return {
        text: tex`Due cariche puntiformi, $Q_1 = ${signed(q1, 'nC')}$ e $Q_2 = ${signed(q2, 'nC')}$, distano $${qty(cm, 'cm')}$.

Trova il potenziale nel punto a metà strada (zero all'infinito) e l'energia potenziale della coppia. Che cosa dice il segno dell'energia?

Usa ${COSTANTI.k}.`,
        parts: [
          {
            id: 'V', label: 'Potenziale nel punto medio, con il segno', value: v, unit: 'V',
            wrong: [
              { value: v / 2, message: 'Il punto medio dista da ogni carica metà della loro distanza, non tutta.' },
              ...(opposite ? [{ value: K * (Math.abs(q1) + Math.abs(q2)) * 1e-9 / (r / 2), message: 'Una carica è negativa e dà un potenziale negativo: i contributi si sommano con il segno.' }] : []),
              { value: v / (r / 2), message: 'Hai diviso per il quadrato della distanza: quello è il campo, il potenziale va come 1/r.' },
            ],
          },
          {
            id: 'U', label: 'Energia potenziale della coppia, con il segno', value: u, unit: 'nJ',
            wrong: [
              { value: -u, message: opposite ? 'Il segno si tiene: cariche opposte danno energia negativa.' : 'Il segno si tiene: cariche dello stesso segno danno energia positiva.' },
              { value: 2 * u, message: 'Fattore 2: la coppia si conta una volta sola, e la distanza è quella fra le due cariche, non la metà.' },
              { value: u / r, message: 'Hai diviso per il quadrato della distanza: l\'energia va come 1/r.' },
            ],
          },
        ],
        steps: [
          tex`Il punto medio dista $r/2 = ${qty(cm / 2, 'cm')}$ da ogni carica. I potenziali si sommano con il segno: $$V = \frac{k}{r/2}(Q_1 + Q_2) = \frac{8{,}99\times 10^{9}}{${num(r / 2)}}\cdot(${num(q1)} ${q2 < 0 ? '-' : '+'} ${num(Math.abs(q2))})\times 10^{-9} = ${qty(v, 'V')}$$`,
          tex`Per l'energia conta la distanza fra le cariche: $$U = k\frac{Q_1Q_2}{r} = 8{,}99\times 10^{9}\cdot\frac{(${num(q1 * 1e-9)})\cdot(${num(q2 * 1e-9)})}{${num(r)}} = ${qty(uJ, 'J')} = ${qty(u, 'nJ')}$$`,
          opposite
            ? tex`Il segno negativo dice che la coppia è legata: per allontanare le cariche fino all'infinito bisogna fornire $${qty(Math.abs(u), 'nJ')}$ dall'esterno.`
            : tex`Il segno positivo dice che le cariche si respingono: per avvicinarle dall'infinito si è speso un lavoro di $${qty(u, 'nJ')}$, che il sistema restituisce se le si lascia libere.`,
        ],
      };
    },
  }),
};

interface Shell { q: number; shell: number; a: number; b: number; c: number; r: [number, number, number, number] }

/** Campo radiale di una carica (µC) a distanza r (cm). */
const radial = (q: number, r: number): number => K * q * 1e-6 / (r * 1e-2) ** 2;

const guscio: CalcExercise = {
  id: 'sfera-e-guscio', title: 'Sfera conduttrice dentro un guscio conduttore', chapter: 3, study: ['3.4', '3.3'], source: source(7),
  law: {
    question: 'La distribuzione ha simmetria sferica. Come si trova il campo a distanza $r$ dal centro, fuori dal metallo?',
    options: [
      tex`$E = k\dfrac{q_{\mathrm{tot}}}{r^2}$, con tutta la carica, a qualunque $r$`,
      tex`$E = \dfrac{\sigma}{2\varepsilon_0}$, con la densità della superficie più vicina`,
      tex`$E = k\dfrac{q_{\mathrm{int}}}{r}$, con la carica racchiusa`,
      tex`$E = k\dfrac{q_{\mathrm{int}}}{r^2}$, con la carica racchiusa dalla sfera di raggio $r$`,
    ],
    correct: 3,
    why: [
      'La carica più esterna di $r$ non contribuisce: un guscio sferico non crea campo al suo interno.',
      'È il campo di un piano molto esteso, non di una sfera.',
      'Con $1/r$ si ha un potenziale, non un campo.',
      'È il teorema di Gauss su una sfera di raggio $r$: conta solo la carica interna, come se fosse nel centro.',
    ],
  },
  instance: instanceFrom<Shell>({
    original: { q: 8, shell: -4, a: 2, b: 4, c: 5, r: [1, 3, 4.5, 7] },
    draw: (d) => {
      const [a, b, c] = [d.num(1.5, 4, 0.1), d.num(5, 8, 0.1), d.num(9, 12, 0.1)];
      const s = d.sign();
      return {
        q: s * d.num(2, 12, 0.1), shell: d.pick([-s, -s, s]) * d.num(2, 12, 0.1), a, b, c,
        r: [d.num(0.3 * a, 0.8 * a, 0.1), d.num(a + 0.4, b - 0.4, 0.1), d.num(b + 0.3, c - 0.3, 0.1), d.num(c + 1, 25, 0.1)],
      };
    },
    sensible: ({ q, shell }) => wellConditioned(q, shell),
    solve: ({ q, shell, a, b, c, r: [r1, r2, r3, r4] }) => {
      const total = q + shell;
      const between = radial(q, r2);
      const outside = radial(total, r4);
      const reversed = (field: number) => `Il modulo è giusto, il verso no: la carica racchiusa è ${field > 0 ? 'positiva, quindi il campo è uscente' : 'negativa, quindi il campo è entrante'}.`;
      const label = (x: string, r: number) => tex`(${x}) $r = ${qty(r, 'cm')}$: componente radiale (positiva se **uscente**)`;
      return {
        text: tex`Due conduttori hanno lo stesso centro. Quello interno è una sfera piena di raggio $${qty(a, 'cm')}$, con carica $${signed(q, 'µC')}$; quello esterno è un guscio sferico spesso, che va da $${qty(b, 'cm')}$ a $${qty(c, 'cm')}$ dal centro, con carica totale $${signed(shell, 'µC')}$.

Trova il campo elettrico alle quattro distanze dal centro indicate sotto.

Usa ${COSTANTI.k}.`,
        parts: [
          {
            id: 'Ea', label: label('a', r1), value: 0, unit: 'N/C',
            wrong: [
              { value: radial(q, r1), message: 'Il punto è dentro il metallo della sfera: la carica sta sulla superficie, quindi la sfera di raggio r non ne racchiude.' },
              { value: radial(q, a) * r1 / a, message: 'Così è per una sfera isolante carica in tutto il volume. In un conduttore la carica sta sulla superficie.' },
            ],
          },
          {
            id: 'Eb', label: label('b', r2), value: between, unit: 'N/C',
            wrong: [
              { value: radial(total, r2), message: 'Fra la sfera e il guscio conta solo la carica della sfera: quella del guscio è più esterna.' },
              { value: 0, message: 'Qui non c\'è metallo: il campo è quello della sfera interna.' },
              { value: -between, message: reversed(between) },
            ],
          },
          {
            id: 'Ec', label: label('c', r3), value: 0, unit: 'N/C',
            wrong: [
              { value: radial(q, r3), message: 'Il punto è dentro il metallo del guscio: sulla sua superficie interna c\'è una carica opposta a quella della sfera, che annulla il campo.' },
              { value: radial(total, r3), message: 'Il punto è dentro il metallo del guscio: in un conduttore in equilibrio il campo è nullo.' },
            ],
          },
          {
            id: 'Ed', label: label('d', r4), value: outside, unit: 'N/C',
            wrong: [
              { value: radial(q, r4), message: 'All\'esterno conta tutta la carica racchiusa: anche quella del guscio.' },
              { value: radial(shell, r4), message: 'All\'esterno conta tutta la carica racchiusa: anche quella della sfera interna.' },
              { value: -outside, message: reversed(outside) },
            ],
          },
        ],
        steps: [
          tex`(a) $r = ${qty(r1, 'cm')}$ è dentro la sfera conduttrice: in equilibrio il campo nel metallo è nullo, $E = 0$.`,
          tex`(b) Fra sfera e guscio la carica racchiusa è solo quella della sfera, e il campo è ${between > 0 ? 'uscente' : 'entrante'}: $$E = k\frac{q}{r^2} = 8{,}99\times 10^{9}\cdot\frac{${num(q * 1e-6)}}{(${num(r2 * 1e-2)})^2} = ${qty(between, 'N/C')}$$`,
          tex`(c) $r = ${qty(r3, 'cm')}$ è nel metallo del guscio: $E = 0$. Per questo sulla superficie interna del guscio si trova una carica $${signed(-q, 'µC')}$.`,
          tex`(d) Fuori da tutto la carica racchiusa è $${num(q)} ${shell < 0 ? '-' : '+'} ${num(Math.abs(shell))} = ${qty(total, 'µC')}$, e il campo è ${outside > 0 ? 'uscente' : 'entrante'}: $$E = k\frac{q_{\mathrm{int}}}{r^2} = 8{,}99\times 10^{9}\cdot\frac{${num(total * 1e-6)}}{(${num(r4 * 1e-2)})^2} = ${qty(outside, 'N/C')}$$`,
        ],
      };
    },
  }),
};

export const ELETTROSTATICA: CalcExercise[] = [nube, treCariche, peso, accelerato, piastre, dueCariche, guscio];
