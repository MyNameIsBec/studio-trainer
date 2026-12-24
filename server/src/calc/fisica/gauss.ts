/** Gli 8 esercizi di «Esercizi - Gauss, Condensatori e Dielettrici». */
import type { CalcExercise } from '@so/shared';
import { COSTANTI, distinct, EPS0, instanceFrom, K, num, qty, signed } from './lib.ts';

const tex = String.raw;
const source = (n: number) => ({ note: 'Esercizi - Gauss, Condensatori e Dielettrici', section: `Esercizio ${n}` });
const LETTERS = ['a', 'b', 'c', 'd'];

const anello: CalcExercise = {
  id: 'anello-carico', title: 'Campo sull\'asse di un anello', chapter: 2, study: ['2.3'], source: source(1),
  law: {
    question: 'Quanto vale il campo sull\'asse di un anello di raggio $a$ e carica $Q$, a distanza $x$ dal centro?',
    options: [
      tex`$E = \dfrac{kQ}{x^2}$`,
      tex`$E = \dfrac{kQx}{(x^2+a^2)^{3/2}}$`,
      tex`$E = \dfrac{kQ}{x^2+a^2}$`,
      tex`$E = \dfrac{kQ}{\sqrt{x^2+a^2}}$`,
    ],
    correct: 1,
    why: [
      'Vale solo per $x \\gg a$, quando l\'anello sembra un punto. Vicino al centro darebbe un campo enorme, che invece è nullo.',
      'Ogni pezzetto dista $\\sqrt{x^2+a^2}$ dal punto, e del suo campo resta solo la componente lungo l\'asse, cioè la frazione $x/\\sqrt{x^2+a^2}$.',
      'La distanza è giusta, ma così si sommano i moduli: le componenti perpendicolari all\'asse si annullano, e manca il fattore $x/\\sqrt{x^2+a^2}$.',
      'È il potenziale sull\'asse, non il campo.',
    ],
  },
  instance: instanceFrom({
    original: { a: 10, q: 75, x: [1, 5, 30, 100] },
    draw: (r) => {
      const a = r.num(5, 20, 0.5);
      return { a, q: r.num(10, 95, 0.5), x: [r.num(0.1 * a, 0.2 * a, 0.1), r.num(0.4 * a, 0.7 * a, 0.1), r.num(2 * a, 4 * a, 0.5), r.num(10 * a, 13 * a, 1)] };
    },
    solve: ({ a, q, x: xs }) => {
      const at = (cm: number) => {
        const [x, r2] = [cm * 1e-2, (cm ** 2 + a ** 2) * 1e-4];
        const kq = K * q * 1e-6;
        return { x, r2, field: kq * x / r2 ** 1.5, point: kq / x ** 2, moduli: kq / r2, noX: kq / r2 ** 1.5 };
      };
      return {
        text: tex`Un anello sottile di raggio $${qty(a, 'cm')}$ ha una carica di $${signed(q, 'µC')}$ distribuita in modo uniforme.

Trova il modulo del campo elettrico sull'asse dell'anello, alle quattro distanze $x$ dal centro indicate sotto.

Usa ${COSTANTI.k}.`,
        parts: xs.map((cm, i) => {
          const { field, point, moduli, noX } = at(cm);
          return {
            id: `E${LETTERS[i]}`, label: tex`(${LETTERS[i]}) $x = ${qty(cm, 'cm')}$: modulo del campo`, value: field, unit: 'N/C',
            // a dieci raggi le formule approssimate danno il valore vero entro il 2%, com'è giusto: lì non sono errori
            wrong: distinct(field, [
              { value: point, message: 'Hai trattato l\'anello come una carica puntiforme: vale solo molto lontano. La distanza da ogni pezzetto è √(x²+a²).' },
              { value: moduli, message: 'Hai sommato i moduli: conta solo la componente lungo l\'asse, quindi manca il fattore x/√(x²+a²).' },
              { value: noX, message: 'A numeratore manca x.' },
            ]),
          };
        }),
        steps: [
          tex`Ogni pezzetto di anello dista $\sqrt{x^2+a^2}$ dal punto sull'asse. Le componenti perpendicolari all'asse si annullano a coppie; resta quella lungo l'asse: $$E = \frac{kQx}{(x^2+a^2)^{3/2}}$$`,
          ...xs.map((cm, i) => {
            const { x, field } = at(cm);
            return tex`(${LETTERS[i]}) $x = ${num(x)}\,\mathrm{m}$: $$E = \frac{8{,}99\times 10^{9}\cdot ${num(q * 1e-6)}\cdot ${num(x)}}{\left[(${num(x)})^2+(${num(a * 1e-2)})^2\right]^{3/2}} = ${qty(field, 'N/C')}$$`;
          }),
          tex`Controllo: il campo è nullo nel centro, cresce fino a $x = a/\sqrt{2} = ${qty(a / Math.SQRT2, 'cm')}$ e poi diminuisce; lontano tende a $kQ/x^2$.`,
        ],
      };
    },
  }),
};

const flusso: CalcExercise = {
  id: 'flusso-superficie-piana', title: 'Flusso attraverso una superficie ruotata', chapter: 3, study: ['3.1'], source: source(2),
  law: {
    question: 'Quanto vale il flusso di un campo uniforme attraverso una superficie piana di area $A$?',
    options: [
      tex`$\Phi = EA\cos\theta$, con $\theta$ fra il campo e la superficie`,
      tex`$\Phi = EA$, qualunque sia l'orientamento`,
      tex`$\Phi = EA\cos\theta$, con $\theta$ fra il campo e la normale alla superficie`,
      tex`$\Phi = \dfrac{E}{A}\cos\theta$, con $\theta$ fra il campo e la normale`,
    ],
    correct: 2,
    why: [
      'L\'angolo si misura dalla normale. Dal piano della superficie servirebbe il seno: è lo scambio più comune.',
      'Una superficie parallela al campo non è attraversata da nessuna linea: l\'orientamento conta.',
      'È il prodotto scalare $\\vec E\\cdot\\vec A$, e il vettore $\\vec A$ è perpendicolare alla superficie.',
      'Il flusso cresce con l\'area: più superficie, più linee di campo.',
    ],
  },
  instance: instanceFrom({
    original: { area: 3.2, field: 6.2e5 },
    draw: (r) => ({ area: r.num(0.4, 8, 0.05), field: r.num(1e5, 9.9e5, 1e4) }),
    solve: ({ area, field }) => {
      const flux = field * area;
      return {
        text: tex`Una superficie piana di area $${qty(area, 'm²')}$ si può ruotare in un campo elettrico uniforme di $${qty(field, 'N/C')}$.

Trova il flusso del campo attraverso la superficie quando il campo è (a) **perpendicolare** alla superficie, (b) **parallelo** alla superficie. In (a) la normale è scelta nel verso del campo.`,
        parts: [
          {
            id: 'perp', label: '(a) Flusso con il campo perpendicolare alla superficie', value: flux, unit: 'N·m²/C',
            wrong: [
              { value: 0, message: 'Hai misurato l\'angolo dalla superficie. Va misurato dalla normale: se il campo è perpendicolare alla superficie, θ = 0 e il flusso è massimo.' },
              { value: field / area, message: 'Hai diviso per l\'area: il flusso è E·A.' },
            ],
          },
          {
            id: 'par', label: '(b) Flusso con il campo parallelo alla superficie', value: 0, unit: 'N·m²/C',
            wrong: [
              { value: flux, message: 'Hai misurato l\'angolo dalla superficie. Va misurato dalla normale: se il campo è parallelo alla superficie, θ = 90° e nessuna linea la attraversa.' },
            ],
          },
        ],
        steps: [
          tex`Il flusso è $\Phi = \vec E\cdot\vec A = EA\cos\theta$, con $\theta$ fra il campo e la **normale** alla superficie.`,
          tex`(a) Campo perpendicolare alla superficie, cioè lungo la normale: $\theta = 0$ e $$\Phi = EA = ${num(field)}\cdot ${num(area)} = ${qty(flux, 'N·m²/C')}$$`,
          tex`(b) Campo parallelo alla superficie, cioè perpendicolare alla normale: $\theta = 90^\circ$, $\cos\theta = 0$ e $\Phi = 0$.`,
        ],
      };
    },
  }),
};

const cubo: CalcExercise = {
  id: 'carica-in-un-cubo', title: 'Carica al centro di un cubo', chapter: 3, study: ['3.2', '3.1'], source: source(3),
  law: {
    question: 'Da che cosa dipende il flusso totale del campo elettrico attraverso una superficie chiusa?',
    options: [
      tex`Solo dalla carica interna: $\Phi = \dfrac{q_{\mathrm{int}}}{\varepsilon_0}$`,
      tex`Dalla carica interna e dall'area: $\Phi = \dfrac{q_{\mathrm{int}}A}{\varepsilon_0}$`,
      tex`Dalla carica interna e dalla distanza: $\Phi = k\dfrac{q_{\mathrm{int}}}{r^2}$`,
      tex`Da tutte le cariche, interne ed esterne: $\Phi = \dfrac{q_{\mathrm{tot}}}{\varepsilon_0}$`,
    ],
    correct: 0,
    why: [
      'È il teorema di Gauss: forma e dimensioni della superficie non contano, e nemmeno il punto interno in cui sta la carica.',
      'Una superficie più grande è attraversata dalle stesse linee, solo più rade.',
      'È il campo di una carica puntiforme a distanza $r$, non un flusso.',
      'Le linee di una carica esterna entrano ed escono: il loro flusso totale è zero.',
    ],
  },
  instance: instanceFrom({
    original: { q: 170, side: 80 },
    draw: (r) => ({ q: r.sign() * r.num(20, 900, 10), side: r.num(10, 95, 5) }),
    solve: ({ q, side }) => {
      const total = q * 1e-6 / EPS0;
      const face = total / 6;
      const area = (side * 1e-2) ** 2;
      return {
        text: tex`Al centro di un cubo di spigolo $${qty(side, 'cm')}$ c'è una carica puntiforme di $${signed(q, 'µC')}$.

Trova il flusso del campo elettrico attraverso una faccia e attraverso tutta la superficie del cubo. Che cosa cambierebbe se la carica, restando dentro il cubo, non fosse nel centro?

Usa ${COSTANTI.eps0}.`,
        parts: [
          {
            id: 'faccia', label: '(a) Flusso attraverso una faccia (positivo se **uscente**)', value: face, unit: 'N·m²/C',
            wrong: [
              { value: total, message: 'Questo è il flusso attraverso tutto il cubo: per simmetria a ogni faccia ne tocca un sesto.' },
              { value: total / 4, message: 'Le facce del cubo sono sei, non quattro.' },
              { value: K * q * 1e-6 / (side * 0.5e-2) ** 2 * area, message: 'Hai moltiplicato l\'area per il campo nel centro della faccia, ma sulla faccia il campo non è uniforme: usa Gauss e la simmetria.' },
            ],
          },
          {
            id: 'totale', label: '(b) Flusso attraverso tutto il cubo (positivo se **uscente**)', value: total, unit: 'N·m²/C',
            wrong: [
              { value: face, message: 'Questo è il flusso attraverso una faccia sola.' },
              { value: total * 6 * area, message: 'L\'area non entra nel flusso totale: per Gauss conta solo la carica interna.' },
            ],
          },
        ],
        steps: [
          tex`Teorema di Gauss sul cubo: $$\Phi = \frac{q_{\mathrm{int}}}{\varepsilon_0} = \frac{${num(q * 1e-6)}}{8{,}85\times 10^{-12}} = ${qty(total, 'N·m²/C')}$$ Lo spigolo non serve.`,
          tex`La carica è nel centro, quindi le sei facce sono equivalenti: $\Phi_{\mathrm{faccia}} = \dfrac{\Phi}{6} = \dfrac{${num(total)}}{6} = ${qty(face, 'N·m²/C')}$.`,
          'Se la carica si sposta restando dentro il cubo, il flusso totale non cambia, perché dipende solo dalla carica interna. Cambia invece la parte che tocca a ciascuna faccia.',
        ],
      };
    },
  }),
};

const piano: CalcExercise = {
  id: 'piano-carico', title: 'Campo di un grande piano carico', chapter: 3, study: ['3.3'], source: source(4),
  law: {
    question: 'Quanto vale il campo vicino a un grande piano isolante con densità di carica $\\sigma$?',
    options: [
      tex`$E = \dfrac{\sigma}{\varepsilon_0}$`,
      tex`$E = k\dfrac{\sigma}{r^2}$`,
      tex`$E = \dfrac{\sigma}{2\pi\varepsilon_0 r}$`,
      tex`$E = \dfrac{\sigma}{2\varepsilon_0}$`,
    ],
    correct: 3,
    why: [
      'Vale sulla superficie di un conduttore, dove il campo c\'è da una parte sola, o fra due piani con cariche opposte.',
      'Il campo di un piano molto esteso è uniforme: non dipende dalla distanza.',
      'Somiglia al campo di un filo, che diminuisce con la distanza; per un piano la distanza non conta.',
      'Il flusso esce da tutte e due le basi del cilindro gaussiano: $2EA = \\sigma A/\\varepsilon_0$.',
    ],
  },
  instance: instanceFrom({
    original: { sigma: 9 },
    draw: (r) => ({ sigma: r.sign() * r.num(1, 40, 0.1) }),
    solve: ({ sigma }) => {
      const field = sigma * 1e-6 / (2 * EPS0);
      return {
        text: tex`Un piano orizzontale isolante, molto esteso, ha una densità superficiale di carica uniforme $\sigma = ${signed(sigma, 'µC/m²')}$.

Trova il campo elettrico appena **sopra** il piano, lontano dai bordi.

Usa ${COSTANTI.eps0}.`,
        parts: [{
          id: 'E', label: 'Componente verticale del campo sopra il piano (positiva verso l\'**alto**)', value: field, unit: 'N/C',
          wrong: [
            { value: 2 * field, message: 'Manca il fattore 2: σ/ε₀ vale per un conduttore o fra due piani opposti. Un piano solo manda metà del flusso per parte.' },
            { value: -field, message: 'Il modulo è giusto, il verso no: il campo esce da una carica positiva ed entra in una negativa.' },
          ],
        }],
        steps: [
          'Si prende come superficie di Gauss un cilindro che attraversa il piano, con le basi parallele a esso. Il campo è perpendicolare al piano: attraversa le due basi e non la superficie laterale.',
          tex`Teorema di Gauss: $2EA = \dfrac{\sigma A}{\varepsilon_0}$, quindi, per il modulo, $$E = \frac{|\sigma|}{2\varepsilon_0} = \frac{${num(Math.abs(sigma) * 1e-6)}}{2\cdot 8{,}85\times 10^{-12}} = ${qty(Math.abs(field), 'N/C')}$$`,
          tex`La carica è ${sigma > 0 ? 'positiva: il campo esce dal piano, e sopra punta verso l\'alto' : 'negativa: il campo entra nel piano, e sopra punta verso il basso'}. $E_y = ${qty(field, 'N/C')}$.`,
        ],
      };
    },
  }),
};

const filamento: CalcExercise = {
  id: 'filamento-e-cilindro', title: 'Filamento carico dentro un cilindro', chapter: 3, study: ['3.3', '3.2'], source: source(5),
  law: {
    question: 'Vicino alla metà di un filamento lungo, a distanza $r$ molto minore della lunghezza, quanto vale il campo?',
    options: [
      tex`$E = k\dfrac{Q}{r^2}$`,
      tex`$E = \dfrac{\lambda}{2\pi\varepsilon_0 r}$`,
      tex`$E = \dfrac{\lambda}{2\varepsilon_0}$`,
      tex`$E = \dfrac{\lambda}{4\pi\varepsilon_0 r^2}$`,
    ],
    correct: 1,
    why: [
      'Tratta tutta la carica come un punto: varrebbe solo a distanze molto maggiori della lunghezza.',
      'Visto da vicino il filamento sembra infinito: per Gauss, su un cilindro di lunghezza $\\ell$, $E\\cdot 2\\pi r\\ell = \\lambda\\ell/\\varepsilon_0$.',
      'Ricorda il campo di un piano, che non dipende dalla distanza; quello di un filo sì.',
      'Con $\\lambda$ al posto della carica le dimensioni non tornano: il campo di un filo va come $1/r$.',
    ],
  },
  instance: instanceFrom({
    original: { length: 7, q: 2, height: 2, radius: 10 },
    draw: (r) => ({ length: r.num(4, 10, 0.1), q: r.num(1, 9, 0.05), height: r.num(1, 6, 0.1), radius: r.num(4, 15, 0.5) }),
    solve: ({ length, q, height, radius }) => {
      const lambda = q * 1e-6 / length;
      const [r, h] = [radius * 1e-2, height * 1e-2];
      const field = lambda / (2 * Math.PI * EPS0 * r);
      const flux = lambda * h / EPS0;
      return {
        text: tex`Lungo un filo dritto e sottile di $${qty(length, 'm')}$ è distribuita in modo uniforme una carica di $${signed(q, 'µC')}$. A metà del filo è infilato un tubo di cartone scarico, coassiale al filo, di raggio $${qty(radius, 'cm')}$ e lungo $${qty(height, 'cm')}$; il tubo e i due cerchi che lo chiudono formano un cilindro.

Con le approssimazioni opportune, trova il campo sulla superficie laterale del cilindro e il flusso totale attraverso il cilindro.

Usa ${COSTANTI.eps0}.`,
        parts: [
          {
            id: 'E', label: '(a) Campo sulla superficie laterale (modulo)', value: field, unit: 'N/C',
            wrong: [
              { value: K * q * 1e-6 / r ** 2, message: 'Hai trattato il filamento come una carica puntiforme: da così vicino va trattato come un filo infinito.' },
              { value: field / 2, message: 'Manca un fattore 2: 1/(2πε₀) è 2k, non k.' },
              { value: field * length, message: 'Hai usato la carica totale al posto della densità λ = Q/L.' },
            ],
          },
          {
            id: 'flusso', label: '(b) Flusso totale attraverso il cilindro', value: flux, unit: 'N·m²/C',
            wrong: [
              { value: q * 1e-6 / EPS0, message: 'Il cilindro non racchiude tutta la carica, ma solo quella del tratto di filamento che sta al suo interno: λ per l\'altezza.' },
              { value: field * (2 * Math.PI * r * h + 2 * Math.PI * r ** 2), message: 'Sulle basi il campo è parallelo alla superficie: lì il flusso è nullo, conta solo la superficie laterale.' },
            ],
          },
        ],
        steps: [
          tex`Densità lineare di carica: $\lambda = \dfrac{Q}{L} = \dfrac{${num(q * 1e-6)}}{${num(length)}} = ${qty(lambda, 'C/m')}$.`,
          tex`Il raggio del cilindro è molto minore della lunghezza del filamento, che quindi vicino al centro si può considerare infinito: $$E = \frac{\lambda}{2\pi\varepsilon_0 r} = \frac{${num(lambda)}}{2\pi\cdot 8{,}85\times 10^{-12}\cdot ${num(r)}} = ${qty(field, 'N/C')}$$`,
          tex`Per il flusso basta il teorema di Gauss, con la sola carica dentro il cilindro: $$\Phi = \frac{\lambda h}{\varepsilon_0} = \frac{${num(lambda)}\cdot ${num(h)}}{8{,}85\times 10^{-12}} = ${qty(flux, 'N·m²/C')}$$`,
          tex`Controllo: $E\cdot 2\pi r h$ dà lo stesso valore; sulle basi il campo è parallelo alla superficie e il flusso è nullo.`,
        ],
      };
    },
  }),
};

const sfera: CalcExercise = {
  id: 'sfera-isolante', title: 'Sfera isolante carica nel volume', chapter: 3, study: ['3.3'], source: source(6),
  law: {
    question: 'Quanto vale il campo **dentro** una sfera isolante di raggio $R$, carica in modo uniforme nel volume?',
    options: [
      tex`$E = k\dfrac{Q}{r^2}$: diminuisce con $r$`,
      tex`$E = 0$`,
      tex`$E = \dfrac{\rho r}{3\varepsilon_0}$: cresce con $r$`,
      tex`$E = k\dfrac{Q}{R^2}$: uguale in tutto il volume`,
    ],
    correct: 2,
    why: [
      'Vale fuori. Dentro, la carica più esterna di $r$ non contribuisce.',
      'Vale per un conduttore, dove la carica sta tutta sulla superficie. Qui è distribuita nel volume.',
      'La sfera di raggio $r$ racchiude solo la carica $\\rho\\,\\tfrac{4}{3}\\pi r^3$: divisa per $r^2$, resta una crescita lineare.',
      'È il valore sulla superficie: più dentro la carica racchiusa è minore.',
    ],
  },
  instance: instanceFrom({
    original: { radius: 40, q: 26, inside: 10, outside: 60 },
    draw: (r) => {
      const radius = r.num(15, 60, 1);
      return { radius, q: r.num(5, 60, 0.5), inside: r.num(0.2 * radius, 0.8 * radius, 0.5), outside: r.num(1.25 * radius, 3 * radius, 1) };
    },
    solve: ({ radius, q, inside, outside }) => {
      const kq = K * q * 1e-6;
      const [R, r, far] = [radius * 1e-2, inside * 1e-2, outside * 1e-2];
      const rho = q * 1e-6 / (4 / 3 * Math.PI * R ** 3);
      const [eIn, eSurface, eOut] = [kq * r / R ** 3, kq / R ** 2, kq / far ** 2];
      const label = (x: string, cm: number) => tex`(${x}) $r = ${qty(cm, 'cm')}$: modulo del campo`;
      const asConductor = { value: 0, message: 'Il campo è nullo dentro un conduttore; questa sfera è isolante, con la carica in tutto il volume.' };
      return {
        text: tex`Una sfera isolante piena di raggio $${qty(radius, 'cm')}$ ha una carica di $${signed(q, 'µC')}$, distribuita in modo uniforme in tutto il volume.

Trova il modulo del campo elettrico alle quattro distanze dal centro indicate sotto; la terza è sulla superficie.

Usa ${COSTANTI.k}.`,
        parts: [
          { id: 'Ea', label: label('a', 0), value: 0, unit: 'N/C', wrong: [{ value: eSurface, message: 'Questo è il campo sulla superficie. Nel centro una sfera di raggio nullo non racchiude carica.' }] },
          {
            id: 'Eb', label: label('b', inside), value: eIn, unit: 'N/C',
            wrong: [
              { value: kq / r ** 2, message: 'Hai usato tutta la carica: a questa distanza la sfera gaussiana ne racchiude solo la frazione (r/R)³.' },
              { value: eSurface, message: 'Questo è il campo sulla superficie: dentro la sfera è minore, in proporzione a r.' },
              asConductor,
            ],
          },
          {
            id: 'Ec', label: label('c', radius), value: eSurface, unit: 'N/C',
            wrong: [{ value: kq / R, message: 'Hai diviso per il raggio e non per il suo quadrato: quello è il potenziale.' }, asConductor],
          },
          {
            id: 'Ed', label: label('d', outside), value: eOut, unit: 'N/C',
            wrong: [
              { value: kq * far / R ** 3, message: 'La crescita lineare vale solo dentro la sfera: fuori la sfera equivale a una carica puntiforme nel centro.' },
              { value: kq / (far - R) ** 2, message: 'La distanza si misura dal centro, non dalla superficie.' },
              { value: eSurface, message: 'Questo è il campo sulla superficie: più lontano diminuisce come 1/r².' },
            ],
          },
        ],
        steps: [
          tex`Per simmetria si usa il teorema di Gauss su sfere concentriche: $E = k\dfrac{q_{\mathrm{int}}}{r^2}$.`,
          '(a) Nel centro la carica racchiusa è nulla: $E = 0$.',
          tex`(b) Dentro, la carica racchiusa è $Q\,(r/R)^3$, cioè $\rho\,\tfrac{4}{3}\pi r^3$ con $\rho = ${qty(rho, 'C/m³')}$: $$E = k\frac{Qr}{R^3} = \frac{\rho r}{3\varepsilon_0} = \frac{${num(rho)}\cdot ${num(r)}}{3\cdot 8{,}85\times 10^{-12}} = ${qty(eIn, 'N/C')}$$`,
          tex`(c) Sulla superficie la carica è racchiusa tutta: $$E = k\frac{Q}{R^2} = 8{,}99\times 10^{9}\cdot\frac{${num(q * 1e-6)}}{(${num(R)})^2} = ${qty(eSurface, 'N/C')}$$`,
          tex`(d) Fuori la sfera equivale a una carica puntiforme nel centro: $$E = k\frac{Q}{r^2} = 8{,}99\times 10^{9}\cdot\frac{${num(q * 1e-6)}}{(${num(far)})^2} = ${qty(eOut, 'N/C')}$$`,
          'Controllo: il campo cresce in modo lineare fino alla superficie, dove è massimo, e poi diminuisce.',
        ],
      };
    },
  }),
};

const energia: CalcExercise = {
  id: 'energia-condensatore', title: 'Energia in un condensatore', chapter: 3, study: ['3.5'], source: source(7),
  law: {
    question: 'Quanta energia c\'è in un condensatore di capacità $C$ carico a tensione $\\Delta V$?',
    options: [
      tex`$U = \tfrac{1}{2}C(\Delta V)^2$`,
      tex`$U = C(\Delta V)^2$`,
      tex`$U = \tfrac{1}{2}C\,\Delta V$`,
      tex`$U = C\,\Delta V$`,
    ],
    correct: 0,
    why: [
      'Durante la carica la tensione cresce da zero a $\\Delta V$: in media ogni carica attraversa $\\Delta V/2$, da cui il fattore ½.',
      'È il lavoro della batteria, $q\\Delta V$: metà si dissipa, nel condensatore ne resta l\'altra metà.',
      'La tensione va al quadrato: così si ha metà della carica, in coulomb.',
      'È la carica $q$ sulle armature, non l\'energia.',
    ],
  },
  instance: instanceFrom({
    original: { c: 3, v1: 12, v2: 6 },
    draw: (r) => ({ c: r.num(1, 50, 0.1), v1: r.num(9, 48, 0.5), v2: r.num(3, 24, 0.5) }),
    sensible: ({ v1, v2 }) => v2 <= 0.75 * v1,
    solve: ({ c, v1, v2 }) => {
      const u = (v: number) => 0.5 * c * v ** 2;
      const part = (id: string, name: string, v: number) => ({
        id, label: tex`${name} Energia con $\Delta V = ${qty(v, 'V')}$`, value: u(v), unit: 'µJ',
        wrong: [
          { value: 2 * u(v), message: 'Manca il fattore ½: U = ½C(ΔV)².' },
          { value: 0.5 * c * v, message: 'La tensione va al quadrato: U = ½C(ΔV)².' },
        ],
      });
      const [a, b] = [part('U1', '(a)', v1), part('U2', '(b)', v2)];
      b.wrong.push({ value: u(v1) * v2 / v1, message: 'L\'energia non è proporzionale alla tensione, ma al suo quadrato.' });
      const step = (x: string, v: number) => tex`(${x}) Con $\Delta V = ${qty(v, 'V')}$: $$U = \tfrac{1}{2}\cdot ${num(c * 1e-6)}\cdot(${num(v)})^2 = ${qty(u(v) * 1e-6, 'J')} = ${qty(u(v), 'µJ')}$$`;
      return {
        text: tex`Una batteria da $${qty(v1, 'V')}$ carica un condensatore di capacità $${qty(c, 'µF')}$.

Trova l'energia che il condensatore contiene a carica finita, e quella che conterrebbe con una batteria da $${qty(v2, 'V')}$.`,
        parts: [a, b],
        steps: [
          tex`L'energia di un condensatore carico è $U = \tfrac{1}{2}C(\Delta V)^2$, con $C = ${qty(c * 1e-6, 'F')}$.`,
          step('a', v1), step('b', v2),
          tex`Controllo: le due energie stanno fra loro come i quadrati delle tensioni, $(${num(v2)}/${num(v1)})^2 = ${num((v2 / v1) ** 2)}$.`,
        ],
      };
    },
  }),
};

const dielettrico: CalcExercise = {
  id: 'inserimento-dielettrico', title: 'Dielettrico in un condensatore isolato', chapter: 3, study: ['3.6', '3.5'], source: source(8),
  law: {
    question: 'Il condensatore è carico e scollegato dalla batteria. Che cosa resta uguale quando si inserisce il dielettrico?',
    options: [
      'La tensione fra le armature',
      'L\'energia immagazzinata',
      'La capacità',
      'La carica sulle armature',
    ],
    correct: 3,
    why: [
      'La tensione resta uguale se la batteria è collegata. Qui il testo dice che cambia.',
      'A carica costante $U = q^2/2C$: se la capacità cresce, l\'energia diminuisce.',
      'Il dielettrico serve proprio ad aumentarla: $C = \\kappa C_0$.',
      'Le armature sono isolate: la carica non ha dove andare. La capacità cresce di $\\kappa$, quindi la tensione scende di $\\kappa$.',
    ],
  },
  instance: instanceFrom({
    original: { v0: 85, v: 25 },
    draw: (r) => ({ v0: r.num(40, 200, 1), v: r.num(8, 90, 0.5) }),
    // costanti di solidi e liquidi comuni
    sensible: ({ v0, v }) => v0 / v >= 1.8 && v0 / v <= 8,
    solve: ({ v0, v }) => {
      const kappa = v0 / v;
      return {
        text: tex`Un condensatore a piastre parallele, con aria fra le armature, viene caricato e poi **scollegato** dalla batteria: la sua tensione è $${qty(v0, 'V')}$. Si inserisce un dielettrico che riempie tutto lo spazio fra le armature e la tensione diventa $${qty(v, 'V')}$.

Trova la costante dielettrica del materiale. Che cosa si potrebbe dire della tensione se il dielettrico riempisse solo una parte dello spazio?`,
        parts: [{
          id: 'kappa', label: tex`Costante dielettrica relativa $\kappa$ (numero puro)`, value: kappa, unit: '',
          wrong: [
            { value: 1 / kappa, message: 'Hai invertito il rapporto: il dielettrico aumenta la capacità, quindi κ è maggiore di 1.' },
            { value: kappa - 1, message: 'Questa è la suscettività χ = κ − 1.' },
            { value: Math.sqrt(kappa), message: 'Non c\'è nessuna radice: a carica costante la tensione è inversamente proporzionale a κ.' },
          ],
        }],
        steps: [
          tex`Il condensatore è isolato, quindi la carica non cambia: $C_0\,\Delta V_0 = C\,\Delta V$.`,
          tex`Con il dielettrico $C = \kappa C_0$, quindi $$\kappa = \frac{\Delta V_0}{\Delta V} = \frac{${num(v0)}}{${num(v)}} = ${num(kappa)}$$`,
          tex`Se lo spazio è riempito solo in parte, la capacità è compresa fra $C_0$ e $\kappa C_0$: la tensione resta fra $${qty(v, 'V')}$ e $${qty(v0, 'V')}$.`,
          'Attenzione: con la batteria collegata resterebbe uguale la tensione, e a crescere sarebbe la carica.',
        ],
      };
    },
  }),
};

export const GAUSS: CalcExercise[] = [anello, flusso, cubo, piano, filamento, sfera, energia, dielettrico];
