/** Gli 8 esercizi di «Esercizi - Magnetismo - Sorgenti e Materia». */
import type { CalcExercise } from '@so/shared';
import { COSTANTI, E_CHARGE, instanceFrom, K, M_E, MU, MU0, num, qty, signed } from './lib.ts';

const tex = String.raw;
const source = (n: number) => ({ note: 'Esercizi - Magnetismo - Sorgenti e Materia', section: `Esercizio ${n}` });

const CORRENTE_EQUIVALENTE = tex`**Idea.** Una carica che percorre sempre la stessa circonferenza passa da ogni punto una volta per giro. In media equivale a una spira percorsa da corrente.

$$I = \frac{q}{T},\qquad T = \frac{2\pi r}{v} = \frac{2\pi}{\omega}$$

dove $q$ è la carica che gira, $T$ il periodo (il tempo di un giro), $r$ il raggio della circonferenza, $v$ la velocità della carica e $\omega$ la sua velocità angolare.

**Da dove viene.** La corrente è la carica che attraversa una sezione divisa per il tempo impiegato: in un periodo $T$ passa tutta la carica $q$. Vale per una carica puntiforme in orbita e per un anello carico che ruota. Trovata $I$, il campo è quello di una spira.

**Verso.** La corrente gira come il moto se la carica è positiva, al contrario se è negativa.

**Da evitare.** Scrivere $I = q\,\omega$: $\omega$ conta i radianti al secondo, i giri al secondo sono $\omega/2\pi$.`;

const filo: CalcExercise = {
  id: 'campo-filo-rettilineo', title: 'Campo di un filo rettilineo', chapter: 6, study: ['6.2', '6.3'], source: source(1),
  law: {
    question: 'Quanto vale il campo magnetico a distanza $r$ da un filo rettilineo molto lungo percorso da una corrente $I$?',
    options: [
      tex`$B = \dfrac{\mu_0 I}{4\pi r^2}$`,
      tex`$B = \dfrac{\mu_0 I}{2r}$`,
      tex`$B = \dfrac{\mu_0 I}{2\pi r}$`,
      tex`$B = \mu_0 I$`,
    ],
    correct: 2,
    why: [
      'Il quadrato della distanza compare nel contributo di un singolo tratto di filo; sommando i tratti di un filo lungo resta $1/r$.',
      'È il campo nel centro di una spira circolare di raggio $r$, non quello di un filo dritto.',
      tex`Per il teorema di Ampère, su una circonferenza di raggio $r$ centrata sul filo, $B\cdot 2\pi r = \mu_0 I$.`,
      tex`È la circuitazione del campo attorno al filo: per avere il campo va divisa per la lunghezza del cammino, $2\pi r$.`,
    ],
  },
  instance: instanceFrom({
    original: { current: 2, cm: 25 },
    draw: (r) => ({ current: r.num(0.5, 30, 0.1), cm: r.num(2, 60, 0.5) }),
    solve: ({ current, cm }) => {
      const r = cm * 1e-2;
      const b = MU0 * current / (2 * Math.PI * r);
      return {
        text: tex`Un cavo dritto e sottile, molto lungo, è percorso da una corrente di $${qty(current, 'A')}$.

Trova l'intensità del campo magnetico a $${qty(cm, 'cm')}$ dal cavo.

Usa ${COSTANTI.mu0}.`,
        parts: [{
          id: 'B', label: 'Campo magnetico (modulo)', value: b * 1e6, unit: 'µT',
          wrong: [
            { value: b / r * 1e6, message: 'Hai diviso per il quadrato della distanza: il campo di un filo lungo va come 1/r.' },
            { value: Math.PI * b * 1e6, message: 'Manca π al denominatore: μ₀I/(2r) è il campo nel centro di una spira.' },
            { value: b / 2 * 1e6, message: 'Hai un fattore 2 di troppo al denominatore: B = μ₀I/(2πr), non μ₀I/(4πr).' },
            { value: 2 * Math.PI * b * 1e6, message: 'Manca 2π al denominatore: il cammino di Ampère è lungo 2πr, non r.' },
          ],
        }],
        steps: [
          tex`Distanza in metri: $r = ${num(r)}\,\mathrm{m}$.`,
          tex`Il cavo è molto lungo e si tratta come un filo infinito: $$B = \frac{\mu_0 I}{2\pi r} = \frac{${MU}\cdot ${num(current)}}{2\pi\cdot ${num(r)}} = ${qty(b, 'T')}$$ cioè $${qty(b * 1e6, 'µT')}$.`,
          'Controllo: il campo va come $1/r$, quindi a distanza doppia si dimezza. Le sue linee sono circonferenze attorno al cavo.',
        ],
      };
    },
  }),
};

const IONS = [
  ['di un atomo di idrogeno', 1], ['di uno ione He⁺', 2], ['di uno ione Li²⁺', 3], ['di uno ione Be³⁺', 4],
] as const;

const elettrone: CalcExercise = {
  id: 'campo-elettrone-in-orbita', title: 'Campo di un elettrone in orbita', chapter: 6, study: ['6.2', '6.1'], source: source(2),
  richiamo: CORRENTE_EQUIVALENTE,
  law: {
    question: 'L\'elettrone percorre la circonferenza molte volte al secondo. Come si trova il campo medio che produce sul nucleo?',
    options: [
      tex`Come nel centro di una spira: $B = \dfrac{\mu_0 I}{2r}$, con $I = \dfrac{e}{T}$ e $T = \dfrac{2\pi r}{v}$`,
      tex`Come vicino a un filo: $B = \dfrac{\mu_0 I}{2\pi r}$, con $I = \dfrac{e}{T}$ e $T = \dfrac{2\pi r}{v}$`,
      tex`Come nel centro di una spira: $B = \dfrac{\mu_0 I}{2r}$, con $I = e\,v$`,
      tex`Dalla forza di Lorentz: $B = \dfrac{m_e v}{e\,r}$`,
    ],
    correct: 0,
    why: [
      'La carica $e$ passa da ogni punto dell\'orbita una volta per giro: equivale a una corrente $e/T$ in una spira, e il nucleo sta nel centro.',
      'La corrente equivalente è giusta, ma scorre su una circonferenza che ha il nucleo nel centro, non lungo un filo dritto.',
      'Il prodotto $ev$ si misura in A·m, non in ampere: la corrente è la carica che passa in un punto divisa per il tempo di un giro.',
      'È il campo esterno che terrebbe l\'elettrone su quella circonferenza, non quello che l\'elettrone produce.',
    ],
  },
  instance: instanceFrom({
    original: { system: 'Nel modello di Bohr dell\'atomo di idrogeno', r: 5.29e-11, v: 2.19e6 },
    draw: (d) => {
      const [name, z] = d.pick(IONS);
      const r = d.num(20, 300, 1) * 1e-12;
      // la velocità dell'orbita circolare attorno a un nucleo di carica Ze, con tre cifre
      return { system: `In un modello planetario ${name}`, r: Number(r.toPrecision(3)), v: Number((E_CHARGE * Math.sqrt(K * z / (M_E * r))).toPrecision(3)) };
    },
    solve: ({ system, r, v }) => {
      const period = 2 * Math.PI * r / v;
      const current = E_CHARGE / period;
      const b = MU0 * current / (2 * r);
      return {
        text: tex`${system} un elettrone gira attorno al nucleo su una circonferenza di raggio $${qty(r, 'm')}$, con velocità $${qty(v, 'm/s')}$.

Trova l'intensità del campo magnetico che questo moto produce nel punto in cui si trova il nucleo.

Usa ${COSTANTI.mu0} e ${COSTANTI.e}.`,
        parts: [{
          id: 'B', label: 'Campo magnetico sul nucleo (modulo)', value: b, unit: 'T',
          wrong: [
            { value: b / Math.PI, message: 'Hai usato il campo di un filo dritto, μ₀I/(2πr): nel centro di una spira è μ₀I/(2r).' },
            { value: 2 * b, message: 'Manca il fattore 2 al denominatore: nel centro di una spira B = μ₀I/(2r).' },
            { value: 2 * Math.PI * b, message: 'Nella corrente manca 2π: in un giro l\'elettrone percorre 2πr, quindi I = ev/(2πr).' },
          ],
        }],
        steps: [
          tex`Tempo di un giro: $T = \dfrac{2\pi r}{v} = \dfrac{2\pi\cdot ${num(r)}}{${num(v)}} = ${qty(period, 's')}$.`,
          tex`L'elettrone passa da ogni punto dell'orbita una volta per giro, quindi equivale alla corrente $$I = \frac{e}{T} = \frac{${num(E_CHARGE)}}{${num(period)}} = ${qty(current, 'A')}$$`,
          tex`Il nucleo è nel centro della spira equivalente: $$B = \frac{\mu_0 I}{2r} = \frac{${MU}\cdot ${num(current)}}{2\cdot ${num(r)}} = ${qty(b, 'T')}$$`,
          'La carica dell\'elettrone è negativa: la corrente equivalente gira nel verso opposto al moto, e da questa si ricava il verso del campo con la mano destra.',
        ],
      };
    },
  }),
};

/** Correnti in ampere, positive verso destra; distanze in cm. Il primo filo è sull'asse x, il secondo a y = d. */
interface TwoWires { i1: number; i2: number; d: number; q: number; v: number; at: number }

const rightLeft = (x: number): string => (x > 0 ? 'destra' : 'sinistra');
const upDown = (y: number): string => (y > 0 ? 'l\'alto' : 'il basso');

const dueFili: CalcExercise = {
  id: 'campo-nullo-due-fili', title: 'Due fili paralleli: campo nullo e carica in moto', chapter: 6, study: ['6.2', '5.2'], source: source(3),
  law: {
    question: 'Due fili lunghi e paralleli sono percorsi da corrente. Come si trova il campo in un punto del loro piano?',
    options: [
      tex`Si usa solo il filo più vicino: $B = \dfrac{\mu_0 I}{2\pi r}$`,
      tex`Si sommano le correnti e si usa la distanza dalla retta a metà fra i fili`,
      tex`Si calcola $\dfrac{\mu_0 I}{2\pi r}$ per ogni filo, con la sua distanza, e si sommano sempre i moduli`,
      tex`Si calcola $\dfrac{\mu_0 I}{2\pi r}$ per ogni filo, con la sua distanza, e si sommano i due campi con il loro verso`,
    ],
    correct: 3,
    why: [
      'Anche il filo lontano dà il suo contributo: un filo non fa da schermo all\'altro.',
      'I fili stanno a distanze diverse dal punto, e il campo di ciascuno dipende dalla propria.',
      'I moduli si sommano solo dove i due campi hanno lo stesso verso: va controllato con la mano destra per ogni punto.',
      'Vale la sovrapposizione. Nel piano dei fili tutti e due i campi sono perpendicolari al piano: basta un segno per ciascuno.',
    ],
  },
  instance: instanceFrom<TwoWires>({
    original: { i1: -30, i2: 50, d: 28, q: -2, v: 150, at: 10 },
    draw: (r) => {
      const s = r.sign();
      const d = r.num(10, 50, 1);
      return {
        i1: s * r.num(5, 80, 1), i2: -s * r.num(5, 80, 1), d,
        q: r.sign() * r.num(0.5, 9, 0.1), v: r.sign() * r.num(20, 200, 5), at: r.num(0.2 * d, 0.8 * d, 0.5),
      };
    },
    sensible: ({ i1, i2 }) => { const [a, b] = [Math.abs(i1), Math.abs(i2)]; return Math.abs(a - b) >= 0.3 * Math.max(a, b); },
    solve: ({ i1, i2, d, q, v, at }) => {
      const [a, b] = [Math.abs(i1), Math.abs(i2)];
      const zero = d * i1 / (i1 + i2);
      // lungo z, positivo se esce dal foglio: sopra un filo con corrente verso destra il campo esce
      const field = (i: number, cm: number) => MU0 * i / (2 * Math.PI * cm * 1e-2);
      const [b1, b2] = [field(i1, at), field(i2, at - d)];
      const bz = b1 + b2;
      const vm = v * 1e6;
      const qc = q * 1e-6;
      const cross = -vm * bz;
      const force = qc * cross;
      const electric = -cross;
      const partial = Math.abs(Math.abs(b1) - Math.abs(b2)) / Math.abs(bz);
      const [near, far] = [Math.abs(zero), Math.abs(zero - d)];
      return {
        text: tex`Due fili molto lunghi e paralleli stanno nel piano del foglio, dove l'asse $x$ punta verso destra e l'asse $y$ verso l'alto. Il primo filo coincide con l'asse $x$ e porta una corrente di $${qty(a, 'A')}$ verso ${rightLeft(i1)}; il secondo è la retta $y = ${qty(d, 'cm')}$ e porta una corrente di $${qty(b, 'A')}$ verso ${rightLeft(i2)}.

- (a) In quale punto dell'asse $y$ il campo magnetico totale è nullo?
- (b) Una carica di $${signed(q, 'µC')}$ si muove nel piano dei fili lungo la retta $y = ${qty(at, 'cm')}$, con velocità $${qty(Math.abs(v), 'Mm/s')}$ verso ${rightLeft(v)}. Quale forza magnetica subisce?
- (c) Quale campo elettrico uniforme la farebbe proseguire dritta?

Usa ${COSTANTI.mu0}.`,
        parts: [
          {
            id: 'y', label: tex`(a) Coordinata $y$ del punto in cui il campo è nullo`, value: zero, unit: 'cm',
            wrong: [
              { value: d * a / (a + b), message: 'Hai cercato il punto fra i due fili: con correnti opposte lì i campi hanno lo stesso verso e non si annullano.' },
              { value: d - zero, message: 'Hai scambiato le due correnti: la distanza da ciascun filo è proporzionale alla sua corrente.' },
              { value: zero - d, message: 'Questa è la posizione rispetto al secondo filo: y si misura dal primo.' },
              { value: -zero, message: 'La distanza dal primo filo è giusta, il lato no: il punto sta dalla parte del filo con la corrente minore.' },
            ],
          },
          {
            id: 'F', label: tex`(b) Forza sulla carica: componente lungo $y$ (positiva verso l'**alto**)`, value: force, unit: 'N',
            wrong: [
              { value: -force, message: 'Il modulo è giusto, il verso no: ricontrolla v × B con la mano destra, e poi il segno della carica.' },
              { value: force * partial, message: 'Hai sottratto i due campi: fra due fili con correnti opposte hanno lo stesso verso e si sommano.' },
              { value: force * b1 / bz, message: 'Hai contato solo il campo del primo filo.' },
              { value: force * b2 / bz, message: 'Hai contato solo il campo del secondo filo.' },
            ],
          },
          {
            id: 'E', label: tex`(c) Campo elettrico: componente lungo $y$ (positiva verso l'**alto**)`, value: electric, unit: 'V/m',
            wrong: [
              { value: -electric, message: 'Il modulo è giusto, il verso no: la forza elettrica deve opporsi a quella magnetica, quindi E = −v × B. Il segno della carica non conta.' },
              { value: electric * partial, message: 'Hai sottratto i due campi magnetici: fra due fili con correnti opposte hanno lo stesso verso e si sommano.' },
            ],
          },
        ],
        steps: [
          tex`(a) Con correnti opposte i due campi hanno lo stesso verso fra i fili e versi opposti fuori. Si annullano fuori, dalla parte della corrente minore, cioè ${a < b ? 'sotto il primo filo' : 'sopra il secondo filo'}. Se il punto dista $r_1$ dal primo filo, dal secondo dista $${a < b ? 'r_1 + d' : 'r_1 - d'}$, e i moduli sono uguali se $$\frac{I_1}{r_1} = \frac{I_2}{${a < b ? 'r_1 + d' : 'r_1 - d'}}$$`,
          tex`Da qui $$r_1 = \frac{I_1 d}{${a < b ? 'I_2 - I_1' : 'I_1 - I_2'}} = \frac{${num(a)}\cdot ${num(d)}}{${num(Math.max(a, b))} - ${num(Math.min(a, b))}} = ${qty(near, 'cm')}$$ e quindi $y = ${qty(zero, 'cm')}$. Dal secondo filo sono $${qty(far, 'cm')}$.`,
          tex`(b) La carica passa fra i fili, a $${qty(at, 'cm')}$ dal primo e a $${qty(d - at, 'cm')}$ dal secondo. I due campi ${bz > 0 ? 'escono dal foglio' : 'entrano nel foglio'}, quindi si sommano: $$B = \frac{\mu_0}{2\pi}\left(\frac{I_1}{y} + \frac{I_2}{d-y}\right) = 2{,}00\times 10^{-7}\cdot\left(\frac{${num(a)}}{${num(at * 1e-2)}} + \frac{${num(b)}}{${num((d - at) * 1e-2)}}\right) = ${qty(Math.abs(bz), 'T')}$$`,
          tex`La velocità è perpendicolare al campo, quindi $$F = |q|vB = ${num(Math.abs(qc))}\cdot ${num(Math.abs(vm))}\cdot ${num(Math.abs(bz))} = ${qty(Math.abs(force), 'N')}$$ Con la velocità verso ${rightLeft(v)} e il campo ${bz > 0 ? 'uscente' : 'entrante'}, $\vec v\times\vec B$ punta verso ${upDown(cross)}. La carica è ${q > 0 ? 'positiva: la forza ha lo stesso verso' : 'negativa: la forza ha il verso opposto'}, $F_y = ${qty(force, 'N')}$.`,
          tex`(c) La forza totale è nulla se $\vec E = -\vec v\times\vec B$: $$E = vB = ${num(Math.abs(vm))}\cdot ${num(Math.abs(bz))} = ${qty(Math.abs(electric), 'V/m')}$$ verso ${upDown(electric)}, cioè $E_y = ${qty(electric, 'V/m')}$. Il segno della carica non conta, perché si semplifica.`,
        ],
      };
    },
  }),
};

const forzaFili: CalcExercise = {
  id: 'forza-tra-fili', title: 'Forza fra due fili paralleli', chapter: 6, study: ['6.2', '5.3'], source: source(4),
  richiamo: tex`**Idea.** Un filo percorso da corrente crea un campo magnetico, e l'altro filo, che porta corrente, in quel campo subisce una forza. Vale anche a ruoli scambiati: le due forze sono uguali e opposte.

$$\frac{F}{L} = \frac{\mu_0 I_1 I_2}{2\pi d}$$

dove $F/L$ è la forza su ogni metro di filo, $I_1$ e $I_2$ le correnti nei due fili, $d$ la loro distanza e $\mu_0$ la permeabilità del vuoto. Vale per fili paralleli molto più lunghi di $d$.

**Da dove viene.** A distanza $d$ il primo filo dà un campo $B_1 = \mu_0 I_1/(2\pi d)$, perpendicolare al secondo filo. Su un tratto lungo $L$ di questo agisce la forza $F = I_2 L B_1$: basta dividere per $L$.

**Verso.** Si trova con la mano destra, prima per $\vec B_1$ e poi per $I_2\,\vec L\times\vec B_1$: correnti con lo stesso verso si attraggono, correnti opposte si respingono.

**Da evitare.** Trattare i fili come cariche: qui correnti uguali di verso si attraggono, e la forza va come $1/d$, non come $1/d^2$.`,
  law: {
    question: 'Due fili paralleli a distanza $d$ portano le correnti $I_1$ e $I_2$. Quanto vale la forza per unità di lunghezza su ciascuno?',
    options: [
      tex`$\dfrac{F}{L} = \dfrac{\mu_0 I_1 I_2}{2\pi d^2}$`,
      tex`$\dfrac{F}{L} = \dfrac{\mu_0 I_1 I_2}{2\pi d}$`,
      tex`$\dfrac{F}{L} = \dfrac{\mu_0 (I_1 + I_2)}{2\pi d}$`,
      tex`$\dfrac{F}{L} = \dfrac{\mu_0 I_1}{2\pi d}$`,
    ],
    correct: 1,
    why: [
      'Il quadrato della distanza ricorda la forza fra due cariche puntiformi: il campo di un filo lungo va come $1/d$.',
      tex`Ogni filo sta nel campo dell'altro, $B_1 = \mu_0 I_1/(2\pi d)$, e subisce la forza $I_2 L B_1$.`,
      'La forza è proporzionale a ciascuna corrente: se una si annulla, la forza deve sparire.',
      'È il campo del primo filo, in tesla: per la forza serve anche la corrente che lo subisce.',
    ],
  },
  instance: instanceFrom({
    original: { d: 4, density: 2e-4, i1: 5, repel: true, times: 2 },
    draw: (r) => ({ d: r.num(1, 10, 0.1), density: r.num(0.2e-4, 9.9e-4, 0.1e-4), i1: r.num(2, 20, 0.1), repel: r.pick([true, false]), times: r.pick([2, 3]) }),
    sensible: ({ d, density, i1 }) => { const i2 = density * d * 1e-2 / (2e-7 * i1); return i2 >= 1 && i2 <= 60; },
    solve: ({ d, density, i1, repel, times }) => {
      const dm = d * 1e-2;
      const size = density * 2 * Math.PI * dm / (MU0 * i1);
      const i2 = repel ? -size : size;
      // positiva se attrattiva
      const before = repel ? -density : density;
      const after = -times * before;
      const [now, then] = repel ? ['si respingono', 'si attraggono'] : ['si attraggono', 'si respingono'];
      return {
        text: tex`Due fili lunghi e paralleli, a $${qty(d, 'cm')}$ l'uno dall'altro, ${now} con una forza di $${qty(density, 'N/m')}$ per unità di lunghezza. Nel primo filo la corrente è di $${qty(i1, 'A')}$.

Trova la corrente nel secondo filo. Poi il verso di questa seconda corrente viene invertito e la sua intensità ${times === 2 ? 'raddoppiata' : 'triplicata'}: trova la nuova forza per unità di lunghezza.

Usa ${COSTANTI.mu0}.`,
        parts: [
          {
            id: 'I2', label: 'Corrente nel secondo filo (positiva se ha lo **stesso verso** di quella nel primo, negativa se ha verso opposto)', value: i2, unit: 'A',
            wrong: [
              { value: -i2, message: 'L\'intensità è giusta, il verso no: correnti con lo stesso verso si attraggono, correnti opposte si respingono.' },
              { value: i2 / (2 * Math.PI), message: 'Manca 2π: nella forza c\'è al denominatore, quindi nella corrente va al numeratore.' },
              { value: i2 * i1, message: 'Questo è il prodotto delle due correnti: va ancora diviso per la prima.' },
              { value: i2 * dm, message: 'Hai usato il quadrato della distanza: la forza fra due fili va come 1/d.' },
            ],
          },
          {
            id: 'F', label: 'Nuova forza per unità di lunghezza (positiva se i fili si **attraggono**, negativa se si respingono)', value: after, unit: 'N/m',
            wrong: [
              { value: -after, message: 'L\'intensità è giusta, il verso no: invertendo una sola corrente la forza cambia verso.' },
              { value: times * after, message: 'La forza è proporzionale al prodotto delle correnti, e qui ne è cambiata una sola: il fattore non va al quadrato.' },
              { value: -before, message: 'Hai tenuto conto dell\'inversione, ma non dell\'intensità cambiata.' },
            ],
          },
        ],
        steps: [
          tex`Dalla forza fra due fili, $\dfrac{F}{L} = \dfrac{\mu_0 I_1 I_2}{2\pi d}$, si ricava $$I_2 = \frac{2\pi d\,(F/L)}{\mu_0 I_1} = \frac{2\pi\cdot ${num(dm)}\cdot ${num(density)}}{${MU}\cdot ${num(i1)}} = ${qty(size, 'A')}$$`,
          tex`I fili ${now}, quindi le correnti hanno ${repel ? 'versi opposti' : 'lo stesso verso'}: con il segno richiesto, $I_2 = ${qty(i2, 'A')}$.`,
          tex`La forza è proporzionale al prodotto $I_1 I_2$: se una corrente diventa ${times} volte più intensa, lo diventa anche la forza, $$\frac{F'}{L} = ${times}\cdot ${num(density)} = ${qty(times * density, 'N/m')}$$ Con il verso invertito le correnti ${repel ? 'diventano concordi' : 'diventano opposte'} e i fili ${then}: con il segno richiesto, $${qty(after, 'N/m')}$.`,
        ],
      };
    },
  }),
};

const toroide: CalcExercise = {
  id: 'toroide-tokamak', title: 'Campo in un toroide', chapter: 6, study: ['6.3'], source: source(5),
  law: {
    question: 'Quanto vale il campo dentro un toroide di $N$ spire, a distanza $r$ dal suo asse?',
    options: [
      tex`$B = \dfrac{\mu_0 I}{2\pi r}$`,
      tex`$B = \dfrac{\mu_0 N I}{2r}$`,
      tex`$B = \dfrac{\mu_0 N I}{2\pi r}$`,
      tex`$B = \dfrac{\mu_0 N I}{r^2}$`,
    ],
    correct: 2,
    why: [
      'È il campo di un solo filo: il cammino di Ampère dentro il toroide concatena la corrente $N$ volte.',
      tex`È il campo nel centro di una bobina piatta di $N$ spire. Qui il cammino di Ampère è lungo $2\pi r$.`,
      tex`Su una circonferenza di raggio $r$ interna al toroide il teorema di Ampère dà $B\cdot 2\pi r = \mu_0 N I$.`,
      'Le dimensioni non tornano: il campo è $\\mu_0$ per una corrente diviso una lunghezza, non un\'area.',
    ],
  },
  instance: instanceFrom({
    original: { inner: 0.7, outer: 1.3, turns: 900, ka: 14 },
    draw: (r) => {
      const inner = r.num(0.3, 2, 0.05);
      return { inner, outer: r.num(1.25 * inner, 2.5 * inner, 0.05), turns: r.num(200, 1500, 10), ka: r.num(2, 20, 0.1) };
    },
    sensible: ({ inner, turns, ka }) => 2e-7 * turns * ka * 1e3 / inner <= 12,
    solve: ({ inner, outer, turns, ka }) => {
      const b = (r: number) => MU0 * turns * ka * 1e3 / (2 * Math.PI * r);
      const part = (id: string, label: string, r: number, other: number) => ({
        id, label, value: b(r), unit: 'T',
        wrong: [
          { value: b(other), message: 'Questo è il campo sull\'altro bordo: dentro il toroide il campo non è uniforme, va come 1/r.' },
          { value: b((inner + outer) / 2), message: 'Hai usato il raggio medio: il campo va calcolato alla distanza richiesta.' },
          { value: Math.PI * b(r), message: 'Manca π al denominatore: il cammino di Ampère è lungo 2πr.' },
          { value: b(r) / turns, message: 'Manca il numero di spire: il cammino di Ampère concatena la corrente N volte.' },
        ],
      });
      const step = (name: string, r: number) => tex`${name}, $r = ${qty(r, 'm')}$: $$B = \frac{${MU}\cdot ${turns}\cdot ${num(ka * 1e3)}}{2\pi\cdot ${num(r)}} = ${qty(b(r), 'T')}$$`;
      return {
        text: tex`In un reattore a fusione le bobine sono avvolte a toroide (una ciambella) attorno a un asse. La zona dentro le bobine va da $${qty(inner, 'm')}$ a $${qty(outer, 'm')}$ di distanza dall'asse. Le spire sono ${turns} e in ciascuna passa una corrente di $${qty(ka, 'kA')}$.

Trova l'intensità del campo magnetico dentro il toroide, in corrispondenza del raggio interno e di quello esterno.

Usa ${COSTANTI.mu0}.`,
        parts: [
          part('Bint', '(a) Campo al raggio **interno** (modulo)', inner, outer),
          part('Best', '(b) Campo al raggio **esterno** (modulo)', outer, inner),
        ],
        steps: [
          tex`Si applica il teorema di Ampère a una circonferenza di raggio $r$ dentro il toroide, con il centro sull'asse. La corrente attraversa il cerchio ${turns} volte, una per spira: $B\cdot 2\pi r = \mu_0 N I$, quindi $B = \dfrac{\mu_0 N I}{2\pi r}$.`,
          step('(a) Raggio interno', inner), step('(b) Raggio esterno', outer),
          'Controllo: il campo va come $1/r$, quindi è più intenso vicino all\'asse, dove le spire sono più fitte.',
        ],
      };
    },
  }),
};

const solenoide: CalcExercise = {
  id: 'corrente-nel-solenoide', title: 'Corrente in un solenoide', chapter: 6, study: ['6.2', '6.3'], source: source(6),
  law: {
    question: 'Quanto vale il campo dentro un solenoide lungo $L$, con $N$ spire?',
    options: [
      tex`$B = \mu_0\dfrac{N}{L}I$`,
      tex`$B = \mu_0 N I$`,
      tex`$B = \mu_0 N L I$`,
      tex`$B = \dfrac{\mu_0 N I}{2\pi L}$`,
    ],
    correct: 0,
    why: [
      'Conta la densità di spire $n = N/L$: $B = \\mu_0 n I$, uniforme dentro il solenoide.',
      'Le dimensioni non tornano: serve il numero di spire **per metro**, non quello totale.',
      'La lunghezza va al denominatore: le stesse spire su un tratto più lungo danno un campo minore.',
      tex`Il $2\pi$ compare quando il cammino di Ampère è una circonferenza, come nel filo e nel toroide; qui è un rettangolo.`,
    ],
  },
  instance: instanceFrom({
    original: { turns: 1000, length: 40, b: 1e-4 },
    draw: (r) => ({ turns: r.num(200, 2000, 50), length: r.num(15, 80, 1), b: r.num(1e-4, 50e-4, 0.1e-4) }),
    sensible: ({ turns, length, b }) => { const i = b * length * 1e-2 / (MU0 * turns); return i >= 0.01 && i <= 5 && turns / length <= 50; },
    solve: ({ turns, length, b }) => {
      const l = length * 1e-2;
      const n = turns / l;
      const current = b / (MU0 * n);
      const ma = current * 1e3;
      return {
        text: tex`Un solenoide lungo e sottile ha ${turns} spire distribuite in modo uniforme su $${qty(length, 'cm')}$. Nel suo centro si vuole un campo magnetico di $${qty(b, 'T')}$.

Trova la corrente che deve passare nelle spire.

Usa ${COSTANTI.mu0}.`,
        parts: [{
          id: 'I', label: 'Corrente', value: ma, unit: 'mA',
          wrong: [
            { value: ma / l, message: 'Hai usato il numero totale di spire: serve la densità n = N/L, in spire per metro.' },
            { value: 2 * ma, message: 'Hai un fattore 2 di troppo: metà del campo si ha alle estremità, nel centro è μ₀nI.' },
            { value: 2 * Math.PI * ma, message: 'Il fattore 2π vale per il filo e per il toroide, non per il solenoide.' },
          ],
        }],
        steps: [
          tex`Densità di spire: $n = \dfrac{N}{L} = \dfrac{${turns}}{${num(l)}} = ${num(n)}$ spire al metro.`,
          tex`Dentro un solenoide lungo $B = \mu_0 n I$, quindi $$I = \frac{B}{\mu_0 n} = \frac{${num(b)}}{${MU}\cdot ${num(n)}} = ${qty(current, 'A')}$$ cioè $${qty(ma, 'mA')}$.`,
        ],
      };
    },
  }),
};

const flusso: CalcExercise = {
  id: 'flusso-del-solenoide', title: 'Flusso attraverso un disco e una corona', chapter: 6, study: ['6.2', '7.1'], source: source(7),
  law: {
    question: 'Una superficie piana è perpendicolare all\'asse di un solenoide ideale e in parte ne esce. Quanto vale il flusso?',
    options: [
      'Il campo per tutta l\'area della superficie',
      'Il campo per tutta l\'area della superficie, moltiplicato per il numero di spire',
      'Zero, perché le linee del campo magnetico sono chiuse',
      'Il campo per la sola parte di area che sta dentro il solenoide',
    ],
    correct: 3,
    why: [
      'Fuori da un solenoide ideale il campo è nullo: quella parte di area non è attraversata da linee.',
      'Il numero di spire è già nel campo. Il flusso va moltiplicato per $N$ quando si cerca quello concatenato con tutto l\'avvolgimento.',
      'È nullo il flusso attraverso una superficie **chiusa**. Un disco è una superficie aperta.',
      'Il flusso è la somma di $B\\,dA$ sulla superficie, e il campo c\'è solo dentro il solenoide.',
    ],
  },
  instance: instanceFrom({
    original: { r: 1.25, length: 30, turns: 300, current: 12, disk: 5, a: 0.4, b: 0.8 },
    draw: (d) => {
      const r = d.num(1, 3, 0.05);
      return {
        r, length: d.num(12 * r, 25 * r, 1), turns: d.num(100, 800, 10), current: d.num(1, 20, 0.1),
        disk: d.num(1.5 * r, 5 * r, 0.1), a: d.num(0.2 * r, 0.6 * r, 0.05), b: d.num(0.5 * r, 0.95 * r, 0.05),
      };
    },
    // la corona non deve essere sottile, altrimenti b² − a² perde cifre
    sensible: ({ a, b, turns, length }) => a <= 0.75 * b && turns / length <= 20,
    solve: ({ r, length, turns, current, disk, a, b }) => {
      const n = turns / (length * 1e-2);
      const field = MU0 * n * current;
      /** Flusso in µWb attraverso l'area di un cerchio di raggio `cm`. */
      const through = (cm: number) => field * Math.PI * (cm * 1e-2) ** 2 * 1e6;
      const whole = through(r);
      const ring = through(b) - through(a);
      const sq = (cm: number) => tex`(${num(cm * 1e-2)})^2`;
      return {
        text: tex`Un solenoide di raggio $r = ${qty(r, 'cm')}$ e lungo $${qty(length, 'cm')}$ ha ${turns} spire, percorse da $${qty(current, 'A')}$. Si consideri ideale: campo uniforme dentro, nullo fuori.

A metà della sua lunghezza si considerano due superfici piane, perpendicolari all'asse e centrate su di esso:

- (a) un disco di raggio $R = ${qty(disk, 'cm')}$, più grande del solenoide;
- (b) una corona circolare di raggio interno $a = ${qty(a, 'cm')}$ ed esterno $b = ${qty(b, 'cm')}$, tutta dentro il solenoide.

Trova il flusso del campo magnetico attraverso ciascuna.

Usa ${COSTANTI.mu0}.`,
        parts: [
          {
            id: 'disco', label: '(a) Flusso attraverso il disco (modulo)', value: whole, unit: 'µWb',
            wrong: [
              { value: through(disk), message: 'Hai usato tutta l\'area del disco: fuori dal solenoide il campo è nullo, conta solo l\'area πr² del solenoide.' },
              { value: whole * turns, message: 'Il numero di spire è già nel campo: moltiplicando ancora si ha il flusso concatenato con l\'avvolgimento, non quello attraverso il disco.' },
              { value: whole / Math.PI, message: 'Manca π nell\'area del cerchio.' },
            ],
          },
          {
            id: 'corona', label: '(b) Flusso attraverso la corona (modulo)', value: ring, unit: 'µWb',
            wrong: [
              { value: through(b), message: 'Hai usato tutto il cerchio di raggio b: va tolto il foro, di raggio a.' },
              { value: through(b - a), message: 'L\'area della corona è π(b² − a²), non π(b − a)².' },
              { value: whole, message: 'Questo è il flusso attraverso tutta la sezione del solenoide: la corona ne copre solo una parte.' },
              { value: ring * turns, message: 'Il numero di spire è già nel campo: qui non va moltiplicato di nuovo.' },
            ],
          },
        ],
        steps: [
          tex`Campo dentro il solenoide: $$B = \mu_0\frac{N}{\ell}I = ${MU}\cdot\frac{${turns}}{${num(length * 1e-2)}}\cdot ${num(current)} = ${qty(field, 'T')}$$`,
          tex`(a) Il campo c'è solo dentro il solenoide, quindi l'area utile è $\pi r^2$ e non $\pi R^2$: $$\Phi = B\,\pi r^2 = ${num(field)}\cdot\pi\cdot ${sq(r)} = ${qty(whole * 1e-6, 'Wb')}$$ cioè $${qty(whole, 'µWb')}$.`,
          tex`(b) La corona è tutta dentro: $$\Phi = B\,\pi(b^2 - a^2) = ${num(field)}\cdot\pi\cdot\left(${sq(b)} - ${sq(a)}\right) = ${qty(ring * 1e-6, 'Wb')}$$ cioè $${qty(ring, 'µWb')}$.`,
        ],
      };
    },
  }),
};

const anello: CalcExercise = {
  id: 'anello-carico-rotante', title: 'Campo di un anello carico che ruota', chapter: 6, study: ['6.2', '6.1'], source: source(8),
  richiamo: CORRENTE_EQUIVALENTE,
  law: {
    question: 'Un anello isolante con carica $q$ ruota attorno al suo asse con velocità angolare $\\omega$. A quale corrente equivale?',
    options: [
      tex`$I = q\,\omega$`,
      tex`$I = \dfrac{q\,\omega}{2\pi}$`,
      tex`$I = \dfrac{2\pi q}{\omega}$`,
      'A nessuna: in un isolante le cariche non si spostano',
    ],
    correct: 1,
    why: [
      tex`$\omega$ è in radianti al secondo: i giri al secondo sono $\omega/2\pi$.`,
      tex`In un giro passa tutta la carica $q$, e un giro dura $T = 2\pi/\omega$: $I = q/T$.`,
      'Ruotando più in fretta la corrente deve crescere, non diminuire.',
      'Le cariche sono ferme rispetto all\'anello, ma l\'anello le trascina: una carica che si muove è una corrente.',
    ],
  },
  instance: instanceFrom({
    original: { radius: 10, q: 10, omega: 20, x: 5 },
    draw: (r) => {
      const radius = r.num(5, 20, 0.5);
      return { radius, q: r.num(1, 60, 0.5), omega: r.num(10, 200, 1), x: r.num(0.3 * radius, 1.8 * radius, 0.5) };
    },
    solve: ({ radius, q, omega, x }) => {
      const [R, z, charge] = [radius * 1e-2, x * 1e-2, q * 1e-6];
      const current = charge * omega / (2 * Math.PI);
      const d2 = R ** 2 + z ** 2;
      const b = MU0 * current * R ** 2 / (2 * d2 ** 1.5) * 1e12;
      return {
        text: tex`Un anello isolante sottile di raggio $${qty(radius, 'cm')}$ ha una carica di $${signed(q, 'µC')}$, distribuita in modo uniforme. L'anello ruota a $${qty(omega, 'rad/s')}$ attorno all'asse che passa per il centro ed è perpendicolare al suo piano.

Trova l'intensità del campo magnetico sull'asse, a $${qty(x, 'cm')}$ dal centro.

Usa ${COSTANTI.mu0}.`,
        parts: [{
          id: 'B', label: 'Campo magnetico (modulo)', value: b, unit: 'pT', tol: 0.03, // sei passaggi arrotondati, uno al cubo
          wrong: [
            { value: 2 * Math.PI * b, message: 'Nella corrente manca 2π: in un secondo l\'anello fa ω/(2π) giri, quindi I = qω/(2π).' },
            { value: b * d2 ** 1.5 / R ** 3, message: 'Questo è il campo nel centro dell\'anello: il punto è sull\'asse, a una certa distanza dal centro.' },
            { value: b * Math.sqrt(d2), message: 'L\'esponente al denominatore è 3/2, non 1: (x² + R²)^(3/2).' },
            { value: 2 * b, message: 'Manca il fattore 2 al denominatore: B = μ₀IR²/[2(x² + R²)^(3/2)].' },
          ],
        }],
        steps: [
          tex`In un giro, che dura $T = 2\pi/\omega$, passa tutta la carica: $$I = \frac{q\,\omega}{2\pi} = \frac{${num(charge)}\cdot ${num(omega)}}{2\pi} = ${qty(current, 'A')}$$`,
          tex`Distanza del punto dall'anello, al quadrato: $x^2 + R^2 = (${num(z)})^2 + (${num(R)})^2 = ${qty(d2, 'm²')}$.`,
          tex`Campo sull'asse di una spira, con $(x^2+R^2)^{3/2} = (${num(d2)})^{1{,}5}$: $$B = \frac{\mu_0 I R^2}{2(x^2+R^2)^{3/2}} = \frac{${MU}\cdot ${num(current)}\cdot(${num(R)})^2}{2\cdot(${num(d2)})^{1{,}5}} = ${qty(b * 1e-12, 'T')}$$ cioè $${qty(b, 'pT')}$.`,
        ],
      };
    },
  }),
};

export const SORGENTI_MAGNETICHE: CalcExercise[] = [filo, elettrone, dueFili, forzaFili, toroide, solenoide, flusso, anello];
