/** Gli 8 esercizi di «Esercizi - Corrente Elettrica e Circuiti RC». */
import type { CalcExercise } from '@so/shared';
import { COSTANTI, distinct, E_CHARGE, instanceFrom, K, M_E, num, qty, round3, wellConditioned } from './lib.ts';

const tex = String.raw;
const source = (n: number) => ({ note: 'Esercizi - Corrente Elettrica e Circuiti RC', section: `Esercizio ${n}` });

const orbita: CalcExercise = {
  id: 'corrente-orbitale', title: 'Corrente di un elettrone in orbita', chapter: 4, study: ['4.1'], source: source(1),
  law: {
    question: 'Una carica $e$ percorre sempre la stessa circonferenza con velocità costante. A quale corrente media equivale?',
    options: [
      tex`$I = \dfrac{e}{T}$, con $T$ il tempo di un giro`,
      tex`$I = e\,T$, con $T$ il tempo di un giro`,
      tex`$I = \dfrac{e}{2T}$, con $T$ il tempo di un giro`,
      tex`$I = e\,v$`,
    ],
    correct: 0,
    why: [
      'La corrente è la carica che passa in un punto diviso il tempo: a ogni giro ne passa una intera.',
      'Il prodotto di una carica per un tempo non è una corrente: serve carica diviso tempo.',
      'In un giro l\'elettrone passa una volta sola da ogni punto, ma con tutta la sua carica, non con metà.',
      'Le dimensioni non tornano: C·m/s non è un ampere. Manca una lunghezza al denominatore.',
    ],
  },
  instance: instanceFrom({
    original: { r: 5.29e-11, v: 2.19e6 },
    draw: (rng) => {
      const r = rng.num(5.3e-11, 9e-10, 1e-12);
      // la velocità con cui l'attrazione del protone tiene l'elettrone su quell'orbita
      return { r, v: round3(Math.sqrt(K * E_CHARGE ** 2 / (M_E * r))) };
    },
    solve: ({ r, v }) => {
      const t = 2 * Math.PI * r / v;
      const mA = E_CHARGE / t * 1e3;
      return {
        text: tex`In un modello planetario dell'atomo di idrogeno l'elettrone gira attorno al protone su una circonferenza di raggio $${qty(r, 'm')}$, con velocità costante di $${qty(v, 'm/s')}$.

Trova l'intensità della corrente media a cui equivale questo moto.

Usa ${COSTANTI.e}.`,
        parts: [{
          id: 'I', label: 'Intensità di corrente (modulo)', value: mA, unit: 'mA',
          wrong: [
            { value: mA / 2, message: 'C\'è un fattore ½ di troppo: la circonferenza è 2πr, e a ogni giro passa una carica e intera.' },
            { value: mA * 2, message: 'La circonferenza è 2πr, non πr.' },
            { value: mA * 2 * Math.PI, message: 'Hai diviso per il raggio: in un giro l\'elettrone percorre la circonferenza, 2πr.' },
          ],
        }],
        steps: [
          tex`Tempo di un giro: $$T = \frac{2\pi r}{v} = \frac{2\cdot \pi\cdot ${num(r)}}{${num(v)}} = ${qty(t, 's')}$$`,
          tex`In un tempo $T$ passa da ogni punto dell'orbita una carica $e$: $$I = \frac{e}{T} = \frac{ev}{2\pi r} = \frac{${num(E_CHARGE)}\cdot ${num(v)}}{2\cdot \pi\cdot ${num(r)}} = ${qty(mA * 1e-3, 'A')} = ${qty(mA, 'mA')}$$`,
          'L\'elettrone è negativo: la corrente convenzionale gira nel verso opposto al suo moto.',
        ],
      };
    },
  }),
};

/** «Un filo …» ed elettroni di conduzione per m³. */
const CONDUCTORS = [['di rame', 8.49e28], ['d\'argento', 5.86e28], ['d\'oro', 5.9e28], ['di alluminio', 1.81e29]] as const;

const deriva: CalcExercise = {
  id: 'velocita-di-deriva', title: 'Velocità di deriva in un filo', chapter: 4, study: ['4.1'], source: source(2),
  law: {
    question: 'Quale relazione lega la velocità di deriva degli elettroni alla corrente in un filo di sezione $A$?',
    options: [
      tex`$v_d = \dfrac{I\,n\,e}{A}$`,
      tex`$v_d = \dfrac{I}{n\,e\,A}$`,
      tex`$v_d = \dfrac{I\,A}{n\,e}$`,
      tex`$v_d = \dfrac{I}{A}$`,
    ],
    correct: 1,
    why: [
      'Le dimensioni non tornano: $n$ ed $e$ vanno al denominatore.',
      'In un secondo passano gli elettroni contenuti in un tratto lungo $v_d$, cioè $nAv_d$, ciascuno con carica $e$: $I = neAv_d$.',
      'L\'area va al denominatore: è $I/A$ la densità di corrente.',
      'Questa è la densità di corrente, in A/m²: va ancora divisa per la carica mobile contenuta in un metro cubo.',
    ],
  },
  instance: instanceFrom<{ metal: string; n: number; mm: number; amp: number; f: number }>({
    original: { metal: 'di rame', n: 8.49e28, mm: 1.25, amp: 3.7, f: 2 },
    draw: (r) => {
      const [metal, n] = r.pick(CONDUCTORS);
      return { metal, n, mm: r.num(0.4, 2, 0.05), amp: r.num(0.5, 12, 0.1), f: r.pick([1.5, 2, 2.5, 3]) };
    },
    // oltre, un filo comune si scalda troppo
    sensible: ({ mm, amp }) => amp / (Math.PI * (mm * 1e-3) ** 2) <= 1e7,
    solve: ({ metal, n, mm, amp, f }) => {
      const r = mm * 1e-3;
      const j = amp / (Math.PI * r ** 2);
      const v = j / (n * E_CHARGE);
      return {
        text: tex`Un filo ${metal} a sezione circolare, di **raggio** $${qty(mm, 'mm')}$, è percorso da una corrente di $${qty(amp, 'A')}$. Nel metallo ci sono $${qty(n, 'm^{-3}')}$ elettroni di conduzione per unità di volume.

- (a) Trova la densità di corrente.
- (b) Trova la velocità di deriva degli elettroni.
- (c) Un secondo filo ha la stessa sezione e la stessa corrente, ma è di un ipotetico metallo con una densità di elettroni di conduzione $${num(f)}$ volte più grande. Quanto vale lì la velocità di deriva?

Usa ${COSTANTI.e}.`,
        parts: [
          {
            id: 'J', label: '(a) Densità di corrente (modulo)', value: j, unit: 'A/m²',
            wrong: [
              { value: j / 4, message: 'Hai usato il diametro al posto del raggio: la sezione è πr².' },
              { value: 4 * j, message: 'Il dato è già il raggio: non va diviso per due.' },
              { value: j * Math.PI, message: 'Manca π nella sezione: è un cerchio, A = πr².' },
            ],
          },
          {
            id: 'v', label: '(b) Velocità di deriva nel primo filo (modulo)', value: v, unit: 'm/s',
            wrong: [
              { value: v / 4, message: 'Hai usato il diametro al posto del raggio: la sezione è πr².' },
              { value: 4 * v, message: 'Il dato è già il raggio: non va diviso per due.' },
              { value: v * Math.PI, message: 'Manca π nella sezione: è un cerchio, A = πr².' },
            ],
          },
          {
            id: 'v2', label: '(c) Velocità di deriva nel secondo filo (modulo)', value: v / f, unit: 'm/s',
            wrong: [
              { value: v * f, message: 'È il contrario: con più elettroni a trasportare la stessa corrente, ciascuno va più piano.' },
              { value: v, message: 'La velocità di deriva dipende anche dalla densità di elettroni, che qui è diversa.' },
            ],
          },
        ],
        steps: [
          tex`(a) Con $r = ${qty(r, 'm')}$: $$J = \frac{I}{\pi r^2} = \frac{${num(amp)}}{\pi\cdot (${num(r)})^2} = ${qty(j, 'A/m²')}$$`,
          tex`(b) Da $J = n e v_d$: $$v_d = \frac{J}{ne} = \frac{${num(j)}}{${num(n)}\cdot ${num(E_CHARGE)}} = ${qty(v, 'm/s')}$$`,
          tex`(c) $J$ è la stessa e $n$ è $${num(f)}$ volte più grande, quindi la velocità è altrettante volte più piccola: $$v_d' = \frac{v_d}{${num(f)}} = \frac{${num(v)}}{${num(f)}} = ${qty(v / f, 'm/s')}$$`,
          tex`Controllo: la deriva è lentissima rispetto al moto termico degli elettroni (circa $10^6\,\mathrm{m/s}$). Una lampadina si accende subito perché è il campo a propagarsi in fretta, non gli elettroni.`,
        ],
      };
    },
  }),
};

/** Resistività a 20 °C, in 10⁻⁸ Ω·m. */
const RESISTIVITY = [
  ['argento', 1.59], ['rame', 1.7], ['oro', 2.44], ['alluminio', 2.82], ['tungsteno', 5.6], ['ferro', 10], ['platino', 11], ['piombo', 22],
] as const;

const metallo: CalcExercise = {
  id: 'resistivita-metallo', title: 'Riconoscere un metallo dalla resistività', chapter: 4, study: ['4.2'], source: source(3),
  law: {
    question: 'Di un filo si conoscono la resistenza $R$, la lunghezza $L$ e la sezione $A$. Quale grandezza dice di che materiale è fatto?',
    options: [
      tex`$\rho = \dfrac{RL}{A}$`,
      tex`La resistenza $R$, da sola`,
      tex`$\rho = \dfrac{RA}{L}$`,
      tex`$\rho = \dfrac{L}{RA}$`,
    ],
    correct: 2,
    why: [
      'Lunghezza e sezione sono scambiate: un filo più lungo resiste di più, uno più grosso di meno.',
      'La resistenza dipende anche dalla forma: due fili dello stesso metallo possono avere resistenze molto diverse.',
      'Da $R = \\rho L/A$ si ricava la resistività, che dipende dal materiale e dalla temperatura ma non dalla forma del filo.',
      'Questa è la conducibilità, cioè l\'inverso della resistività.',
    ],
  },
  instance: instanceFrom({
    original: { metal: 'argento', length: 50, mm: 2, volt: 9.11, amp: 36 },
    draw: (r) => {
      const [metal, rho] = r.pick(RESISTIVITY);
      const [length, mm, amp] = [r.num(10, 90, 1), r.num(0.6, 3, 0.05), r.num(0.5, 40, 0.1)];
      return { metal: metal as string, length, mm, amp, volt: round3(amp * rho * 1e-8 * length / (Math.PI * (mm * 0.5e-3) ** 2)) };
    },
    sensible: ({ mm, amp, volt }) => amp / (Math.PI * (mm * 0.5e-3) ** 2) <= 1.2e7 && volt >= 0.5 && volt <= 100,
    solve: ({ metal, length, mm, volt, amp }) => {
      const res = volt / amp;
      const area = Math.PI * (mm * 0.5e-3) ** 2;
      const rho = res * area / length;
      return {
        text: tex`Un filo metallico lungo $${qty(length, 'm')}$, a sezione circolare di **diametro** $${qty(mm, 'mm')}$, si trova a 20 °C. Quando ai suoi estremi c'è una differenza di potenziale di $${qty(volt, 'V')}$ è percorso da $${qty(amp, 'A')}$.

Trova la resistenza del filo e la resistività del metallo. Di quale metallo potrebbe trattarsi? (La tabella per il confronto è nello svolgimento.)`,
        parts: [
          {
            id: 'R', label: 'Resistenza del filo', value: res, unit: 'Ω',
            wrong: distinct(res, [{ value: amp / volt, message: 'Hai invertito il rapporto: R = ΔV/I.' }]),
          },
          {
            id: 'rho', label: 'Resistività del metallo', value: rho, unit: 'Ω·m',
            wrong: [
              { value: 4 * rho, message: 'Hai usato il diametro al posto del raggio: la sezione è π(d/2)².' },
              { value: rho / Math.PI, message: 'Manca π nella sezione: è un cerchio, A = πr².' },
            ],
          },
        ],
        steps: [
          tex`Dalla legge di Ohm: $$R = \frac{\Delta V}{I} = \frac{${num(volt)}}{${num(amp)}} = ${qty(res, 'Ω')}$$`,
          tex`Il raggio è metà del diametro, $r = ${qty(mm * 0.5e-3, 'm')}$: $$A = \pi r^2 = \pi\cdot (${num(mm * 0.5e-3)})^2 = ${qty(area, 'm²')}$$`,
          tex`Da $R = \rho L/A$: $$\rho = \frac{RA}{L} = \frac{${num(res)}\cdot ${num(area)}}{${num(length)}} = ${qty(rho, 'Ω·m')}$$`,
          `Resistività a 20 °C, in unità di $10^{-8}\\,\\mathrm{\\Omega\\cdot m}$: ${RESISTIVITY.map(([m, x]) => `${m} $${num(x)}$`).join('; ')}. Il valore più vicino è quello di: **${metal}**.`,
        ],
      };
    },
  }),
};

const ALPHA_W = 4.5e-3;

const filamento: CalcExercise = {
  id: 'temperatura-filamento', title: 'Temperatura di un filamento caldo', chapter: 4, study: ['4.3'], source: source(4),
  law: {
    question: 'La resistività di un filamento cresce linearmente con la temperatura. Se la resistenza passa da $R_0$ (a $T_0$) a $R$, quanto vale $T$?',
    options: [
      tex`$T = T_0 + \dfrac{R-R_0}{\alpha}$`,
      tex`$T = T_0 + \dfrac{R-R_0}{\alpha R}$`,
      tex`$T = T_0\,\dfrac{R}{R_0}$`,
      tex`$T = T_0 + \dfrac{R-R_0}{\alpha R_0}$`,
    ],
    correct: 3,
    why: [
      'Le dimensioni non tornano: $\\alpha$ dice la variazione **relativa** della resistenza per ogni grado.',
      'La variazione relativa si calcola rispetto alla resistenza iniziale, quella a cui si riferisce $\\alpha$.',
      'La resistenza non è proporzionale alla temperatura: varia linearmente a partire da $R_0$, con pendenza $\\alpha R_0$.',
      'Si ricava da $R = R_0[1+\\alpha(T-T_0)]$.',
    ],
  },
  instance: instanceFrom({
    original: { r0: 19, r: 140, t0: 20 },
    draw: (rng) => {
      const [r0, t0] = [rng.num(2, 40, 0.1), rng.num(15, 28, 0.5)];
      return { r0, t0, r: round3(r0 * (1 + ALPHA_W * (rng.num(1000, 2700, 10) - t0))) };
    },
    solve: ({ r0, r, t0 }) => {
      const delta = (r - r0) / (ALPHA_W * r0);
      const t = t0 + delta;
      return {
        text: tex`Il filamento di tungsteno di una lampadina ha una resistenza di $${qty(r0, 'Ω')}$ a $${qty(t0, '°C')}$ e di $${qty(r, 'Ω')}$ quando la lampadina è accesa.

Trova la temperatura del filamento acceso, supponendo che la resistività vari linearmente con la temperatura in tutto l'intervallo.

Coefficiente di temperatura del tungsteno: $\alpha = ${num(ALPHA_W)}\,\mathrm{°C^{-1}}$, riferito alla temperatura iniziale.`,
        parts: [{
          id: 'T', label: 'Temperatura del filamento acceso (in °C o in K)', value: t, unit: '°C',
          wrong: distinct(t, [
            { value: delta - 273.15, message: 'Questo è l\'aumento di temperatura, in kelvin: va sommato alla temperatura iniziale.' },
            { value: t0 + (r - r0) / ALPHA_W, message: 'Manca R₀ al denominatore: α dà la variazione relativa, quindi si divide per αR₀.' },
            { value: t0 + (r - r0) / (ALPHA_W * r), message: 'Hai diviso per la resistenza a caldo: la variazione relativa si riferisce a R₀, quella iniziale.' },
            { value: t0 + r / (ALPHA_W * r0), message: 'Hai usato R al posto della variazione R − R₀.' },
            { value: t + 273.15, message: 'Questo è il valore in kelvin, scritto in gradi Celsius.' },
            { value: t - 273.15, message: 'Questo è il valore in gradi Celsius scritto in kelvin: per passare ai kelvin si aggiunge 273.' },
          ]),
          // dista dal valore giusto quanto un arrotondamento: si accetta, ma lo si dice
          caution: [{ value: delta, message: 'Se però questo è l\'aumento di temperatura T − T₀, va ancora sommata la temperatura iniziale T₀.' }],
        }],
        steps: [
          tex`Se la resistività è lineare nella temperatura lo è anche la resistenza: $R = R_0\left[1+\alpha(T-T_0)\right]$.`,
          tex`Si ricava l'aumento di temperatura: $$T-T_0 = \frac{R-R_0}{\alpha R_0} = \frac{${num(r)}-${num(r0)}}{${num(ALPHA_W)}\cdot ${num(r0)}} = ${qty(delta, '°C')}$$ (l'aumento sarebbe lo stesso numero in kelvin).`,
          tex`Quindi $$T = T_0 + \frac{R-R_0}{\alpha R_0} = ${num(t0)} + ${num(delta)} = ${qty(t, '°C')}$$`,
        ],
      };
    },
  }),
};

const torcia: CalcExercise = {
  id: 'torcia-resistenza-interna', title: 'Torcia con batterie reali', chapter: 4, study: ['4.5', '4.4', '4.3'], source: source(5),
  law: {
    question: tex`Due batterie uguali di fem $\mathcal{E}$, con resistenze interne $r_1$ e $r_2$, sono in serie con una lampadina di resistenza $R$. Quanto vale la corrente?`,
    options: [
      tex`$I = \dfrac{2\mathcal{E}}{R}$`,
      tex`$I = \dfrac{2\mathcal{E}}{R+r_1+r_2}$`,
      tex`$I = \dfrac{\mathcal{E}}{R+r_1+r_2}$`,
      tex`$I = \dfrac{2\mathcal{E}}{R-r_1-r_2}$`,
    ],
    correct: 1,
    why: [
      'Così le batterie sarebbero ideali: la corrente attraversa anche le loro resistenze interne.',
      'In serie le fem concordi si sommano, e si sommano tutte le resistenze attraversate dalla stessa corrente.',
      'Le batterie sono due, in serie e con lo stesso verso: le fem si sommano.',
      'Le resistenze interne sono in serie con la lampadina: aumentano la resistenza totale, non la riducono.',
    ],
  },
  instance: instanceFrom({
    original: { emf: 1.5, r1: 0.255, r2: 0.153, mA: 600 },
    draw: (r) => ({ emf: r.num(1.2, 1.65, 0.05), r1: r.num(0.1, 0.5, 0.005), r2: r.num(0.1, 0.5, 0.005), mA: r.num(200, 900, 10) }),
    sensible: ({ emf, r1, r2, mA }) => {
      const total = 2 * emf / (mA * 1e-3);
      return wellConditioned(total, -(r1 + r2)) && (r1 + r2) / total <= 0.35;
    },
    solve: ({ emf, r1, r2, mA }) => {
      const i = mA * 1e-3;
      const total = 2 * emf / i;
      const inner = r1 + r2;
      const bulb = total - inner;
      const lost = 100 * inner / total;
      return {
        text: tex`In una torcia due batterie da $${qty(emf, 'V')}$ sono in serie, con i poli orientati nello stesso verso. Le loro resistenze interne sono $${qty(r1, 'Ω')}$ e $${qty(r2, 'Ω')}$. Con la torcia accesa la lampadina è percorsa da $${qty(mA, 'mA')}$.

- (a) Trova la resistenza della lampadina.
- (b) Quale frazione dell'energia fornita dalle reazioni chimiche si trasforma in energia interna (calore) nelle batterie stesse?`,
        parts: [
          {
            id: 'R', label: '(a) Resistenza della lampadina', value: bulb, unit: 'Ω',
            wrong: distinct(bulb, [
              { value: total, message: 'Questa è la resistenza di tutto il circuito: vanno tolte le due resistenze interne.' },
              { value: total + inner, message: 'Le resistenze interne vanno sottratte dalla resistenza totale, non aggiunte.' },
              { value: total / 2 - inner, message: 'Le batterie sono due in serie: la fem totale è il doppio di quella di una.' },
            ]),
          },
          {
            id: 'f', label: '(b) Frazione dell\'energia dissipata nelle batterie (numero puro o in %)', value: lost, unit: '%',
            wrong: distinct(lost, [
              { value: 100 * inner / bulb, message: 'Hai diviso per la sola resistenza della lampadina: l\'energia fornita si distribuisce su tutta la resistenza del circuito, interne comprese.' },
              { value: 100 - lost, message: 'Questa è la frazione che arriva alla lampadina.' },
              { value: 100 * r1 / total, message: 'Hai contato una sola batteria: dissipano tutte e due.' },
              { value: 100 * r2 / total, message: 'Hai contato una sola batteria: dissipano tutte e due.' },
              { value: 2 * lost, message: 'Hai contato la fem di una sola batteria: l\'energia chimica viene da tutte e due.' },
            ]),
          },
        ],
        steps: [
          tex`Le due fem si sommano, $2\cdot ${num(emf)} = ${qty(2 * emf, 'V')}$, e la resistenza totale del circuito è $$R + r_1 + r_2 = \frac{2\mathcal{E}}{I} = \frac{${num(2 * emf)}}{${num(i)}} = ${qty(total, 'Ω')}$$`,
          tex`(a) Tolte le resistenze interne: $$R = \frac{2\mathcal{E}}{I} - r_1 - r_2 = ${num(total)} - ${num(r1)} - ${num(r2)} = ${qty(bulb, 'Ω')}$$`,
          tex`(b) L'energia chimica fornita ogni secondo è $2\mathcal{E}I$, quella dissipata nelle batterie $I^2(r_1+r_2)$: $$\frac{I^2(r_1+r_2)}{2\mathcal{E}I} = \frac{r_1+r_2}{R+r_1+r_2} = \frac{${num(r1)}+${num(r2)}}{${num(total)}} = ${num(lost / 100)}$$ cioè il $${num(lost)}\,\%$.`,
        ],
      };
    },
  }),
};

/** `e3` negativa: polo positivo verso B. Correnti in ampere. */
interface TwoLoops { e1: number; e3: number; r1: number; r2: number; r3: number }

const loopCurrents = ({ e1, e3, r1, r2, r3 }: TwoLoops) => {
  const det = (r1 + r2) * (r2 + r3) - r2 ** 2;
  const i1 = (e1 * (r2 + r3) - e3 * r2) / det;
  const i3 = (e3 * (r1 + r2) - e1 * r2) / det;
  return { det, i1, i2: i1 + i3, i3 };
};

const kirchhoff: CalcExercise = {
  id: 'kirchhoff-due-maglie', title: 'Circuito a due maglie', chapter: 4, study: ['4.4'], source: source(6),
  law: {
    question: 'Tre rami collegano gli stessi due nodi. Quali equazioni servono per trovare le tre correnti?',
    options: [
      'Le due equazioni ai nodi e una di maglia.',
      'Le tre equazioni di maglia: le due interne e quella del contorno.',
      'Nessun sistema: basta la legge di Ohm in ogni maglia, come se l\'altra non ci fosse.',
      'Una equazione ai nodi e due di maglia.',
    ],
    correct: 3,
    why: [
      'Le equazioni ai due nodi dicono la stessa cosa: ne conta una sola, e le equazioni utili sarebbero due per tre incognite.',
      'Quella del contorno è la combinazione delle altre due: non aggiunge niente. E manca la conservazione della carica nel nodo.',
      'Le maglie hanno un ramo in comune, percorso dalla corrente di tutte e due: non si possono separare.',
      'Sono tre equazioni indipendenti per tre incognite: conservazione della carica in un nodo e dell\'energia nelle due maglie.',
    ],
  },
  instance: instanceFrom<TwoLoops>({
    original: { e1: 5.8, e3: 3.1, r1: 220, r2: 370, r3: 150 },
    draw: (r) => ({
      e1: r.num(1.5, 12, 0.1), e3: r.sign() * r.num(1.5, 12, 0.1),
      r1: r.num(50, 900, 10), r2: r.num(50, 900, 10), r3: r.num(50, 900, 10),
    }),
    // in qualunque ordine si risolva il sistema, nessuna differenza quasi nulla
    sensible: (d) => {
      const { e1, e3, r1, r2, r3 } = d;
      const { i1, i2, i3 } = loopCurrents(d);
      const pairs = [
        [i1, i3], [i2, -i1], [i2, -i3], [e1, -i2 * r2], [e1, -i1 * r1], [e3, -i2 * r2], [e3, -i3 * r3],
        [e1 * (r2 + r3), -e3 * r2], [e3 * (r1 + r2), -e1 * r2], [(r1 + r2) * (r2 + r3), -(r2 ** 2)],
        // maglia esterna
        [e1 - e3, -i1 * r1],
      ] as const;
      return pairs.every(([a, b]) => wellConditioned(a, b));
    },
    solve: (d) => {
      const { e1, e3, r1, r2, r3 } = d;
      const now = loopCurrents(d);
      const flipped = loopCurrents({ ...d, e3: -e3 });
      const side = e3 > 0 ? 'A' : 'B';
      const other = tex`${e3 > 0 ? '' : '-'}\mathcal{E}_3`;
      const v3 = e3 > 0 ? num(e3) : `(${num(e3)})`;
      const part = (n: 1 | 2 | 3, to: string, extra: { value: number; message: string }[]) => {
        const value = now[`i${n}`] * 1e3;
        return {
          id: `I${n}`, label: tex`Corrente $I_${n}$ nel ramo ${n}, con il segno (positiva se va verso **${to}**)`, value, unit: 'mA',
          // metodi validi, arrotondati a ogni passaggio, si scostano di qualche punto percentuale. Con i dati della nota I₃ è
          // molto più piccola delle altre: è una differenza, e dalla maglia esterna viene −1,73 invece di −1,87 mA
          tol: Math.abs(value) < 0.4e3 * Math.max(...[now.i1, now.i2, now.i3].map(Math.abs)) ? 0.08 : 0.05,
          wrong: [
            { value: -value, message: `Il modulo è giusto, il segno no: la corrente è positiva se nel ramo ${n} va verso ${to}.` },
            { value: flipped[`i${n}`] * 1e3, message: `Hai preso la batteria 3 con la polarità opposta: il suo polo positivo è verso ${side}.` },
            ...extra,
          ],
        };
      };
      const alone = 'Hai trattato la maglia come se l\'altra non ci fosse: in R₂ passano tutte e due le correnti.';
      return {
        text: tex`Due nodi, A e B, sono collegati da tre rami:

- ramo 1: una batteria ideale da $\mathcal{E}_1 = ${qty(e1, 'V')}$, con il polo positivo dalla parte di **A**, in serie con $R_1 = ${qty(r1, 'Ω')}$;
- ramo 2: solo il resistore $R_2 = ${qty(r2, 'Ω')}$;
- ramo 3: una batteria ideale da $\mathcal{E}_3 = ${qty(Math.abs(e3), 'V')}$, con il polo positivo dalla parte di **${side}**, in serie con $R_3 = ${qty(r3, 'Ω')}$.

Disegna il circuito e trova le tre correnti. Versi da usare: $I_1$ e $I_3$ positive se vanno da B **verso A** nel loro ramo, $I_2$ positiva se va da A **verso B**.`,
        parts: [
          part(1, 'A', [{ value: e1 / (r1 + r2) * 1e3, message: alone }]),
          part(2, 'B', [{ value: (now.i1 - now.i3) * 1e3, message: 'Segno sbagliato nell\'equazione al nodo: I₁ e I₃ entrano tutte e due in A, quindi I₂ = I₁ + I₃.' }]),
          part(3, 'A', [{ value: e3 / (r2 + r3) * 1e3, message: alone }]),
        ],
        steps: [
          tex`Nodo A: $I_1$ e $I_3$ entrano, $I_2$ esce, quindi $I_2 = I_1 + I_3$.`,
          tex`Maglia dei rami 1 e 2: $\mathcal{E}_1 - R_1I_1 - R_2I_2 = 0$. Maglia dei rami 3 e 2: $${other} - R_3I_3 - R_2I_2 = 0$${e3 > 0 ? '' : tex` (la fem ha il segno meno perché spinge la corrente verso B, contro il verso scelto per $I_3$)`}.`,
          tex`Si sostituisce $I_2$: $$(R_1+R_2)I_1 + R_2I_3 = \mathcal{E}_1,\qquad R_2I_1 + (R_2+R_3)I_3 = ${other}$$`,
          tex`Il determinante del sistema è $$D = (R_1+R_2)(R_2+R_3) - R_2^2 = ${num(r1 + r2)}\cdot ${num(r2 + r3)} - (${num(r2)})^2 = ${num(now.det)}\,\mathrm{\Omega^2}$$`,
          tex`Prima corrente: $$I_1 = \frac{${num(e1)}\cdot ${num(r2 + r3)} - ${v3}\cdot ${num(r2)}}{${num(now.det)}} = ${qty(now.i1, 'A')} = ${qty(now.i1 * 1e3, 'mA')}$$`,
          tex`Terza corrente: $$I_3 = \frac{${v3}\cdot ${num(r1 + r2)} - ${num(e1)}\cdot ${num(r2)}}{${num(now.det)}} = ${qty(now.i3, 'A')} = ${qty(now.i3 * 1e3, 'mA')}$$`,
          tex`Dal nodo: $$I_2 = I_1 + I_3 = ${num(now.i1 * 1e3)} ${now.i3 > 0 ? '+' : '-'} ${num(Math.abs(now.i3 * 1e3))} = ${qty(now.i2 * 1e3, 'mA')}$$`,
          'Una corrente negativa non è un errore: scorre nel verso opposto a quello scelto. Per controllo, le tre correnti devono soddisfare anche la maglia esterna, quella dei rami 1 e 3.',
        ],
      };
    },
  }),
};

const caricaRC: CalcExercise = {
  id: 'carica-condensatore-rc', title: 'Carica di un condensatore', chapter: 4, study: ['4.7'], source: source(7),
  law: {
    question: tex`Un condensatore scarico viene collegato, attraverso una resistenza $R$, a una batteria di fem $\mathcal{E}$. Come varia la sua carica?`,
    options: [
      tex`$q(t) = C\mathcal{E}\left(1-e^{-t/RC}\right)$`,
      tex`$q(t) = C\mathcal{E}\,e^{-t/RC}$`,
      tex`$q(t) = \dfrac{\mathcal{E}}{R}\,t$`,
      tex`$q(t) = C\mathcal{E}\left(1-e^{-RC\,t}\right)$`,
    ],
    correct: 0,
    why: [
      'La carica parte da zero e cresce sempre più lentamente verso il valore finale, perché la corrente che la alimenta diminuisce.',
      'È la scarica: qui a $t = 0$ il condensatore sarebbe già carico.',
      'Così la corrente resterebbe quella iniziale, ma diminuisce a mano a mano che il condensatore si carica.',
      'L\'esponente dev\'essere un numero puro: il tempo va diviso per $RC$, che è a sua volta un tempo.',
    ],
  },
  instance: instanceFrom({
    original: { emf: 9, uF: 20, ohm: 100, k: 1 },
    draw: (r) => ({ emf: r.num(1.5, 24, 0.1), uF: r.num(1.5, 90, 0.5), ohm: r.num(50, 950, 10), k: r.pick([0.5, 0.75, 1, 1.25, 1.5, 2]) }),
    // con una potenza di dieci la carica avrebbe le stesse cifre della fem
    sensible: ({ uF }) => uF !== 10,
    solve: ({ emf, uF, ohm, k }) => {
      const ms = ohm * uF * 1e-3;
      const max = uF * emf;
      const q = max * (1 - Math.exp(-k));
      return {
        text: tex`Un condensatore da $${qty(uF, 'µF')}$, inizialmente scarico, viene collegato in serie a un resistore da $${qty(ohm, 'Ω')}$ e a una batteria con fem di $${qty(emf, 'V')}$ e resistenza interna trascurabile.

- (a) Trova la costante di tempo $\tau$ del circuito.
- (b) Trova la carica massima che il condensatore raggiunge.
- (c) Trova la carica al tempo $t = ${num(k)}\,\tau$ dalla chiusura del circuito.`,
        parts: [
          {
            id: 'tau', label: '(a) Costante di tempo', value: ms, unit: 'ms',
            wrong: [{ value: ms * Math.LN2, message: 'Questo è il tempo per arrivare a metà della carica, RC·ln 2: la costante di tempo è RC.' }],
          },
          {
            id: 'Qmax', label: '(b) Carica massima', value: max, unit: 'µC',
            wrong: [{ value: q, message: 'Questa è la carica al tempo indicato in (c): quella massima si raggiunge a regime, quando la corrente è nulla.' }],
          },
          {
            id: 'q', label: tex`(c) Carica a $t = ${num(k)}\,\tau$`, value: q, unit: 'µC',
            wrong: [
              { value: max * Math.exp(-k), message: 'Hai usato la legge della scarica: durante la carica il fattore è 1 − e^(−t/τ).' },
              { value: max, message: 'Questa è la carica finale: a quel tempo il condensatore non è ancora del tutto carico.' },
              ...(k === 1 ? [{ value: max / 2, message: 'Dopo una costante di tempo il condensatore non è carico a metà: il fattore è 1 − 1/e.' }] : []),
            ],
          },
        ],
        steps: [
          tex`(a) $$\tau = RC = ${num(ohm)}\cdot ${num(uF * 1e-6)} = ${qty(ms * 1e-3, 's')} = ${qty(ms, 'ms')}$$`,
          tex`(b) A regime non passa più corrente, quindi sul condensatore c'è tutta la fem: $$Q_{\max} = C\mathcal{E} = ${num(uF * 1e-6)}\cdot ${num(emf)} = ${qty(max * 1e-6, 'C')} = ${qty(max, 'µC')}$$`,
          tex`(c) Durante la carica: $$q = Q_{\max}\left(1-e^{-t/\tau}\right) = ${num(max)}\cdot \left(1-e^{-${num(k)}}\right) = ${qty(q, 'µC')}$$ cioè il $${num(100 * (1 - Math.exp(-k)))}\,\%$ della carica massima.`,
        ],
      };
    },
  }),
};

const resistenzaRC: CalcExercise = {
  id: 'resistenza-da-carica-rc', title: 'Resistenza ricavata dalla carica', chapter: 4, study: ['4.7'], source: source(8),
  law: {
    question: tex`Durante la carica, al tempo $t$, la tensione sul condensatore è $V$. Quale relazione dà la costante di tempo?`,
    options: [
      tex`$\tau = \dfrac{t}{-\ln(V/\mathcal{E})}$`,
      tex`$\tau = \dfrac{t\,\mathcal{E}}{V}$`,
      tex`$\tau = \dfrac{t}{-\ln(1-V/\mathcal{E})}$`,
      tex`$\tau = -t\,\ln(1-V/\mathcal{E})$`,
    ],
    correct: 2,
    why: [
      tex`Si otterrebbe da $V = \mathcal{E}e^{-t/\tau}$, che è la scarica.`,
      'Vale solo all\'inizio, finché la tensione cresce quasi in proporzione al tempo.',
      tex`Da $V = \mathcal{E}(1-e^{-t/\tau})$ si isola l'esponenziale, $e^{-t/\tau} = 1-V/\mathcal{E}$, e si passa al logaritmo.`,
      'Il logaritmo va al denominatore: più la tensione è vicina a quella finale, più il tempo trascorso è grande rispetto a $\\tau$.',
    ],
  },
  instance: instanceFrom({
    original: { uF: 10, emf: 10, volt: 4, t: 3 },
    draw: (r) => ({ uF: r.num(1, 50, 0.5), emf: r.num(5, 24, 0.5), volt: r.num(1, 20, 0.1), t: r.num(0.5, 20, 0.1) }),
    sensible: ({ emf, volt }) => volt / emf >= 0.25 && volt / emf <= 0.85,
    solve: ({ uF, emf, volt, t }) => {
      const x = volt / emf;
      const tau = t / -Math.log(1 - x);
      const k = (seconds: number) => seconds / (uF * 1e-6) * 1e-3;
      return {
        text: tex`Una batteria da $${qty(emf, 'V')}$ carica, attraverso una resistenza $R$, un condensatore da $${qty(uF, 'µF')}$ inizialmente scarico. Dopo $${qty(t, 's')}$ dall'inizio della carica la tensione sul condensatore è $${qty(volt, 'V')}$.

Trova $R$.`,
        parts: [{
          id: 'R', label: 'Resistenza', value: k(tau), unit: 'kΩ',
          wrong: [
            { value: k(t / -Math.log(x)), message: 'Hai usato la legge della scarica: durante la carica e^(−t/τ) = 1 − V/ℰ.' },
            { value: k(t), message: 'Hai preso τ uguale al tempo dato: va ricavata dalla legge esponenziale.' },
            { value: k(t / -Math.log10(1 - x)), message: 'Hai usato il logaritmo in base 10: serve quello naturale.' },
            { value: k(t / x), message: 'La tensione non cresce in proporzione al tempo: serve la legge esponenziale.' },
            { value: k(-t * Math.log(1 - x)), message: 'Il logaritmo va al denominatore: τ = −t / ln(1 − V/ℰ).' },
          ],
        }],
        steps: [
          tex`Durante la carica $V = \mathcal{E}\left(1-e^{-t/\tau}\right)$, quindi $$e^{-t/\tau} = 1-\frac{V}{\mathcal{E}} = 1-\frac{${num(volt)}}{${num(emf)}} = ${num(1 - x)}$$`,
          tex`Con il logaritmo naturale: $$\tau = \frac{t}{-\ln(1-V/\mathcal{E})} = \frac{${num(t)}}{-\ln(${num(1 - x)})} = ${qty(tau, 's')}$$`,
          tex`Da $\tau = RC$: $$R = \frac{\tau}{C} = \frac{${num(tau)}}{${num(uF * 1e-6)}} = ${qty(k(tau) * 1e3, 'Ω')} = ${qty(k(tau), 'kΩ')}$$`,
        ],
      };
    },
  }),
};

export const CORRENTE: CalcExercise[] = [orbita, deriva, metallo, filamento, torcia, kirchhoff, caricaRC, resistenzaRC];
