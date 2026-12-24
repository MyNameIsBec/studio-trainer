/** Gli 8 esercizi di «Esercizi - Induttanza e Onde Elettromagnetiche». */
import type { CalcExercise } from '@so/shared';
import { C_LIGHT, COSTANTI, DEGREES, instanceFrom, MU, MU0, num, qty, readablePhase } from './lib.ts';

const tex = String.raw;
const source = (n: number) => ({ note: 'Esercizi - Induttanza e Onde Elettromagnetiche', section: `Esercizio ${n}` });
const C = tex`3{,}00\times 10^{8}`;

const autoindotta: CalcExercise = {
  id: 'fem-autoindotta', title: 'Fem autoindotta in un induttore', chapter: 8, study: ['8.1'], source: source(1),
  law: {
    question: 'In un induttore passa la corrente $i = I_{\\max}\\sin\\omega t$. Quando è massima, in modulo, la fem autoindotta?',
    options: [
      'Quando la corrente passa per lo zero',
      'Quando la corrente è massima',
      'Quando la corrente è metà del massimo',
      'Mai: la fem autoindotta è costante',
    ],
    correct: 0,
    why: [
      tex`La fem è $-L\,\dfrac{di}{dt}$: conta la rapidità con cui varia la corrente, massima dove il seno passa per lo zero.`,
      'Nel massimo la corrente per un istante non varia: lì la derivata, e quindi la fem, è nulla.',
      'La fem segue la derivata della corrente, che è un coseno: non ha niente di speciale a metà del massimo.',
      'Sarebbe costante se la corrente crescesse in modo uniforme; qui oscilla.',
    ],
  },
  instance: instanceFrom({
    original: { mh: 10, imax: 2, f: 60, ms: 1.5 },
    draw: (r) => ({ mh: r.num(1, 90, 0.5), imax: r.num(0.2, 5, 0.1), f: r.num(20, 400, 5), ms: r.num(0.2, 20, 0.1) }),
    sensible: ({ mh, imax, f, ms }) => readablePhase(2 * Math.PI * f * ms * 1e-3) && 2 * Math.PI * f * mh * 1e-3 * imax <= 300,
    solve: ({ mh, imax, f, ms }) => {
      const l = mh * 1e-3;
      const omega = 2 * Math.PI * f;
      const phase = omega * ms * 1e-3;
      const max = l * imax * omega;
      const now = -max * Math.cos(phase);
      return {
        text: tex`In un induttore da $${qty(mh, 'mH')}$ passa una corrente sinusoidale $i(t) = I_{\max}\sin(2\pi f t)$, con $I_{\max} = ${qty(imax, 'A')}$ e $f = ${qty(f, 'Hz')}$.

Trova l'ampiezza della fem autoindotta e il suo valore all'istante $t = ${qty(ms, 'ms')}$.`,
        parts: [
          {
            id: 'max', label: '(a) Ampiezza (valore massimo) della fem', value: max, unit: 'V',
            wrong: [
              { value: max / (2 * Math.PI), message: 'Hai usato la frequenza f al posto della pulsazione ω = 2πf.' },
              { value: max / omega, message: 'Nella derivata del seno manca il fattore ω = 2πf.' },
              { value: max / Math.SQRT2, message: 'Questo è il valore efficace: qui si chiede il massimo.' },
            ],
          },
          {
            id: 'ora', label: tex`(b) Fem a $t = ${qty(ms, 'ms')}$ (positiva se spinge nel verso in cui $i$ è positiva)`, value: now, unit: 'V',
            wrong: [
              { value: -now, message: 'Il modulo è giusto, il segno no: la fem autoindotta è −L di/dt, si oppone alla variazione della corrente.' },
              { value: -max * Math.sin(phase), message: 'La derivata del seno è il coseno: hai lasciato il seno.' },
              { value: -max * Math.cos(phase * Math.PI / 180), message: DEGREES },
              { value: -max, message: 'Questo è il valore a t = 0: all\'istante richiesto il coseno non vale 1.' },
              { value: max, message: 'Questa è l\'ampiezza, con un segno: all\'istante richiesto va moltiplicata per il coseno.' },
            ],
          },
        ],
        steps: [
          tex`Pulsazione: $\omega = 2\pi f = 2\pi\cdot ${num(f)} = ${qty(omega, 'rad/s')}$.`,
          tex`Fem autoindotta: $\mathcal{E} = -L\dfrac{di}{dt} = -L\,I_{\max}\,\omega\cos\omega t$.`,
          tex`(a) Ampiezza: $$\mathcal{E}_{\max} = L\,I_{\max}\,\omega = ${num(l)}\cdot ${num(imax)}\cdot ${num(omega)} = ${qty(max, 'V')}$$`,
          tex`(b) L'angolo, in radianti, è $\omega t = 2\pi\cdot ${num(f)}\cdot ${num(ms * 1e-3)} = ${num(phase)}$: $$\mathcal{E} = -${num(max)}\cdot\cos(${num(phase)}) = ${qty(now, 'V')}$$ ${now < 0 ? 'In quell\'istante la corrente sta crescendo, e la fem si oppone: il segno è negativo.' : 'In quell\'istante la corrente sta diminuendo, e la fem la sostiene: il segno è positivo.'}`,
        ],
      };
    },
  }),
};

const induttanza: CalcExercise = {
  id: 'induttanza-solenoide', title: 'Campo, flusso e induttanza di un solenoide', chapter: 8, study: ['8.1', '6.2'], source: source(2),
  law: {
    question: 'In un solenoide di $N$ spire passa la corrente $I$, e il flusso attraverso **una** spira è $\\Phi_1$. Quanto vale l\'induttanza?',
    options: [
      tex`$L = \dfrac{\Phi_1}{I}$`,
      tex`$L = N\Phi_1 I$`,
      tex`$L = \dfrac{N\Phi_1}{I}$`,
      tex`$L = \dfrac{N^2\Phi_1}{I}$`,
    ],
    correct: 2,
    why: [
      'Manca il numero di spire: il flusso concatenato con tutto l\'avvolgimento è $N\\Phi_1$.',
      'L\'induttanza è flusso **diviso** corrente: così si ottiene una grandezza che non dipende da $I$.',
      'Il flusso concatenato con le $N$ spire è $N\\Phi_1$, e l\'induttanza è quel flusso per unità di corrente.',
      'Il quadrato di $N$ compare in $L = \\mu_0 N^2 A/\\ell$, dove una delle due $N$ viene dal campo: qui è già dentro $\\Phi_1$.',
    ],
  },
  instance: instanceFrom({
    original: { ma: 40, turns: 450, mm: 15, cm: 12 },
    draw: (r) => {
      const mm = r.num(5, 40, 0.5);
      return { mm, cm: r.num(0.6 * mm, 2 * mm, 0.5), turns: r.num(100, 1500, 10), ma: r.num(10, 900, 5) };
    },
    // un filo sottile in uno strato solo: fra mezza spira e cinque spire per millimetro
    sensible: ({ turns, cm }) => turns / cm >= 5 && turns / cm <= 50,
    solve: ({ ma, turns, mm, cm }) => {
      const [current, radius, length] = [ma * 1e-3, mm / 2 * 1e-3, cm * 1e-2];
      const n = turns / length;
      const area = Math.PI * radius ** 2;
      const b = MU0 * n * current;
      const flux = b * area;
      const l = turns * flux / current;
      return {
        text: tex`Un solenoide avvolto in aria ha ${turns} spire distribuite in modo uniforme. Il suo **diametro** è di $${qty(mm, 'mm')}$, la lunghezza di $${qty(cm, 'cm')}$, e lo percorre una corrente di $${qty(ma, 'mA')}$. Lo si tratti come un solenoide ideale.

Trova il campo magnetico al suo interno, il flusso attraverso ogni spira e l'induttanza. Quali di queste grandezze cambierebbero con un'altra corrente?

Usa ${COSTANTI.mu0}.`,
        parts: [
          {
            id: 'B', label: '(a) Campo magnetico dentro il solenoide (modulo)', value: b * 1e3, unit: 'mT',
            wrong: [
              { value: b * length * 1e3, message: 'Hai usato il numero totale di spire: serve la densità n = N/ℓ, in spire per metro.' },
              { value: b / 2 * 1e3, message: 'Hai un fattore ½ di troppo: metà del campo si ha alle estremità, dentro è μ₀nI.' },
            ],
          },
          {
            id: 'Phi', label: '(b) Flusso attraverso **una** spira', value: flux * 1e6, unit: 'µWb',
            wrong: [
              { value: 4 * flux * 1e6, message: 'Hai usato il diametro al posto del raggio nell\'area.' },
              { value: turns * flux * 1e6, message: 'Questo è il flusso concatenato con tutte le spire: qui se ne chiede una.' },
              { value: flux / Math.PI * 1e6, message: 'Manca π nell\'area del cerchio.' },
            ],
          },
          {
            id: 'L', label: '(c) Induttanza', value: l * 1e3, unit: 'mH',
            wrong: [
              { value: l / turns * 1e3, message: 'Hai usato il flusso di una spira sola: l\'induttanza è il flusso concatenato con tutte, NΦ₁, diviso la corrente.' },
              { value: 4 * l * 1e3, message: 'Hai usato il diametro al posto del raggio nell\'area.' },
              { value: turns * l * 1e3, message: 'Hai moltiplicato due volte per il numero di spire: il flusso concatenato è NΦ₁.' },
            ],
          },
        ],
        steps: [
          tex`(a) Densità di spire: $n = \dfrac{N}{\ell} = \dfrac{${turns}}{${num(length)}} = ${num(n)}$ spire al metro. $$B = \mu_0 n I = ${MU}\cdot ${num(n)}\cdot ${num(current)} = ${qty(b, 'T')}$$`,
          tex`(b) Area di una spira, con il raggio che è metà del diametro: $A = \pi r^2 = \pi\cdot(${num(radius)})^2 = ${qty(area, 'm²')}$. $$\Phi_1 = BA = ${num(b)}\cdot ${num(area)} = ${qty(flux, 'Wb')}$$`,
          tex`(c) Induttanza: $$L = \frac{N\Phi_1}{I} = \frac{${turns}\cdot ${num(flux)}}{${num(current)}} = ${qty(l, 'H')}$$ cioè $${qty(l * 1e3, 'mH')}$.`,
          tex`Controllo: $L = \mu_0\dfrac{N^2}{\ell}A$ dà lo stesso valore senza usare la corrente. Con un'altra corrente cambierebbero $B$ e $\Phi_1$, in proporzione; l'induttanza no, perché dipende solo da come è fatto il solenoide.`,
        ],
      };
    },
  }),
};

const energiaRL: CalcExercise = {
  id: 'energia-induttore-rl', title: 'Energia in un induttore durante la carica', chapter: 8, study: ['8.3', '8.2'], source: source(3),
  law: {
    question: 'Una batteria viene collegata a un resistore e a un induttore in serie. Come cambia nel tempo la corrente?',
    options: [
      tex`$i = \dfrac{\mathcal{E}}{R}$ da subito`,
      tex`$i = \dfrac{\mathcal{E}}{R}\left(1 - e^{-t/\tau}\right)$, con $\tau = \dfrac{L}{R}$`,
      tex`$i = \dfrac{\mathcal{E}}{R}\,e^{-t/\tau}$, con $\tau = \dfrac{L}{R}$`,
      tex`$i = \dfrac{\mathcal{E}}{R}\left(1 - e^{-t/\tau}\right)$, con $\tau = \dfrac{R}{L}$`,
    ],
    correct: 1,
    why: [
      'È il valore finale: in un induttore la corrente non può cambiare di colpo.',
      tex`L'induttore si oppone alla variazione: la corrente parte da zero e si avvicina a $\mathcal{E}/R$ con la costante di tempo $L/R$.`,
      'È la legge di quando si toglie la batteria e la corrente si spegne.',
      tex`$R/L$ è l'inverso di un tempo: l'esponente $t/\tau$ deve essere un numero puro.`,
    ],
  },
  instance: instanceFrom({
    original: { emf: 24, r: 8, l: 4, k: 1 },
    draw: (d) => ({ emf: d.num(6, 60, 1), r: d.num(2, 30, 0.5), l: d.num(0.5, 9, 0.1), k: d.pick([0.5, 1, 1.5, 2]) }),
    sensible: ({ emf, r }) => emf / r <= 15,
    solve: ({ emf, r, l, k }) => {
      const imax = emf / r;
      const tau = l / r;
      const x = 1 - Math.exp(-k);
      const i = imax * x;
      const full = 0.5 * l * imax ** 2;
      const partial = full * x ** 2;
      const when = k === 1 ? 'una costante di tempo' : `${num(k, 2).replace('{,}', ',')} costanti di tempo`;
      return {
        text: tex`Una batteria da $${qty(emf, 'V')}$ viene collegata a un resistore di $${qty(r, 'Ω')}$ e a un induttore di $${qty(l, 'H')}$, in serie.

Trova l'energia immagazzinata nell'induttore quando la corrente ha raggiunto il valore massimo, e quella che c'era dopo ${when} dalla chiusura dell'interruttore.`,
        parts: [
          {
            id: 'Umax', label: '(a) Energia a corrente massima', value: full, unit: 'J',
            wrong: [
              { value: 2 * full, message: 'Manca il fattore ½: U = ½LI².' },
              { value: 0.5 * l * imax, message: 'La corrente va al quadrato: U = ½LI².' },
              { value: 0.5 * l * emf ** 2, message: 'Hai usato la tensione al posto della corrente: I = ℰ/R.' },
            ],
          },
          {
            id: 'U', label: `(b) Energia dopo ${when}`, value: partial, unit: 'J',
            wrong: [
              { value: 2 * partial, message: 'Manca il fattore ½: U = ½LI².' },
              { value: full * x, message: 'Hai ridotto l\'energia come la corrente: l\'energia va con il quadrato della corrente.' },
              { value: full * (1 - x) ** 2, message: 'Hai usato la legge della corrente che si spegne: qui cresce, come 1 meno l\'esponenziale.' },
              { value: full, message: 'Questa è l\'energia a regime: a quell\'istante la corrente non è ancora massima.' },
            ],
          },
        ],
        steps: [
          tex`(a) A regime l'induttore non si oppone più, e la corrente è $I_{\max} = \dfrac{\mathcal{E}}{R} = \dfrac{${num(emf)}}{${num(r)}} = ${qty(imax, 'A')}$: $$U_{\max} = \tfrac{1}{2}LI_{\max}^2 = \tfrac{1}{2}\cdot ${num(l)}\cdot(${num(imax)})^2 = ${qty(full, 'J')}$$`,
          tex`(b) La costante di tempo è $\tau = L/R = ${qty(tau, 's')}$, ma il suo valore non serve: conta solo $t/\tau = ${num(k, 2)}$. $$i = I_{\max}\left(1 - e^{-t/\tau}\right) = ${num(imax)}\cdot(1 - e^{-${num(k, 2)}}) = ${qty(i, 'A')}$$`,
          tex`L'energia in quell'istante è $$U = \tfrac{1}{2}Li^2 = \tfrac{1}{2}\cdot ${num(l)}\cdot(${num(i)})^2 = ${qty(partial, 'J')}$$`,
        ],
      };
    },
  }),
};

const mutua: CalcExercise = {
  id: 'induttanza-mutua', title: 'Induttanza mutua di due bobine', chapter: 8, study: ['8.4', '7.5'], source: source(4),
  law: {
    question: 'Due bobine sono vicine. Che cosa lega la fem indotta nella seconda alla corrente nella prima?',
    options: [
      tex`$|\mathcal{E}_2| = M\,|i_1|$`,
      tex`$|\mathcal{E}_2| = \dfrac{1}{M}\left|\dfrac{di_1}{dt}\right|$`,
      tex`$|\mathcal{E}_2| = \tfrac{1}{2}M\,i_1^2$`,
      tex`$|\mathcal{E}_2| = M\left|\dfrac{di_1}{dt}\right|$`,
    ],
    correct: 3,
    why: [
      '$M i_1$ è il flusso concatenato con la seconda bobina: la fem è la sua derivata.',
      'Bobine più accoppiate (con $M$ maggiore) danno una fem maggiore, non minore.',
      'Ricorda l\'energia di un induttore, in joule: non è una fem.',
      'Il flusso nella seconda bobina è $M i_1$, e la fem è la rapidità con cui varia: conta quanto in fretta cambia la corrente.',
    ],
  },
  instance: instanceFrom({
    original: { mv: 96, rate: 1.2 },
    draw: (r) => ({ mv: r.num(5, 400, 1), rate: r.num(0.2, 20, 0.1) }),
    sensible: ({ mv, rate }) => mv / rate >= 1 && mv / rate <= 500,
    solve: ({ mv, rate }) => {
      const m = mv / rate;
      return {
        text: tex`Due bobine sono affiancate. Mentre la corrente nella prima aumenta di $${qty(rate, 'A/s')}$, ai capi della seconda si misura una fem di $${qty(mv, 'mV')}$.

Trova l'induttanza mutua delle due bobine.`,
        parts: [{
          id: 'M', label: 'Induttanza mutua', value: m, unit: 'mH',
          wrong: [
            { value: mv * rate, message: 'Hai moltiplicato: da ℰ = M di/dt segue M = ℰ/(di/dt).' },
            { value: 1e3 * rate / (mv * 1e-3), message: 'Hai invertito il rapporto: M = ℰ/(di/dt), non (di/dt)/ℰ.' },
          ],
        }],
        steps: [
          tex`La fem nella seconda bobina è, in modulo, $|\mathcal{E}_2| = M\left|\dfrac{di_1}{dt}\right|$.`,
          tex`Quindi $$M = \frac{|\mathcal{E}_2|}{|di_1/dt|} = \frac{${num(mv * 1e-3)}}{${num(rate)}} = ${qty(m * 1e-3, 'H')}$$ cioè $${qty(m, 'mH')}$.`,
          'L\'induttanza mutua dipende dalla forma e dalla posizione delle bobine, non dalla corrente. Ed è la stessa se si scambiano i ruoli: variando nello stesso modo la corrente nella seconda, nella prima si avrebbe la stessa fem.',
        ],
      };
    },
  }),
};

const lc: CalcExercise = {
  id: 'circuito-lc', title: 'Tensione massima in un circuito LC', chapter: 8, study: ['8.5', '8.3'], source: source(5),
  law: {
    question: 'In un circuito LC ideale la corrente massima è $I_{\\max}$. Quale relazione dà la tensione massima sul condensatore?',
    options: [
      tex`$\Delta V_{\max} = \omega L I_{\max}$, con $\omega = \sqrt{LC}$`,
      tex`$L I_{\max} = C\,\Delta V_{\max}$`,
      tex`$\tfrac{1}{2}L I_{\max}^2 = \tfrac{1}{2}C(\Delta V_{\max})^2$`,
      tex`$\tfrac{1}{2}C I_{\max}^2 = \tfrac{1}{2}L(\Delta V_{\max})^2$`,
    ],
    correct: 2,
    why: [
      tex`La pulsazione è $\omega = 1/\sqrt{LC}$: $\sqrt{LC}$ è un tempo, non l'inverso di un tempo.`,
      'A sinistra c\'è un flusso, a destra una carica: non sono la stessa grandezza. Si conserva l\'energia, dove corrente e tensione sono al quadrato.',
      'Senza resistenza l\'energia si conserva: quando la corrente è massima è tutta nell\'induttore, quando è nulla è tutta nel condensatore.',
      'I ruoli sono scambiati: la corrente va con $L$, la tensione con $C$.',
    ],
  },
  instance: instanceFrom({
    original: { l: 0.02, uf: 0.5, i: 0.1 },
    draw: (r) => ({ l: r.num(0.002, 0.09, 0.001), uf: r.num(0.05, 9, 0.05), i: r.num(0.02, 0.9, 0.01) }),
    sensible: ({ l, uf, i }) => { const v = i * Math.sqrt(l / (uf * 1e-6)); return v >= 1 && v <= 400; },
    solve: ({ l, uf, i }) => {
      const c = uf * 1e-6;
      const v = i * Math.sqrt(l / c);
      return {
        text: tex`Un induttore di $${qty(l, 'H')}$ e un condensatore di $${qty(uf, 'µF')}$ formano un circuito LC di resistenza trascurabile. Nel circuito la corrente oscilla e il suo valore massimo è $${qty(i, 'A')}$.

Trova la massima differenza di potenziale ai capi del condensatore.`,
        parts: [{
          id: 'V', label: 'Differenza di potenziale massima', value: v, unit: 'V',
          wrong: [
            { value: i * Math.sqrt(c / l), message: 'Hai scambiato L e C sotto la radice: ΔV = I√(L/C).' },
            { value: v ** 2, message: 'Questo è il quadrato della tensione: manca la radice.' },
            { value: i * l / c, message: 'Manca la radice sul rapporto L/C.' },
            { value: v / Math.SQRT2, message: 'Questo è il valore efficace: qui si chiede il massimo.' },
          ],
        }],
        steps: [
          tex`L'energia si conserva. Quando la corrente è massima il condensatore è scarico, e l'energia è tutta nell'induttore; quando la corrente è nulla è tutta nel condensatore: $\tfrac{1}{2}LI_{\max}^2 = \tfrac{1}{2}C(\Delta V_{\max})^2$.`,
          tex`Quindi $$\Delta V_{\max} = I_{\max}\sqrt{\frac{L}{C}} = ${num(i)}\cdot\sqrt{\frac{${num(l)}}{${num(c)}}} = ${qty(v, 'V')}$$`,
          tex`Controllo: l'energia è $\tfrac{1}{2}LI_{\max}^2 = ${qty(0.5 * l * i ** 2, 'J')}$, e $\tfrac{1}{2}C(\Delta V_{\max})^2$ dà lo stesso valore.`,
        ],
      };
    },
  }),
};

const spostamento: CalcExercise = {
  id: 'corrente-di-spostamento', title: 'Corrente di spostamento in un condensatore', chapter: 8, study: ['8.7', '7.6'], source: source(6),
  law: {
    question: 'Fra le armature di un condensatore non passano cariche. Quanto vale la corrente di spostamento?',
    options: [
      tex`$I_d = C\dfrac{d(\Delta V)}{dt}$, come la corrente nei fili`,
      'Zero, perché fra le armature non si muove nessuna carica',
      tex`$I_d = C\,\Delta V$`,
      tex`$I_d = \varepsilon_0\Phi_E$`,
    ],
    correct: 0,
    why: [
      tex`$I_d = \varepsilon_0\dfrac{d\Phi_E}{dt}$, e nel condensatore $\varepsilon_0\Phi_E = q = C\Delta V$: si ottiene $\dfrac{dq}{dt}$, la corrente nei fili.`,
      'Nulla è la corrente di conduzione. Quella di spostamento è legata al campo elettrico che varia, e produce campo magnetico come l\'altra.',
      'È la carica sulle armature, in coulomb: la corrente è la sua derivata.',
      'Manca la derivata: un campo elettrico costante non dà corrente di spostamento.',
    ],
  },
  instance: instanceFrom({
    original: { uf: 8, khz: 3, vmax: 30, us: 30 },
    draw: (r) => ({ uf: r.num(0.1, 20, 0.1), khz: r.num(0.5, 20, 0.1), vmax: r.num(5, 90, 1), us: r.num(5, 900, 5) }),
    sensible: ({ uf, khz, vmax, us }) => {
      const max = 2 * Math.PI * khz * 1e-3 * uf * vmax;
      return readablePhase(2 * Math.PI * khz * 1e-3 * us) && max >= 0.05 && max <= 20;
    },
    solve: ({ uf, khz, vmax, us }) => {
      const c = uf * 1e-6;
      const f = khz * 1e3;
      const omega = 2 * Math.PI * f;
      const phase = omega * us * 1e-6;
      const max = omega * c * vmax;
      const now = max * Math.cos(phase);
      return {
        text: tex`A un condensatore di capacità $${qty(uf, 'µF')}$ è applicata la tensione $\Delta V(t) = \Delta V_{\max}\sin(2\pi f t)$, con $\Delta V_{\max} = ${qty(vmax, 'V')}$ e $f = ${qty(khz, 'kHz')}$. La tensione è positiva quando l'armatura 1 è a potenziale più alto dell'armatura 2.

Trova l'ampiezza della corrente di spostamento fra le armature e il suo valore all'istante $t = ${qty(us, 'µs')}$.`,
        parts: [
          {
            id: 'max', label: '(a) Ampiezza (valore massimo) della corrente di spostamento', value: max, unit: 'A',
            wrong: [
              { value: max / (2 * Math.PI), message: 'Hai usato la frequenza f al posto della pulsazione ω = 2πf.' },
              { value: max / omega, message: 'Questa è la carica massima: nella derivata del seno manca il fattore ω = 2πf.' },
              { value: max / Math.SQRT2, message: 'Questo è il valore efficace: qui si chiede il massimo.' },
            ],
          },
          {
            id: 'ora', label: tex`(b) Corrente di spostamento a $t = ${qty(us, 'µs')}$ (positiva se va dall'armatura 1 alla 2)`, value: now, unit: 'A',
            wrong: [
              { value: -now, message: 'Il modulo è giusto, il segno no: la corrente è positiva quando la tensione aumenta, negativa quando diminuisce.' },
              { value: max * Math.sin(phase), message: 'La derivata del seno è il coseno: hai lasciato il seno.' },
              { value: max * Math.cos(phase * Math.PI / 180), message: DEGREES },
              { value: max, message: 'Questo è il valore a t = 0: all\'istante richiesto il coseno non vale 1.' },
              { value: -max, message: 'Questa è l\'ampiezza, con un segno: all\'istante richiesto va moltiplicata per il coseno.' },
            ],
          },
        ],
        steps: [
          tex`La carica sulle armature è $q = C\,\Delta V$, e la corrente di spostamento è uguale a quella nei fili: $I_d = \dfrac{dq}{dt} = C\dfrac{d(\Delta V)}{dt} = \omega C\,\Delta V_{\max}\cos\omega t$.`,
          tex`Pulsazione: $\omega = 2\pi f = 2\pi\cdot ${num(f)} = ${qty(omega, 'rad/s')}$.`,
          tex`(a) Ampiezza: $$I_{d,\max} = \omega C\,\Delta V_{\max} = ${num(omega)}\cdot ${num(c)}\cdot ${num(vmax)} = ${qty(max, 'A')}$$`,
          tex`(b) L'angolo, in radianti, è $\omega t = 2\pi\cdot ${num(f)}\cdot ${num(us * 1e-6)} = ${num(phase)}$: $$I_d = ${num(max)}\cdot\cos(${num(phase)}) = ${qty(now, 'A')}$$ ${now > 0 ? 'La tensione sta aumentando: la corrente va dall\'armatura 1 alla 2.' : 'La tensione sta diminuendo: la corrente va dall\'armatura 2 alla 1.'}`,
        ],
      };
    },
  }),
};

const laser: CalcExercise = {
  id: 'laser-industriale', title: 'Campi, intensità e potenza di un laser', chapter: 8, study: ['8.8', '7.7'], source: source(7),
  richiamo: tex`**Idea.** Un'onda elettromagnetica trasporta energia. In ogni punto i campi elettrico e magnetico sono perpendicolari fra loro, oscillano insieme e sono legati da $E = cB$.

$$I = \frac{E_{\max}B_{\max}}{2\mu_0} = \frac{E_{\max}^2}{2\mu_0 c},\qquad P = I\,A$$

dove $E_{\max}$ e $B_{\max}$ sono le ampiezze dei campi, $c$ la velocità della luce, $\mu_0$ la permeabilità del vuoto, $I$ l'intensità, $P$ la potenza media e $A$ l'area della sezione del fascio. Vale nel vuoto (e in pratica nell'aria), con un fascio uniforme su tutta la sezione.

**Da dove viene.** L'energia che attraversa l'unità di area nell'unità di tempo è il vettore di Poynting, $S = EB/\mu_0$. Con $B = E/c$ diventa $E^2/(\mu_0 c)$. I campi oscillano come un seno, e il quadrato di un seno in media vale ½: l'intensità $I$ è questa media.

**Da evitare.** Confondere valore massimo ed efficace: il fattore ½ c'è solo se si usa l'ampiezza $E_{\max}$. E l'area del fascio si calcola con il raggio, non con il diametro.`,
  law: {
    question: 'In un\'onda elettromagnetica nel vuoto il campo elettrico ha ampiezza $E_{\\max}$. Quanto vale l\'intensità, cioè la potenza media per unità di area?',
    options: [
      tex`$I = \dfrac{E_{\max}^2}{\mu_0 c}$`,
      tex`$I = \dfrac{E_{\max}}{2\mu_0 c}$`,
      tex`$I = \dfrac{E_{\max}^2}{2\mu_0}$`,
      tex`$I = \dfrac{E_{\max}^2}{2\mu_0 c}$`,
    ],
    correct: 3,
    why: [
      'È il valore di picco. Nel tempo il quadrato di un seno vale in media ½.',
      'L\'energia trasportata va con il **quadrato** del campo.',
      tex`Manca $c$: il vettore di Poynting è $EB/\mu_0$, con $B = E/c$.`,
      tex`La potenza per unità di area è $EB/\mu_0 = E^2/(\mu_0 c)$ istante per istante, e la media di $\sin^2$ è ½.`,
    ],
  },
  instance: instanceFrom({
    original: { mm: 1, mv: 0.7 },
    draw: (r) => ({ mm: r.num(0.2, 4, 0.05), mv: r.num(0.1, 3, 0.01) }),
    sensible: ({ mm, mv }) => { const p = (mv * 1e6) ** 2 / (2 * MU0 * C_LIGHT) * Math.PI * (mm / 2 * 1e-3) ** 2; return p >= 10 && p <= 2e4; },
    solve: ({ mm, mv }) => {
      const e = mv * 1e6;
      const r = mm / 2 * 1e-3;
      const b = e / C_LIGHT;
      const intensity = e ** 2 / (2 * MU0 * C_LIGHT);
      const area = Math.PI * r ** 2;
      const power = intensity * area;
      return {
        text: tex`Il fascio di un laser da taglio ha un **diametro** di $${qty(mm, 'mm')}$. Sul pezzo da tagliare il suo campo elettrico oscilla con un'ampiezza (valore massimo) di $${qty(mv, 'MV/m')}$. Il fascio si può considerare uniforme su tutta la sezione.

Trova l'ampiezza del campo magnetico, l'intensità del fascio (media nel tempo) e la sua potenza media.

Usa ${COSTANTI.mu0} e ${COSTANTI.c}.`,
        parts: [
          {
            id: 'B', label: '(a) Ampiezza (valore massimo) del campo magnetico', value: b * 1e3, unit: 'mT',
            wrong: [
              { value: e * C_LIGHT * 1e3, message: 'Hai moltiplicato per c: E = cB, quindi B = E/c.' },
              { value: b / Math.SQRT2 * 1e3, message: 'Questo è il valore efficace: qui si chiede il massimo.' },
            ],
          },
          {
            id: 'I', label: '(b) Intensità (media nel tempo)', value: intensity * 1e-6, unit: 'MW/m²',
            wrong: [
              { value: 2 * intensity * 1e-6, message: 'Questo è il valore di picco: la media nel tempo è la metà.' },
              { value: intensity / 2 * 1e-6, message: 'Il fattore ½ va messo una volta sola: E²/(2μ₀c) con il valore massimo, E²/(μ₀c) con quello efficace.' },
            ],
          },
          {
            id: 'P', label: '(c) Potenza media del fascio', value: power, unit: 'W',
            wrong: [
              { value: 4 * power, message: 'Hai usato il diametro al posto del raggio nell\'area.' },
              { value: 2 * power, message: 'Questa è la potenza di picco: la media nel tempo è la metà.' },
              { value: power / Math.PI, message: 'Manca π nell\'area del fascio.' },
            ],
          },
        ],
        steps: [
          tex`(a) In ogni istante $E = cB$, quindi vale anche per le ampiezze: $$B_{\max} = \frac{E_{\max}}{c} = \frac{${num(e)}}{${C}} = ${qty(b, 'T')}$$ cioè $${qty(b * 1e3, 'mT')}$.`,
          tex`(b) L'intensità è la media del vettore di Poynting: $$I = \frac{E_{\max}^2}{2\mu_0 c} = \frac{(${num(e)})^2}{2\cdot ${MU}\cdot ${C}} = ${qty(intensity, 'W/m²')}$$ cioè $${qty(intensity * 1e-6, 'MW/m²')}$.`,
          tex`(c) Sezione del fascio, con il raggio che è metà del diametro: $A = \pi r^2 = \pi\cdot(${num(r)})^2 = ${qty(area, 'm²')}$. $$P = IA = ${num(intensity)}\cdot ${num(area)} = ${qty(power, 'W')}$$`,
        ],
      };
    },
  }),
};

const pressione: CalcExercise = {
  id: 'pressione-di-radiazione', title: 'Pressione di radiazione di un laser', chapter: 8, study: ['8.8'], source: source(8),
  richiamo: tex`**Idea.** La luce trasporta anche quantità di moto: un'energia $U$ porta con sé $U/c$. Quando colpisce una superficie la spinge, come una pioggia di palline.

$$p = \frac{I}{c}\ \ \text{(tutto assorbito)},\qquad p = \frac{2I}{c}\ \ \text{(tutto riflesso)}$$

dove $p$ è la pressione, $I$ l'intensità della luce che arriva e $c$ la velocità della luce. Vale a incidenza perpendicolare.

**Da dove viene.** Su un'area $A$, a incidenza perpendicolare, arriva in un secondo l'energia $IA$, cioè la quantità di moto $IA/c$. La forza è la quantità di moto ceduta in un secondo, e la pressione è la forza divisa per $A$. Se la luce rimbalza, la sua quantità di moto si inverte: la variazione è doppia.

**L'intensità.** Per un fascio uniforme è la potenza divisa per l'area della sua sezione.

**Da evitare.** Scambiare i due casi: è lo specchio a sentire la spinta maggiore, non la superficie nera.`,
  law: {
    question: 'Un fascio di intensità $I$ arriva perpendicolare a una superficie. Quale pressione esercita?',
    options: [
      tex`$\dfrac{I}{c}$ su qualunque superficie`,
      tex`$\dfrac{I}{c}$ se la superficie assorbe tutto, $\dfrac{2I}{c}$ se riflette tutto`,
      tex`$\dfrac{2I}{c}$ se la superficie assorbe tutto, $\dfrac{I}{c}$ se riflette tutto`,
      tex`$I\,c$ se la superficie assorbe tutto, $2I\,c$ se riflette tutto`,
    ],
    correct: 1,
    why: [
      'La quantità di moto ceduta dipende da che cosa fa la luce dopo l\'urto: se torna indietro ne cede di più.',
      'La luce porta quantità di moto. Se è assorbita la cede tutta; se è riflessa torna indietro con quella opposta, e la variazione è doppia.',
      'È il contrario: rimbalzando la luce cambia di più la sua quantità di moto, come una palla elastica rispetto a una che si attacca.',
      'Le dimensioni non tornano: un\'intensità divisa per una velocità è una pressione, moltiplicata no.',
    ],
  },
  instance: instanceFrom({
    original: { mw: 25, mm: 2, mirror: true },
    draw: (r) => ({ mw: r.num(1, 900, 1), mm: r.num(0.5, 6, 0.1), mirror: r.pick([true, false]) }),
    solve: ({ mw, mm, mirror }) => {
      const r = mm / 2 * 1e-3;
      const area = Math.PI * r ** 2;
      const intensity = mw * 1e-3 / area;
      const pressure = (mirror ? 2 : 1) * intensity / C_LIGHT;
      const micro = pressure * 1e6;
      return {
        text: tex`Il fascio di un laser ha una potenza media di $${qty(mw, 'mW')}$ e un **diametro** di $${qty(mm, 'mm')}$. Colpisce perpendicolarmente ${mirror ? 'uno specchio che lo **riflette** completamente' : 'una superficie nera che lo **assorbe** completamente'}.

Trova la pressione di radiazione nella zona colpita.

Usa ${COSTANTI.c}.`,
        parts: [{
          id: 'p', label: 'Pressione di radiazione', value: micro, unit: 'µPa',
          wrong: [
            mirror
              ? { value: micro / 2, message: 'Questa è la pressione su una superficie che assorbe: con la riflessione completa la quantità di moto ceduta è doppia.' }
              : { value: 2 * micro, message: 'Questa è la pressione su uno specchio: se la luce è assorbita la quantità di moto ceduta è la metà.' },
            { value: micro / 4, message: 'Hai usato il diametro al posto del raggio nell\'area.' },
            { value: micro * Math.PI, message: 'Manca π nell\'area del fascio.' },
          ],
        }],
        steps: [
          tex`Sezione del fascio, con il raggio che è metà del diametro: $A = \pi r^2 = \pi\cdot(${num(r)})^2 = ${qty(area, 'm²')}$.`,
          tex`Intensità: $$I = \frac{P}{A} = \frac{${num(mw * 1e-3)}}{${num(area)}} = ${qty(intensity, 'W/m²')}$$`,
          tex`${mirror ? 'La luce è riflessa: torna indietro con quantità di moto opposta, e ne cede il doppio' : 'La luce è assorbita: cede tutta la sua quantità di moto, una volta sola'}. $$p = \frac{${mirror ? '2I' : 'I'}}{c} = \frac{${mirror ? tex`2\cdot ` : ''}${num(intensity)}}{${C}} = ${qty(pressure, 'Pa')}$$ cioè $${qty(micro, 'µPa')}$.`,
        ],
      };
    },
  }),
};

export const ONDE: CalcExercise[] = [autoindotta, induttanza, energiaRL, mutua, lc, spostamento, laser, pressione];
