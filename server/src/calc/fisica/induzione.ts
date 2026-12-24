/** Gli 8 esercizi di «Esercizi - Induzione e Equazioni di Maxwell». */
import type { CalcExercise } from '@so/shared';
import { COSTANTI, DEGREES, instanceFrom, MU, MU0, num, qty, readablePhase, signed } from './lib.ts';

const tex = String.raw;
const source = (n: number) => ({ note: 'Esercizi - Induzione e Equazioni di Maxwell', section: `Esercizio ${n}` });

/** Il segno secondo Lenz: ogni messaggio vale qualunque sia il verso giusto. */
const LENZ = 'Il modulo è giusto, il verso no: per Lenz la corrente indotta si oppone alla variazione del flusso, non al campo.';

const spira: CalcExercise = {
  id: 'spira-campo-variabile', title: 'Spira in un campo che varia', chapter: 7, study: ['7.3', '7.1'], source: source(1),
  law: {
    question: 'Una spira ferma è immersa in un campo magnetico. Da che cosa dipende la fem indotta?',
    options: [
      'Dal valore del flusso in quell\'istante',
      'Dalla rapidità con cui varia il flusso',
      'Dal valore più alto raggiunto dal campo',
      'Dalla resistenza della spira',
    ],
    correct: 1,
    why: [
      'Un flusso anche molto grande, se resta costante, non induce niente.',
      tex`È la legge di Faraday: $\mathcal{E} = -\dfrac{d\Phi_B}{dt}$. Con la spira ferma e perpendicolare al campo, in modulo è l'area per la derivata del campo.`,
      'Conta quanto in fretta cambia il campo, non quanto è intenso.',
      'La resistenza decide la corrente che circola, non la fem.',
    ],
  },
  instance: instanceFrom({
    original: { cm: 12, rate: 0.05, out: true, grows: false },
    draw: (r) => ({ cm: r.num(3, 30, 0.5), rate: r.num(0.01, 0.9, 0.01), out: r.pick([true, false]), grows: r.pick([true, false]) }),
    solve: ({ cm, rate, out, grows }) => {
      const r = cm * 1e-2;
      const area = Math.PI * r ** 2;
      const size = area * rate * 1e3;
      // normale verso chi guarda: il verso positivo è quello antiorario
      const emf = out === grows ? -size : size;
      const induced = emf > 0 ? 'uscente' : 'entrante';
      return {
        text: tex`Una spira circolare di raggio $${qty(cm, 'cm')}$ sta nel piano del foglio. Un campo magnetico uniforme, perpendicolare al foglio e **${out ? 'uscente' : 'entrante'}** (${out ? 'verso chi guarda' : 'si allontana da chi guarda'}), ${grows ? 'aumenta' : 'diminuisce'} di $${qty(rate, 'T/s')}$.

Trova la fem indotta nella spira.`,
        parts: [{
          id: 'fem', label: 'Fem indotta (positiva se fa circolare la corrente in senso **antiorario**, per chi guarda il foglio)', value: emf, unit: 'mV',
          wrong: [
            { value: -emf, message: LENZ },
            { value: 4 * emf, message: 'Hai usato il diametro al posto del raggio nell\'area.' },
            { value: emf / Math.PI, message: 'Manca π nell\'area del cerchio.' },
            { value: emf * 2 / r, message: 'Hai usato la circonferenza: nel flusso entra l\'area, πr².' },
          ],
        }],
        steps: [
          tex`Il campo è perpendicolare alla spira, quindi $\Phi_B = BA$ e $|\mathcal{E}| = A\left|\dfrac{dB}{dt}\right|$.`,
          tex`Con l'area del cerchio, $$|\mathcal{E}| = \pi r^2\left|\frac{dB}{dt}\right| = \pi\cdot(${num(r)})^2\cdot ${num(rate)} = ${qty(size * 1e-3, 'V')}$$ cioè $${qty(size, 'mV')}$.`,
          tex`Verso (Lenz): il flusso ${out ? 'uscente' : 'entrante'} ${grows ? 'aumenta' : 'diminuisce'}, quindi la corrente indotta produce dentro la spira un campo ${induced}, che ${grows ? 'contrasta l\'aumento' : 'contrasta la diminuzione'}. Con la mano destra, un campo ${induced} vuole una corrente in senso ${emf > 0 ? 'antiorario' : 'orario'}: $\mathcal{E} = ${qty(emf, 'mV')}$.`,
        ],
      };
    },
  }),
};

const bobina: CalcExercise = {
  id: 'bobina-nel-solenoide', title: 'Bobina dentro un solenoide', chapter: 7, study: ['7.3', '7.5', '6.2'], source: source(2),
  law: {
    question: 'Una bobina di $N$ spire e raggio $R$ sta dentro un solenoide più largo, con $n$ spire al metro e corrente $I(t)$. Quanto vale la fem indotta, in modulo?',
    options: [
      tex`$\mu_0 n\,\pi R^2\left|\dfrac{dI}{dt}\right|$`,
      tex`$N\mu_0 n\,\pi R^2\,|I|$`,
      tex`$N\mu_0\,\pi R^2\left|\dfrac{dI}{dt}\right|$`,
      tex`$N\mu_0 n\,\pi R^2\left|\dfrac{dI}{dt}\right|$`,
    ],
    correct: 3,
    why: [
      'È la fem di una spira sola: le $N$ spire della bobina sono in serie e le loro fem si sommano.',
      'È il flusso concatenato, in weber: la fem è la sua derivata rispetto al tempo.',
      'Il campo del solenoide è $\\mu_0 n I$: senza la densità di spire $n$ le dimensioni non tornano.',
      'Il campo del solenoide è $\\mu_0 n I$, il flusso in ogni spira della bobina è $B\\,\\pi R^2$, e le spire sono $N$.',
    ],
  },
  instance: instanceFrom({
    original: { n: 400, i0: 30, alpha: 1.5, radius: 6, turns: 250, t: 0.5, rise: true },
    draw: (r) => ({
      n: r.num(200, 2000, 50), i0: r.num(2, 40, 0.5), alpha: r.num(0.5, 9, 0.1), radius: r.num(1, 8, 0.1),
      turns: r.num(50, 500, 10), t: r.num(0.05, 2, 0.05), rise: r.pick([true, false]),
    }),
    sensible: ({ alpha, t }) => alpha * t >= 0.3 && alpha * t <= 1.5,
    solve: ({ n, i0, alpha, radius, turns, t, rise }) => {
      const R = radius * 1e-2;
      const mutual = turns * Math.PI * R ** 2 * MU0 * n;
      const slope = i0 * alpha;
      const size = mutual * slope * 1e3;
      const decay = Math.exp(-alpha * t);
      // positiva nel verso della corrente del solenoide: se quella cresce, la fem è negativa
      const sign = rise ? -1 : 1;
      const [first, later] = [sign * size, sign * size * decay];
      const exponential = tex`e^{-${num(alpha)}\,t}`;
      const currentAt = i0 * (rise ? 1 - decay : decay);
      const common = (value: number) => [
        { value: -value, message: 'Il modulo è giusto, il verso no: se la corrente del solenoide cresce, quella indotta gira al contrario; se diminuisce, gira nello stesso verso.' },
        { value: value / turns, message: 'Questa è la fem di una spira: quelle della bobina sono in serie, va moltiplicata per il loro numero.' },
        { value: value / alpha, message: 'Nella derivata dell\'esponenziale manca il coefficiente di t.' },
      ];
      return {
        text: tex`Un solenoide lungo ha $${num(n)}$ spire al metro. Da $t = 0$ la sua corrente ${rise ? 'cresce' : 'diminuisce'} secondo la legge $$I(t) = ${num(i0)}\,${rise ? tex`\left(1 - ${exponential}\right)` : exponential}$$ con $I$ in ampere e $t$ in secondi. Dentro il solenoide, con lo stesso asse, c'è una bobina più stretta: ha raggio $${qty(radius, 'cm')}$ e ${turns} spire.

Trova la fem indotta nella bobina subito dopo $t = 0$ e all'istante $t = ${qty(t, 's')}$.

Usa ${COSTANTI.mu0}.`,
        parts: [
          { id: 'fem0', label: tex`(a) Fem a $t = 0$ (positiva se spinge nel verso della corrente del solenoide)`, value: first, unit: 'mV', wrong: common(first) },
          {
            id: 'fem1', label: tex`(b) Fem a $t = ${qty(t, 's')}$ (positiva se spinge nel verso della corrente del solenoide)`, value: later, unit: 'mV',
            wrong: [
              ...common(later),
              { value: first, message: 'Questo è il valore iniziale: la derivata della corrente diminuisce nel tempo come l\'esponenziale.' },
              { value: sign * mutual * currentAt * 1e3, message: 'Hai usato la corrente al posto della sua derivata.' },
              { value: sign * size * (1 - decay), message: 'Il fattore è l\'esponenziale, non 1 meno l\'esponenziale: la derivata toglie la costante.' },
            ],
          },
        ],
        steps: [
          tex`Il campo del solenoide è $B = \mu_0 n I$; il flusso in ogni spira della bobina è $B\,\pi R^2$, e le spire sono ${turns}. Quindi $|\mathcal{E}| = N\,\pi R^2\,\mu_0 n\left|\dfrac{dI}{dt}\right|$.`,
          tex`Derivata della corrente, in modulo: $\left|\dfrac{dI}{dt}\right| = ${num(i0)}\cdot ${num(alpha)}\,${exponential}$, che a $t = 0$ vale $${qty(slope, 'A/s')}$.`,
          tex`(a) A $t = 0$: $$|\mathcal{E}| = ${turns}\cdot\pi\cdot(${num(R)})^2\cdot ${MU}\cdot ${num(n)}\cdot ${num(slope)} = ${qty(size * 1e-3, 'V')}$$`,
          tex`(b) A $t = ${qty(t, 's')}$: $$|\mathcal{E}| = ${num(size * 1e-3)}\cdot e^{-${num(alpha * t)}} = ${qty(size * decay * 1e-3, 'V')}$$`,
          tex`Verso (Lenz): la corrente del solenoide ${rise ? 'cresce, quindi quella indotta deve contrastare l\'aumento del flusso e gira nel verso opposto' : 'diminuisce, quindi quella indotta deve sostenere il flusso e gira nello stesso verso'}. Con il segno richiesto le due fem sono $${qty(first, 'mV')}$ e $${qty(later, 'mV')}$.`,
        ],
      };
    },
  }),
};

/** I quattro punti cardinali come vettori (est, nord). */
const HEADINGS = { nord: [0, 1], est: [1, 0], sud: [0, -1], ovest: [-1, 0] } as const;
type Heading = keyof typeof HEADINGS;
const nameOf = ([e, n]: readonly [number, number]): Heading => (e > 0 ? 'est' : e < 0 ? 'ovest' : n > 0 ? 'nord' : 'sud');

const aereo: CalcExercise = {
  id: 'fem-ali-aereo', title: 'Tensione fra le ali di un aereo', chapter: 7, study: ['7.3', '5.2'], source: source(3),
  richiamo: tex`**Idea.** Un conduttore che si muove in un campo magnetico trascina le sue cariche, e il campo le spinge: è la forza di Lorentz. Le cariche si accumulano alle estremità, che diventano una positiva e una negativa.

$$|\Delta V| = BLv$$

dove $L$ è la lunghezza del conduttore, $v$ la sua velocità e $B$ la componente del campo perpendicolare sia al conduttore sia alla velocità. Il campo è uniforme lungo il conduttore.

**Da dove viene.** Le cariche si spostano finché il campo elettrico che creano equilibra la spinta magnetica: $qE = qvB$. Su una lunghezza $L$ la differenza di potenziale è $EL = vBL$. Vale se $\vec v$, $\vec B$ e il conduttore sono perpendicolari fra loro.

**Verso.** $\vec v\times\vec B$ indica dove sono spinte le cariche positive: quell'estremità è a potenziale più alto.

**Da evitare.** Ragionare sugli elettroni dimenticando il segno: vanno dalla parte opposta, e lasciano positiva l'altra estremità.`,
  law: {
    question: 'Un\'ala metallica lunga $L$ si muove in orizzontale nel campo terrestre. Che cosa crea la differenza di potenziale fra le estremità?',
    options: [
      tex`La forza magnetica sulle cariche dell'ala: $|\Delta V| = BLv$, con la componente **verticale** del campo`,
      tex`La forza magnetica sulle cariche dell'ala: $|\Delta V| = BLv$, con la componente **orizzontale** del campo`,
      tex`L'attrito con l'aria: $|\Delta V|$ non dipende dal campo magnetico`,
      tex`La forza magnetica sull'ala: $|\Delta V| = BLI$`,
    ],
    correct: 0,
    why: [
      tex`La forza $q\,\vec v\times\vec B$ deve essere diretta lungo l'ala: serve un campo perpendicolare sia alla velocità sia all'ala, cioè verticale.`,
      'Un campo orizzontale dà una forza verticale: sposta le cariche nello spessore dell\'ala, non da un\'estremità all\'altra.',
      'L\'attrito può caricare l\'aereo, ma la fem di moto c\'è anche senza aria.',
      'È la forza su un filo percorso da corrente, in newton: qui non circola una corrente.',
    ],
  },
  instance: instanceFrom<{ span: number; v: number; b: number; down: boolean; heading: Heading; right: boolean }>({
    original: { span: 14, v: 70, b: 1.2, down: true, heading: 'nord', right: true },
    draw: (r) => ({
      span: r.num(9, 60, 0.5), v: r.num(50, 250, 5), b: r.num(10, 60, 0.5), down: r.pick([true, false]),
      heading: r.pick(['nord', 'sud'] as const), right: r.pick([true, false]),
    }),
    solve: ({ span, v, b, down, heading, right }) => {
      const size = b * 1e-6 * span * v * 1e3;
      const next: Heading = (heading === 'nord') === right ? 'est' : 'ovest';
      // v × B con B lungo la verticale: (vn, −ve)·Bz nelle componenti (est, nord)
      const push = (h: Heading): readonly [number, number] => {
        const [e, n] = HEADINGS[h];
        const bz = down ? -1 : 1;
        return [n * bz, -e * bz];
      };
      const [p1, p2] = [push(heading), push(next)];
      // V(ovest) − V(est) e V(nord) − V(sud): il potenziale è più alto dove si accumulano le cariche positive
      const [v1, v2] = [-p1[0] * size, p2[1] * size];
      const wrong = (value: number) => [
        { value: -value, message: 'Il modulo è giusto, il segno no: v × B dà la forza sulle cariche positive, e l\'estremità verso cui sono spinte è a potenziale più alto.' },
        { value: value / 2, message: 'Hai usato metà dell\'apertura alare: fra le estremità conta tutta.' },
      ];
      const step = (h: Heading, p: readonly [number, number]) =>
        tex`Con la velocità verso ${h} e il campo verso ${down ? 'il basso' : 'l\'alto'}, $\vec v\times\vec B$ punta verso ${nameOf(p)}: le cariche positive si accumulano all'estremità ${nameOf(p)}, che è a potenziale più alto.`;
      return {
        text: tex`Un aereo con le ali metalliche, di apertura $${qty(span, 'm')}$, vola in orizzontale verso **${heading}** a $${qty(v, 'm/s')}$. In quella zona la componente verticale del campo magnetico terrestre è di $${qty(b, 'µT')}$, diretta verso ${down ? 'il basso' : 'l\'alto'}.

Trova la differenza di potenziale fra le estremità delle ali. Poi l'aereo vira verso **${next}** e prosegue con la stessa velocità: trovala di nuovo. Potrebbe servire per accendere una lampadina in cabina?`,
        parts: [
          { id: 'prima', label: tex`(a) Volo verso ${heading}: $V_{\mathrm{ovest}} - V_{\mathrm{est}}$ fra le due estremità`, value: v1, unit: 'mV', wrong: wrong(v1) },
          {
            id: 'dopo', label: tex`(b) Volo verso ${next}: $V_{\mathrm{nord}} - V_{\mathrm{sud}}$ fra le due estremità`, value: v2, unit: 'mV',
            wrong: [...wrong(v2), { value: 0, message: 'La fem non si annulla: anche ora la velocità è perpendicolare sia al campo verticale sia alle ali.' }],
          },
        ],
        steps: [
          tex`La componente verticale del campo è perpendicolare sia alla velocità sia alle ali, in tutte e due le rotte: $$|\Delta V| = BLv = ${num(b * 1e-6)}\cdot ${num(span)}\cdot ${num(v)} = ${qty(size * 1e-3, 'V')}$$ cioè $${qty(size, 'mV')}$.`,
          tex`(a) ${step(heading, p1)} Quindi $V_{\mathrm{ovest}} - V_{\mathrm{est}} = ${signed(v1, 'mV')}$.`,
          tex`(b) Ora le ali sono dirette da nord a sud. ${step(next, p2)} Quindi $V_{\mathrm{nord}} - V_{\mathrm{sud}} = ${signed(v2, 'mV')}$. Rispetto al pilota l'estremità a potenziale più alto è la stessa di prima, la ${down ? 'sinistra' : 'destra'}.`,
          'La lampadina non si accende. La fem è piccola, e soprattutto anche i fili che la collegano alle ali viaggiano con l\'aereo: in un campo uniforme il flusso attraverso il circuito non cambia, quindi la fem totale nel circuito chiuso è nulla.',
        ],
      };
    },
  }),
};

const sbarra: CalcExercise = {
  id: 'sbarra-su-binari', title: 'Sbarra che scorre su due binari', chapter: 7, study: ['7.3'], source: source(4),
  law: {
    question: 'Una sbarra lunga $\\ell$ scorre a velocità $v$ su due binari chiusi da un resistore $R$, in un campo $B$ perpendicolare al piano. Quale corrente circola?',
    options: [
      tex`$I = B\ell v R$`,
      tex`$I = B\ell v$`,
      tex`$I = \dfrac{B\ell v}{R}$`,
      tex`$I = \dfrac{Bv}{\ell R}$`,
    ],
    correct: 2,
    why: [
      'Con una resistenza maggiore la corrente deve diminuire: la fem va divisa per $R$.',
      tex`È la fem di moto, in volt: per la corrente serve la legge di Ohm.`,
      tex`La sbarra che si muove è un generatore di fem $B\ell v$; la legge di Ohm dà la corrente.`,
      'Una sbarra più lunga spazza più area nello stesso tempo: la lunghezza va al numeratore.',
    ],
  },
  instance: instanceFrom({
    original: { b: 0.3, r: 9, l: 35, ma: 8.5 },
    draw: (d) => ({ b: d.num(0.1, 1.5, 0.01), r: d.num(2, 40, 0.5), l: d.num(10, 90, 1), ma: d.num(2, 90, 0.5) }),
    sensible: ({ b, r, l, ma }) => { const v = ma * 1e-3 * r / (b * l * 1e-2); return v >= 0.1 && v <= 15; },
    solve: ({ b, r, l, ma }) => {
      const [length, current] = [l * 1e-2, ma * 1e-3];
      const emf = current * r;
      const v = emf / (b * length);
      return {
        text: tex`Una sbarra conduttrice scorre senza attrito verso destra su due binari orizzontali paralleli, distanti $${qty(l, 'cm')}$. All'altro capo i binari sono uniti da un resistore di $${qty(r, 'Ω')}$; la resistenza della sbarra e dei binari è trascurabile. Un campo magnetico uniforme di $${qty(b, 'T')}$ è perpendicolare al piano dei binari.

Trova la velocità costante che la sbarra deve avere perché nel resistore passi una corrente di $${qty(ma, 'mA')}$.`,
        parts: [{
          id: 'v', label: 'Velocità della sbarra (modulo)', value: v, unit: 'm/s',
          wrong: [
            { value: v / r, message: 'Manca la resistenza: Bℓv è la fem, e per la legge di Ohm vale RI.' },
            { value: v / r ** 2, message: 'Hai diviso per la resistenza invece di moltiplicare: Bℓv = RI.' },
            { value: v * length, message: 'Manca la lunghezza della sbarra: la fem di moto è Bℓv.' },
            { value: v * b, message: 'Manca il campo magnetico: la fem di moto è Bℓv.' },
          ],
        }],
        steps: [
          tex`Fem necessaria, dalla legge di Ohm: $$\mathcal{E} = RI = ${num(r)}\cdot ${num(current)} = ${qty(emf, 'V')}$$`,
          tex`È la fem di moto della sbarra, $\mathcal{E} = B\ell v$, quindi $$v = \frac{\mathcal{E}}{B\ell} = \frac{${num(emf)}}{${num(b)}\cdot ${num(length)}} = ${qty(v, 'm/s')}$$`,
          'La corrente nella sbarra subisce nel campo una forza che si oppone al moto: per tenere costante la velocità bisogna tirare la sbarra. Il lavoro fatto diventa calore nel resistore.',
        ],
      };
    },
  }),
};

const omopolare: CalcExercise = {
  id: 'generatore-omopolare', title: 'Disco di Faraday', chapter: 7, study: ['7.3'], source: source(5),
  richiamo: tex`**Idea.** Ogni raggio del disco è una sbarretta che si muove nel campo, quindi fra il centro e il bordo nasce una fem di moto. Le velocità però sono diverse: zero sull'asse, massima sul bordo.

$$\mathcal{E} = \tfrac{1}{2}B\omega r^2$$

dove $\mathcal{E}$ è la fem fra il centro e il bordo, $B$ il campo, $\omega$ la velocità angolare e $r$ il raggio del disco. Vale con un campo uniforme e perpendicolare al disco.

**Da dove viene.** Un tratto $dx$ a distanza $x$ dall'asse ha velocità $\omega x$ e dà la fem $B\,(\omega x)\,dx$. Sommando da $0$ a $r$ si ha $B\omega\displaystyle\int_0^r x\,dx$. È come una sbarra lunga $r$ con la velocità media, $\omega r/2$.

**Giri.** Un giro è $2\pi$ radianti: i giri al secondo sono $\omega/2\pi$.

**Da evitare.** Usare per tutto il raggio la velocità del bordo: la fem verrebbe doppia.`,
  law: {
    question: 'Un disco di raggio $r$ ruota con velocità angolare $\\omega$ in un campo $B$ perpendicolare. Quanto vale la fem fra il centro e il bordo?',
    options: [
      tex`$\mathcal{E} = B\omega r^2$`,
      tex`$\mathcal{E} = B\omega r$`,
      tex`$\mathcal{E} = \pi r^2 B$`,
      tex`$\mathcal{E} = \tfrac{1}{2}B\omega r^2$`,
    ],
    correct: 3,
    why: [
      tex`Tratta ogni punto del raggio come se avesse la velocità del bordo, $\omega r$: verso il centro la velocità diminuisce fino a zero.`,
      'Le dimensioni non tornano: manca una lunghezza.',
      'È il flusso attraverso il disco, in weber: è costante, e non è una fem.',
      tex`Ogni tratto $dx$ del raggio ha velocità $\omega x$ e dà la fem $B\omega x\,dx$: sommando dal centro al bordo si ottiene il fattore ½.`,
    ],
  },
  instance: instanceFrom({
    original: { b: 0.9, r: 0.4, emf: 25 },
    draw: (d) => ({ b: d.num(0.2, 2, 0.05), r: d.num(0.1, 0.9, 0.01), emf: d.num(2, 60, 0.5) }),
    // il bordo non supera i 250 m/s, una velocità ancora realistica
    sensible: ({ b, r, emf }) => { const w = 2 * emf / (b * r ** 2); return w >= 30 && w <= 1500 && w * r <= 250; },
    solve: ({ b, r, emf }) => {
      const omega = 2 * emf / (b * r ** 2);
      const rpm = omega * 60 / (2 * Math.PI);
      return {
        text: tex`Un disco di metallo di raggio $${qty(r, 'm')}$ ruota attorno al suo asse in un campo magnetico uniforme di $${qty(b, 'T')}$, perpendicolare al disco. Un contatto strisciante tocca l'asse, un altro il bordo.

A quale velocità deve ruotare il disco perché fra i due contatti ci sia una fem di $${qty(emf, 'V')}$?`,
        parts: [
          {
            id: 'omega', label: 'Velocità angolare, in rad/s', value: omega, unit: 'rad/s',
            wrong: [
              { value: omega / 2, message: 'Manca il fattore ½ nella fem: la velocità cresce lungo il raggio da zero a ωr, non vale ωr ovunque.' },
              { value: omega * r, message: 'Nella fem il raggio va al quadrato: una volta per la lunghezza, una per la velocità.' },
              { value: omega / (2 * Math.PI), message: 'Questi sono giri, non radianti: un giro è 2π radianti, quindi la velocità angolare è 2π volte tanto.' },
              { value: rpm, message: 'Questi sono i giri al minuto: qui serve la velocità angolare in rad/s.' },
            ],
          },
          {
            id: 'giri', label: 'Numero di giri che il disco fa in un minuto', value: rpm, unit: '', alsoUnits: ['giri', 'giri/min', 'min^-1'],
            wrong: [
              { value: omega, message: 'Questa è la velocità angolare, in radianti al secondo: qui si chiedono i giri in un minuto.' },
              { value: rpm / 60, message: 'Questi sono i giri al secondo: in un minuto sono 60 volte tanti.' },
              { value: rpm * 2 * Math.PI, message: 'Manca la divisione per 2π: ω è in radianti al secondo, e un giro è 2π radianti.' },
              { value: rpm / 2, message: 'Manca il fattore ½ nella fem: la velocità cresce lungo il raggio, non vale ωr ovunque.' },
            ],
          },
        ],
        steps: [
          tex`Un tratto $dx$ del raggio, a distanza $x$ dall'asse, si muove a velocità $\omega x$ e dà la fem $B\omega x\,dx$. Sommando dal centro al bordo: $\mathcal{E} = \displaystyle\int_0^r B\omega x\,dx = \tfrac{1}{2}B\omega r^2$.`,
          tex`Quindi $$\omega = \frac{2\mathcal{E}}{Br^2} = \frac{2\cdot ${num(emf)}}{${num(b)}\cdot(${num(r)})^2} = ${qty(omega, 'rad/s')}$$`,
          tex`Un giro è $2\pi$ radianti e un minuto è 60 secondi: i giri al minuto sono $$\frac{60\,\omega}{2\pi} = \frac{60\cdot ${num(omega)}}{2\pi} = ${num(rpm)}$$`,
        ],
      };
    },
  }),
};

const alternatore: CalcExercise = {
  id: 'alternatore-spira-quadrata', title: 'Alternatore con una spira quadrata', chapter: 7, study: ['7.4', '7.3'], source: source(6),
  richiamo: tex`**Idea.** Quando nella spira circola corrente, il campo la frena: per farla girare serve una coppia. Il lavoro di chi la fa girare diventa energia elettrica, e poi calore nella resistenza.

$$P = \tau\,\omega = R I^2$$

dove $P$ è la potenza, $\tau$ la coppia, $\omega$ la velocità angolare, $R$ la resistenza della spira e $I$ la corrente, tutte allo stesso istante. L'induttanza della spira è trascurabile.

**Da dove viene.** Il lavoro di una coppia per un angolo $d\theta$ è $\tau\,d\theta$; diviso per $dt$ dà $\tau\omega$. Se la spira gira a velocità costante e non c'è attrito, questa potenza è uguale a quella dissipata, istante per istante.

**Massimi e medie.** Con $t = 0$ quando la normale alla spira è parallela al campo, $I$ va come $\sin\omega t$, quindi $P$ e $\tau$ vanno come $\sin^2\omega t$, che in media vale ½.

**Da evitare.** Dividere la potenza per la frequenza $f$: la coppia si ottiene con la velocità angolare $\omega = 2\pi f$.`,
  law: {
    question: 'Una spira di area $A$ ruota a velocità angolare $\\omega$ in un campo uniforme $B$, e all\'istante zero la sua normale è parallela al campo. Quale coppia di formule è giusta?',
    options: [
      tex`$\Phi_B = BA\cos\omega t$ e $\mathcal{E} = BA\cos\omega t$`,
      tex`$\Phi_B = BA\cos\omega t$ e $\mathcal{E} = BA\,\omega\sin\omega t$`,
      tex`$\Phi_B = BA\,\omega\cos\omega t$ e $\mathcal{E} = BA\sin\omega t$`,
      tex`$\Phi_B = BA$ e $\mathcal{E} = 0$`,
    ],
    correct: 1,
    why: [
      'La fem è la derivata del flusso, non il flusso: compaiono $\\omega$ e il seno.',
      'L\'angolo fra il campo e la normale è $\\omega t$; derivando il coseno, con il segno meno di Faraday, si ottiene $BA\\,\\omega\\sin\\omega t$.',
      'Il fattore $\\omega$ viene dalla derivata: sta nella fem, non nel flusso.',
      'Il campo è costante, ma l\'angolo fra il campo e la spira cambia: cambia anche il flusso.',
    ],
  },
  instance: instanceFrom({
    original: { side: 10, f: 60, b: 0.8, r: 1 },
    draw: (d) => ({ side: d.num(5, 30, 0.5), f: d.num(20, 100, 5), b: d.num(0.1, 1.2, 0.05), r: d.num(1.5, 20, 0.5) }),
    solve: ({ side, f, b, r }) => {
      const area = (side * 1e-2) ** 2;
      const omega = 2 * Math.PI * f;
      const flux = b * area;
      const emf = flux * omega;
      const current = emf / r;
      const power = current ** 2 * r;
      const torque = power / omega;
      return {
        text: tex`In un piccolo generatore una spira quadrata di lato $${qty(side, 'cm')}$ compie $${num(f)}$ giri al secondo ($f = ${qty(f, 'Hz')}$) attorno a un asse che sta nel suo piano, perpendicolare a un campo magnetico uniforme di $${qty(b, 'T')}$. La spira è chiusa e la sua resistenza è di $${qty(r, 'Ω')}$; la sua induttanza e gli attriti sono trascurabili.

Flusso, fem, corrente, potenza e coppia cambiano nel tempo. Trova il **valore massimo** (non quello efficace, né quello medio) di ciascuna grandezza.`,
        parts: [
          {
            id: 'flusso', label: '(a) Flusso massimo attraverso la spira', value: flux * 1e3, unit: 'mWb',
            wrong: [
              { value: b * side * 1e-2 * 1e3, message: 'Hai moltiplicato per il lato: nel flusso entra l\'area, cioè il lato al quadrato.' },
              { value: b * 4 * side * 1e-2 * 1e3, message: 'Hai moltiplicato per il perimetro: nel flusso entra l\'area.' },
            ],
          },
          {
            id: 'fem', label: '(b) Fem massima', value: emf, unit: 'V',
            wrong: [
              { value: emf / (2 * Math.PI), message: 'Hai usato la frequenza f al posto della pulsazione ω = 2πf.' },
              { value: emf / Math.SQRT2, message: 'Questo è il valore efficace: qui si chiede il massimo.' },
            ],
          },
          {
            id: 'I', label: '(c) Corrente massima', value: current, unit: 'A',
            wrong: [
              { value: current / (2 * Math.PI), message: 'Hai usato la frequenza f al posto della pulsazione ω = 2πf.' },
              { value: current / Math.SQRT2, message: 'Questo è il valore efficace: qui si chiede il massimo.' },
            ],
          },
          {
            id: 'P', label: '(d) Potenza massima dissipata nella spira', value: power, unit: 'W', tol: 0.03, // la corrente arrotondata va al quadrato
            wrong: [
              { value: power / 2, message: 'Questa è la potenza media: il massimo è il doppio.' },
              { value: current * r, message: 'La corrente va al quadrato: P = RI².' },
            ],
          },
          {
            id: 'tau', label: '(e) Coppia massima per mantenere la rotazione', value: torque, unit: 'N·m', tol: 0.03, // dalla potenza, con lo stesso arrotondamento
            wrong: [
              { value: torque * 2 * Math.PI, message: 'Hai diviso la potenza per la frequenza f: la coppia è P/ω, con ω = 2πf.' },
              { value: torque / 2, message: 'Questa è la coppia media: il massimo è il doppio.' },
            ],
          },
        ],
        steps: [
          tex`Pulsazione: $\omega = 2\pi f = 2\pi\cdot ${num(f)} = ${qty(omega, 'rad/s')}$. Con $t = 0$ quando la normale alla spira è parallela al campo, l'angolo fra le due direzioni è $\omega t$.`,
          tex`(a) $\Phi_B = BA\cos\omega t$, massimo quando il coseno vale 1: $$\Phi_{\max} = BA = ${num(b)}\cdot(${num(side * 1e-2)})^2 = ${qty(flux, 'Wb')}$$ cioè $${qty(flux * 1e3, 'mWb')}$.`,
          tex`(b) $\mathcal{E} = -\dfrac{d\Phi_B}{dt} = BA\,\omega\sin\omega t$: $$\mathcal{E}_{\max} = BA\,\omega = ${num(flux)}\cdot ${num(omega)} = ${qty(emf, 'V')}$$ La fem è massima quando il flusso è nullo, e viceversa.`,
          tex`(c) Per la legge di Ohm $$I_{\max} = \frac{\mathcal{E}_{\max}}{R} = \frac{${num(emf)}}{${num(r)}} = ${qty(current, 'A')}$$`,
          tex`(d) $P = RI^2$ va come $\sin^2\omega t$: $$P_{\max} = R\,I_{\max}^2 = ${num(r)}\cdot(${num(current)})^2 = ${qty(power, 'W')}$$ La potenza media è la metà.`,
          tex`(e) La potenza dissipata è fornita da chi fa girare la spira, $P = \tau\omega$: $$\tau_{\max} = \frac{P_{\max}}{\omega} = \frac{${num(power)}}{${num(omega)}} = ${qty(torque, 'N·m')}$$`,
        ],
      };
    },
  }),
};

const inversione: CalcExercise = {
  id: 'inversione-del-campo', title: 'Campo che si inverte in una bobina', chapter: 7, study: ['7.3', '7.1'], source: source(7),
  law: {
    question: 'Il campo perpendicolare a una bobina passa da $B$ in un verso a $B$ nel verso opposto. Quanto vale, in modulo, la variazione di flusso in ogni spira?',
    options: [
      tex`$0$`,
      tex`$BA$`,
      tex`$2BA$`,
      tex`$\dfrac{BA}{2}$`,
    ],
    correct: 2,
    why: [
      'Il modulo del campo è lo stesso, ma il verso no: il flusso cambia segno.',
      'È la variazione che si avrebbe spegnendo il campo; qui dopo lo zero il campo cresce nell\'altro verso.',
      'Il flusso passa da $+BA$ a $-BA$: la differenza è $2BA$.',
      'Il campo medio è nullo, non $B/2$; e comunque conta la differenza fra i flussi finale e iniziale.',
    ],
  },
  instance: instanceFrom({
    original: { turns: 200, cm2: 100, r: 5, b: 1.1, dt: 0.1, up: true },
    draw: (d) => ({ turns: d.num(20, 500, 10), cm2: d.num(10, 200, 5), r: d.num(2, 50, 0.5), b: d.num(0.1, 1.5, 0.05), dt: d.num(0.05, 0.9, 0.01), up: d.pick([true, false]) }),
    sensible: ({ turns, cm2, r, b, dt }) => turns * cm2 * 1e-4 * 2 * b / dt / r <= 20,
    solve: ({ turns, cm2, r, b, dt, up }) => {
      const area = cm2 * 1e-4;
      const emf = turns * area * 2 * b / dt;
      const current = (up ? 1 : -1) * emf / r;
      const [from, to] = up ? ['l\'alto', 'il basso'] : ['il basso', 'l\'alto'];
      return {
        text: tex`Una bobina piatta di ${turns} spire, ciascuna di area $${qty(cm2, 'cm²')}$, è appoggiata su un tavolo. I suoi capi sono collegati a un resistore; la resistenza totale del circuito è di $${qty(r, 'Ω')}$. Un campo magnetico uniforme verticale di $${qty(b, 'T')}$, diretto verso ${from}, si inverte: dopo $${qty(dt, 's')}$ ha la stessa intensità ed è diretto verso ${to}.

Trova la corrente media nella bobina durante l'inversione.`,
        parts: [{
          id: 'I', label: 'Corrente media (positiva se nella bobina, vista **dall\'alto**, circola in senso **antiorario**)', value: current, unit: 'A',
          wrong: [
            { value: -current, message: LENZ },
            { value: current / 2, message: 'Il campo non si annulla soltanto, cambia verso: la variazione è 2B, non B.' },
            { value: 0, message: 'L\'intensità finale è uguale a quella iniziale, ma il verso è opposto: il flusso cambia segno, e la variazione non è nulla.' },
            { value: current / turns, message: 'Hai contato una spira sola: le fem delle spire si sommano.' },
            { value: current * r, message: 'Questa è la fem media, in volt: la corrente si ottiene dividendo per la resistenza.' },
          ],
        }],
        steps: [
          tex`Il campo passa da $${num(b)}$ a $-${qty(b, 'T')}$ (positivo il verso iniziale): la variazione è $|\Delta B| = 2B = ${qty(2 * b, 'T')}$.`,
          tex`Fem media, con l'area $A = ${qty(area, 'm²')}$: $$|\mathcal{E}| = \frac{N A\,|\Delta B|}{\Delta t} = \frac{${turns}\cdot ${num(area)}\cdot ${num(2 * b)}}{${num(dt)}} = ${qty(emf, 'V')}$$`,
          tex`Corrente media: $$|I| = \frac{|\mathcal{E}|}{R} = \frac{${num(emf)}}{${num(r)}} = ${qty(Math.abs(current), 'A')}$$`,
          tex`Verso (Lenz): il flusso verso ${from} diminuisce, si annulla e poi cresce verso ${to}. In tutto l'intervallo la corrente indotta si oppone producendo un campo verso ${from}: vista dall'alto circola in senso ${up ? 'antiorario' : 'orario'}. Quindi $I = ${qty(current, 'A')}$.`,
        ],
      };
    },
  }),
};

const pickup: CalcExercise = {
  id: 'pickup-chitarra', title: 'Pickup di una chitarra elettrica', chapter: 7, study: ['7.3', '7.4'], source: source(8),
  law: {
    question: 'Il campo in una bobina è $B(t) = B_0 + B_1\\sin\\omega t$. Quanto vale l\'ampiezza della fem indotta in $N$ spire di area $A$?',
    options: [
      tex`$NAB_1\,\omega$`,
      tex`$NAB_1$`,
      tex`$NA(B_0 + B_1)\,\omega$`,
      tex`$\dfrac{NAB_1}{\omega}$`,
    ],
    correct: 0,
    why: [
      tex`La derivata della costante $B_0$ è nulla, quella di $B_1\sin\omega t$ è $B_1\,\omega\cos\omega t$.`,
      'È l\'ampiezza del flusso concatenato: la fem è la sua derivata, e derivando il seno esce un fattore $\\omega$.',
      'Il campo costante non dà fem, per quanto sia intenso.',
      'Dividere per $\\omega$ è integrare, non derivare: a oscillazioni più rapide corrisponde una fem maggiore.',
    ],
  },
  instance: instanceFrom({
    original: { b0: 50, b1: 3.2, f: 523, turns: 30, mm: 2.7, ms: 0.2 },
    draw: (r) => ({ b0: r.num(20, 90, 1), b1: r.num(0.5, 9, 0.1), f: r.num(82, 880, 1), turns: r.num(20, 300, 10), mm: r.num(1.5, 6, 0.1), ms: r.num(0.05, 6, 0.05) }),
    sensible: ({ f, ms }) => readablePhase(2 * Math.PI * f * ms * 1e-3),
    solve: ({ b0, b1, f, turns, mm, ms }) => {
      const area = Math.PI * (mm * 1e-3) ** 2;
      const omega = 2 * Math.PI * f;
      const phase = omega * ms * 1e-3;
      const max = turns * area * b1 * 1e-3 * omega * 1e3;
      const now = -max * Math.cos(phase);
      return {
        text: tex`Sotto una corda d'acciaio di una chitarra elettrica c'è una bobina con ${turns} spire di raggio $${qty(mm, 'mm')}$. Quando la corda vibra a $${qty(f, 'Hz')}$, il campo magnetico perpendicolare alla bobina è $$B(t) = ${num(b0)} + ${num(b1)}\,\sin(2\pi f t)$$ con $B$ in millitesla.

Trova l'ampiezza della fem indotta nella bobina e il suo valore all'istante $t = ${qty(ms, 'ms')}$.`,
        parts: [
          {
            id: 'max', label: '(a) Ampiezza (valore massimo) della fem', value: max, unit: 'mV',
            wrong: [
              { value: max * (b0 + b1) / b1, message: 'Hai tenuto conto anche del campo costante: la sua derivata è nulla, conta solo la parte che oscilla.' },
              { value: max * b0 / b1, message: 'Hai usato il campo costante: conta solo la parte che oscilla.' },
              { value: max / (2 * Math.PI), message: 'Hai usato la frequenza f al posto della pulsazione ω = 2πf.' },
              { value: max / omega, message: 'Nella derivata del seno manca il fattore ω = 2πf.' },
              { value: max / turns, message: 'Hai contato una spira sola: le fem delle spire si sommano.' },
              { value: max / Math.SQRT2, message: 'Questo è il valore efficace: qui si chiede il massimo.' },
            ],
          },
          {
            id: 'ora', label: tex`(b) Fem a $t = ${qty(ms, 'ms')}$ (positiva nel verso in cui una corrente, con la regola della mano destra, darebbe un campo concorde con $B$)`, value: now, unit: 'mV',
            wrong: [
              { value: -now, message: 'Il modulo è giusto, il segno no: la legge di Faraday ha un segno meno, la fem si oppone alla variazione del flusso.' },
              { value: -max * Math.sin(phase), message: 'La derivata del seno è il coseno: hai lasciato il seno.' },
              { value: -max * Math.cos(phase * Math.PI / 180), message: DEGREES },
              { value: -max, message: 'Questo è il valore a t = 0: all\'istante richiesto il coseno non vale 1.' },
              { value: max, message: 'Questa è l\'ampiezza, con un segno: all\'istante richiesto va moltiplicata per il coseno.' },
            ],
          },
        ],
        steps: [
          tex`Area di una spira: $A = \pi r^2 = \pi\cdot(${num(mm * 1e-3)})^2 = ${qty(area, 'm²')}$. Pulsazione: $\omega = 2\pi f = 2\pi\cdot ${num(f)} = ${qty(omega, 'rad/s')}$.`,
          tex`La parte costante del campo non contribuisce: $\mathcal{E} = -NA\dfrac{dB}{dt} = -NAB_1\,\omega\cos\omega t$.`,
          tex`(a) Ampiezza: $$\mathcal{E}_{\max} = NAB_1\,\omega = ${turns}\cdot ${num(area)}\cdot ${num(b1 * 1e-3)}\cdot ${num(omega)} = ${qty(max * 1e-3, 'V')}$$ cioè $${qty(max, 'mV')}$.`,
          tex`(b) L'angolo, in radianti, è $\omega t = 2\pi\cdot ${num(f)}\cdot ${num(ms * 1e-3)} = ${num(phase)}$: $$\mathcal{E} = -${num(max)}\cdot\cos(${num(phase)}) = ${qty(now, 'mV')}$$`,
        ],
      };
    },
  }),
};

export const INDUZIONE: CalcExercise[] = [spira, bobina, aereo, sbarra, omopolare, alternatore, inversione, pickup];
