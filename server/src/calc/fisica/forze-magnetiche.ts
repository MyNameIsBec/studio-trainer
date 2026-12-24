/** Gli 8 esercizi di «Esercizi - Magnetismo - Forze e Moto di Cariche». Particelle sempre sotto un decimo di c: valgono le formule classiche. */
import type { CalcExercise } from '@so/shared';
import { ALPHA, DEUTERON, ELECTRON, PROTON, type Particle } from './elettrostatica.ts';
import { COSTANTI, E_CHARGE, G, instanceFrom, num, qty, round3 } from './lib.ts';

const tex = String.raw;
const source = (n: number) => ({ note: 'Esercizi - Magnetismo - Forze e Moto di Cariche', section: `Esercizio ${n}` });

const PARTICLES = [PROTON, ELECTRON, DEUTERON, ALPHA] as const;
const chargeOf = (p: Particle): number => Math.abs(p.q) * E_CHARGE;
const rad = (degrees: number): number => degrees * Math.PI / 180;
const capital = (s: string): string => s[0]!.toUpperCase() + s.slice(1);
/** «−\hat{y}», «+\hat{z}». */
const versor = (sign: number, axis: string): string => tex`${sign > 0 ? '+' : '-'}\hat{${axis}}`;
const doubleCharge = (p: Particle, value: number) =>
  (Math.abs(p.q) > 1 ? [{ value, message: `La carica di questa particella è ${Math.abs(p.q)}e, non e.` }] : []);

const angolo: CalcExercise = {
  id: 'angolo-velocita-campo', title: 'Angolo fra velocità e campo magnetico', chapter: 5, study: ['5.2'], source: source(1),
  law: {
    question: tex`Quanto vale il modulo della forza magnetica su una carica $q$, se $\theta$ è l'angolo fra la velocità e il campo?`,
    options: [
      tex`$F = |q|vB\cos\theta$`,
      tex`$F = |q|vB$, qualunque sia $\theta$`,
      tex`$F = |q|vB\sin\theta$`,
      tex`$F = \dfrac{|q|vB}{\sin\theta}$`,
    ],
    correct: 2,
    why: [
      'Con il coseno la forza sarebbe massima per velocità parallela al campo, dove invece è nulla.',
      'L\'orientamento conta: una carica che si muove lungo il campo non sente nessuna forza.',
      'È il modulo del prodotto vettoriale: conta solo la componente della velocità perpendicolare al campo.',
      'Dividendo per il seno la forza crescerebbe senza limite quando la velocità si avvicina alla direzione del campo.',
    ],
  },
  instance: instanceFrom<{ p: Particle; v: number; b: number; f: number }>({
    original: { p: PROTON, v: 4e6, b: 1.7, f: 8.2e-13 },
    draw: (r) => {
      const [p, v, b] = [r.pick(PARTICLES), r.num(1e6, 9.9e6, 1e5), r.num(0.1, 2, 0.01)];
      return { p, v, b, f: round3(chargeOf(p) * v * b * Math.sin(rad(r.num(30, 65, 1)))) };
    },
    solve: ({ p, v, b, f }) => {
      const sin = f / (chargeOf(p) * v * b);
      const theta = Math.asin(sin) * 180 / Math.PI;
      return {
        text: tex`${capital(p.text)} si muove a $${qty(v, 'm/s')}$ in un campo magnetico uniforme di $${qty(b, 'T')}$. La forza magnetica che subisce ha modulo $${qty(f, 'N')}$.

Trova l'angolo **acuto** fra la direzione della velocità e quella del campo.

Usa ${COSTANTI.e}.`,
        parts: [{
          id: 'theta', label: 'Angolo acuto fra velocità e campo, in gradi', value: theta, unit: '°',
          wrong: [
            { value: 90 - theta, message: 'Questo è l\'angolo con la perpendicolare al campo: nella forza compare il seno dell\'angolo fra velocità e campo, non il coseno.' },
            { value: 180 - theta, message: 'Anche con questo angolo la forza avrebbe lo stesso modulo, ma qui si chiede quello acuto.' },
            { value: sin, message: 'Questo è il seno dell\'angolo: manca l\'arcoseno.' },
          ],
        }],
        steps: [
          tex`Da $F = |q|vB\sin\theta$: $$\sin\theta = \frac{F}{|q|vB} = \frac{${num(f)}}{${num(chargeOf(p))}\cdot ${num(v)}\cdot ${num(b)}} = ${num(sin)}$$`,
          tex`L'angolo acuto con questo seno: $$\theta = \arcsin(${num(sin)}) = ${qty(theta, '°')}$$`,
          tex`Il modulo della forza da solo non basta a distinguere $\theta$ da $180^\circ-\theta$, cioè da $${qty(180 - theta, '°')}$: i due angoli hanno lo stesso seno. Per questo la domanda chiede quello acuto.`,
        ],
      };
    },
  }),
};

const forza: CalcExercise = {
  id: 'forza-e-accelerazione-magnetica', title: 'Forza e accelerazione in un campo magnetico', chapter: 5, study: ['5.2'], source: source(2),
  law: {
    question: 'Una particella carica entra in un campo magnetico uniforme. Che cosa fa la forza magnetica?',
    options: [
      'È perpendicolare alla velocità e al campo: cambia la direzione del moto, non il modulo della velocità.',
      'È parallela al campo: accelera la particella lungo le linee di campo.',
      'È parallela alla velocità: la frena o la accelera a seconda del segno della carica.',
      'È perpendicolare alla velocità e ne fa aumentare il modulo.',
    ],
    correct: 0,
    why: [
      tex`È il prodotto vettoriale $\vec F = q\,\vec v\times\vec B$; essendo perpendicolare al moto non compie lavoro.`,
      'Così agisce un campo elettrico. Quella magnetica è perpendicolare al campo.',
      'Se fosse parallela alla velocità compirebbe lavoro, ma un prodotto vettoriale è perpendicolare a entrambi i fattori.',
      'Una forza sempre perpendicolare alla velocità non compie lavoro, quindi l\'energia cinetica non cambia.',
    ],
  },
  instance: instanceFrom<{ p: Particle; v: number; b: number; angle: number }>({
    original: { p: PROTON, v: 5.02e6, b: 0.18, angle: 60 },
    draw: (r) => ({ p: r.pick(PARTICLES), v: r.num(1e6, 9.9e6, 1e5), b: r.num(0.05, 0.95, 0.01), angle: r.num(20, 70, 1) }),
    solve: ({ p, v, b, angle }) => {
      const full = chargeOf(p) * v * b;
      const f = full * Math.sin(rad(angle));
      const a = f / p.m;
      // y × x = −z
      const s = p.q > 0 ? -1 : 1;
      return {
        text: tex`Assi: $x$ verso destra, $y$ verso l'alto, $z$ uscente dal foglio. In una regione c'è un campo magnetico uniforme di $${qty(b, 'T')}$ diretto nel verso delle $x$ positive. ${capital(p.text)} si muove a $${qty(v, 'm/s')}$ nel piano $xy$; la sua velocità ha componente $y$ positiva e forma un angolo di $${num(angle)}^\circ$ con il campo.

Trova la forza magnetica sulla particella e l'accelerazione.

Usa ${COSTANTI.e}.`,
        parts: [
          {
            id: 'F', label: tex`Forza magnetica: componente lungo $z$ (positiva se **uscente** dal foglio)`, value: s * f, unit: 'N',
            wrong: [
              { value: -s * f, message: p.q > 0
                ? 'Il modulo è giusto, il verso no: la carica è positiva, quindi la forza ha il verso di v × B (nell\'ordine: prima v, poi B).'
                : 'Il modulo è giusto, il verso no: la carica è negativa, quindi la forza è opposta a v × B.' },
              { value: s * full, message: 'Manca il seno dell\'angolo: conta solo la componente della velocità perpendicolare al campo.' },
              { value: s * full * Math.cos(rad(angle)), message: 'Hai usato il coseno: è la componente della velocità parallela al campo, che non dà forza.' },
              ...doubleCharge(p, s * f / Math.abs(p.q)),
            ],
          },
          {
            id: 'a', label: 'Accelerazione (modulo)', value: a, unit: 'm/s²',
            wrong: [
              { value: full / p.m, message: 'Manca il seno dell\'angolo: conta solo la componente della velocità perpendicolare al campo.' },
              { value: full * Math.cos(rad(angle)) / p.m, message: 'Hai usato il coseno: è la componente della velocità parallela al campo, che non dà forza.' },
              ...(p.m !== PROTON.m ? [{ value: f / PROTON.m, message: 'Hai usato la massa del protone.' }] : []),
              ...doubleCharge(p, a / Math.abs(p.q)),
            ],
          },
        ],
        steps: [
          tex`Modulo della forza: $$F = |q|vB\sin\theta = ${num(chargeOf(p))}\cdot ${num(v)}\cdot ${num(b)}\cdot \sin ${num(angle)}^\circ = ${qty(f, 'N')}$$`,
          tex`Verso: conta solo la componente della velocità perpendicolare al campo, che è lungo $+\hat{y}$, e $\hat{y}\times\hat{x} = -\hat{z}$. La carica è ${p.q > 0 ? 'positiva, quindi la forza ha lo stesso verso: è **entrante** nel foglio' : 'negativa, quindi la forza ha il verso opposto: è **uscente** dal foglio'}, $F_z = ${qty(s * f, 'N')}$.`,
          tex`Accelerazione, dalla seconda legge di Newton: $$a = \frac{F}{m} = \frac{${num(f)}}{${num(p.m)}} = ${qty(a, 'm/s²')}$$`,
          'È perpendicolare alla velocità: fa curvare la traiettoria, ma il modulo della velocità resta lo stesso.',
        ],
      };
    },
  }),
};

const campo: CalcExercise = {
  id: 'campo-da-accelerazione', title: 'Campo magnetico ricavato dall\'accelerazione', chapter: 5, study: ['5.2'], source: source(3),
  law: {
    question: 'Una particella di massa $m$ e carica $q$ si muove perpendicolarmente a un campo magnetico e ha accelerazione $a$. Quanto vale il campo?',
    options: [
      tex`$B = \dfrac{|q|v}{ma}$`,
      tex`$B = \dfrac{ma}{|q|}$`,
      tex`$B = \dfrac{mv}{|q|a}$`,
      tex`$B = \dfrac{ma}{|q|v}$`,
    ],
    correct: 3,
    why: [
      'È il rapporto rovesciato: con un campo più intenso l\'accelerazione è più grande.',
      'Questo è un campo elettrico: la forza magnetica dipende anche dalla velocità.',
      'Massa per velocità diviso carica e campo dà il raggio dell\'orbita, non il campo in funzione dell\'accelerazione.',
      'La forza magnetica è l\'unica forza, e con velocità perpendicolare al campo vale $|q|vB$: si uguaglia a $ma$.',
    ],
  },
  instance: instanceFrom<{ p: Particle; v: number; a: number; along: 1 | -1; push: 1 | -1 }>({
    original: { p: PROTON, v: 1e7, a: 2e13, along: 1, push: 1 },
    draw: (r) => {
      const [p, v] = [r.pick(PARTICLES), r.num(1e6, 2e7, 1e5)];
      return { p, v, a: round3(chargeOf(p) * v * r.num(0.01, 0.6, 0.005) / p.m), along: r.sign(), push: r.sign() };
    },
    solve: ({ p, v, a, along, push }) => {
      const modulus = p.m * a / (chargeOf(p) * v) * 1e3;
      // F lungo x, v lungo z, B lungo y: z × y = −x
      const s = -push * along * Math.sign(p.q);
      const towards = (sign: number) => (sign > 0 ? 'positivo' : 'negativo');
      return {
        text: tex`Terna di assi cartesiani destrorsa ($\hat{x}\times\hat{y} = \hat{z}$). ${capital(p.text)} si muove a $${qty(v, 'm/s')}$ nel verso **${towards(along)}** dell'asse $z$, perpendicolarmente a un campo magnetico uniforme. In quell'istante la sua accelerazione è $${qty(a, 'm/s²')}$ nel verso **${towards(push)}** dell'asse $x$.

Trova il campo magnetico, che è l'unico ad agire sulla particella.

Usa ${COSTANTI.e}.`,
        parts: [{
          id: 'B', label: 'Componente del campo magnetico lungo $y$, con il segno', value: s * modulus, unit: 'mT',
          wrong: [
            { value: -s * modulus, message: p.q > 0
              ? 'Il modulo è giusto, il verso no: la carica è positiva, quindi v × B deve avere il verso dell\'accelerazione.'
              : 'Il modulo è giusto, il verso no: la carica è negativa, quindi v × B deve avere verso opposto all\'accelerazione.' },
            ...doubleCharge(p, s * modulus * Math.abs(p.q)),
            ...(p.m !== PROTON.m ? [{ value: s * modulus * PROTON.m / p.m, message: 'Hai usato la massa del protone.' }] : []),
          ],
        }],
        steps: [
          tex`Velocità e campo sono perpendicolari, quindi $|q|vB = ma$: $$B = \frac{ma}{|q|v} = \frac{${num(p.m)}\cdot ${num(a)}}{${num(chargeOf(p))}\cdot ${num(v)}} = ${qty(modulus * 1e-3, 'T')} = ${qty(modulus, 'mT')}$$`,
          tex`Verso: $\vec F = q\,\vec v\times\vec B$ deve essere lungo $${versor(push, 'x')}$. La carica è ${p.q > 0 ? 'positiva, quindi anche' : 'negativa, quindi al contrario'} $\vec v\times\vec B$ è lungo $${versor(push * Math.sign(p.q), 'x')}$.`,
          tex`La velocità è lungo $${versor(along, 'z')}$ e $(${versor(along, 'z')})\times(${versor(s, 'y')}) = ${versor(push * Math.sign(p.q), 'x')}$: il campo è lungo $${versor(s, 'y')}$, cioè $B_y = ${qty(s * modulus, 'mT')}$.`,
        ],
      };
    },
  }),
};

/** Masse in unità di quella del protone, cariche in unità di e. */
interface Ion { name: string; m: number; q: number }
const IONS = {
  deutone: { name: 'deutone', m: 2, q: 1 }, tritone: { name: 'tritone', m: 3, q: 1 },
  elio3: { name: 'nucleo di elio-3', m: 3, q: 2 }, alfa: { name: 'particella alfa', m: 4, q: 2 }, litio7: { name: 'nucleo di litio-7', m: 7, q: 3 },
} satisfies Record<string, Ion>;

const orbite: CalcExercise = {
  id: 'orbite-stessa-tensione', title: 'Orbite di particelle accelerate dalla stessa tensione', chapter: 5, study: ['5.2'], source: source(4),
  law: {
    question: tex`Particelle diverse partono da ferme, attraversano la stessa differenza di potenziale $\Delta V$ ed entrano perpendicolarmente nello stesso campo $B$. Da che cosa dipende il raggio dell'orbita?`,
    options: [
      tex`È proporzionale a $\dfrac{m}{q}$, perché la velocità è la stessa`,
      tex`È proporzionale a $\sqrt{\dfrac{m}{q}}$`,
      tex`È proporzionale a $\dfrac{\sqrt{m}}{q}$, perché l'energia cinetica è la stessa`,
      tex`È proporzionale a $\sqrt{mq}$`,
    ],
    correct: 1,
    why: [
      'La stessa tensione non dà la stessa velocità: una particella più pesante, a parità di carica, esce più lenta.',
      tex`L'energia cinetica è $q\Delta V$, quindi $r = \dfrac{mv}{qB} = \dfrac{\sqrt{2mq\Delta V}}{qB} = \dfrac{1}{B}\sqrt{\dfrac{2m\Delta V}{q}}$.`,
      tex`L'energia cinetica è $q\Delta V$: è la stessa solo per particelle con la stessa carica.`,
      tex`Questa è la dipendenza della quantità di moto; per il raggio va ancora divisa per $qB$.`,
    ],
  },
  instance: instanceFrom<{ rp: number; first: Ion; second: Ion }>({
    original: { rp: 10, first: IONS.deutone, second: IONS.alfa },
    draw: (r) => ({ rp: r.num(2, 60, 0.5), first: r.pick([IONS.deutone, IONS.tritone]), second: r.pick([IONS.elio3, IONS.alfa, IONS.litio7]) }),
    solve: ({ rp, first, second }) => {
      const article = (ion: Ion) => (ion.name.startsWith('particella') ? 'una' : 'un');
      const describe = (ion: Ion) => tex`${article(ion)} ${ion.name} (carica $+${ion.q === 1 ? '' : ion.q}e$, massa $${ion.m}\,m_p$)`;
      const of = (ion: Ion) => (ion.name.startsWith('particella') ? `della ${ion.name}` : `del ${ion.name}`);
      const part = (id: string, letter: string, ion: Ion) => {
        const r = rp * Math.sqrt(ion.m / ion.q);
        return {
          id, label: `(${letter}) Raggio dell'orbita ${of(ion)}`, value: r, unit: 'cm',
          wrong: [
            { value: rp * ion.m / ion.q, message: 'Hai usato la stessa velocità del protone: la tensione è la stessa, ma le velocità acquistate sono diverse.' },
            { value: rp * Math.sqrt(ion.q / ion.m), message: 'Hai rovesciato il rapporto: a parità di carica, una particella più pesante percorre un\'orbita più larga.' },
            // con carica e l'energia è davvero quella del protone
            ...(ion.q > 1 ? [
              { value: rp * Math.sqrt(ion.m) / ion.q, message: 'Hai usato la stessa energia cinetica del protone: vale qΔV, quindi dipende dalla carica.' },
              { value: rp * Math.sqrt(ion.m * ion.q), message: 'La carica compare anche al denominatore del raggio, r = mv/(qB).' },
              { value: rp * Math.sqrt(ion.m), message: `La carica di questa particella è ${ion.q}e, non e.` },
            ] : []),
          ],
        };
      };
      const step = (letter: string, ion: Ion) => {
        const value = rp * Math.sqrt(ion.m / ion.q);
        return tex`(${letter}) ${capital(ion.name)}, $m/q = \frac{${ion.m}}{${ion.q}}\,m_p/e$: $$r = r_p\sqrt{\frac{m/m_p}{q/e}} = ${num(rp)}\cdot \sqrt{\frac{${ion.m}}{${ion.q}}} = ${qty(value, 'cm')}$$`;
      };
      return {
        text: tex`Un protone, ${describe(first)} e ${describe(second)} partono da fermi e attraversano la stessa differenza di potenziale. Poi entrano nello stesso campo magnetico uniforme, perpendicolarmente al campo. Le velocità sono molto minori di quella della luce.

L'orbita del protone ha raggio $r_p = ${qty(rp, 'cm')}$. Trova i raggi delle altre due.`,
        parts: [part('r1', 'a', first), part('r2', 'b', second)],
        steps: [
          tex`L'energia cinetica acquistata è $\tfrac{1}{2}mv^2 = q\Delta V$, quindi $mv = \sqrt{2mq\Delta V}$.`,
          tex`Nel campo la forza magnetica fa da forza centripeta, $qvB = mv^2/r$: $$r = \frac{mv}{qB} = \frac{1}{B}\sqrt{\frac{2m\Delta V}{q}}$$ A parità di $\Delta V$ e $B$ il raggio va come $\sqrt{m/q}$.`,
          step('a', first), step('b', second),
        ],
      };
    },
  }),
};

const ciclotrone: CalcExercise = {
  id: 'giri-nel-ciclotrone', title: 'Giri in un ciclotrone', chapter: 5, study: ['5.2'], source: source(5),
  law: {
    question: tex`In un ciclotrone c'è una tensione $\Delta V$ fra i due elettrodi a D, invertita al momento giusto. Quanta energia guadagna una carica $q$ in un giro completo?`,
    options: [
      tex`$q\Delta V$`,
      tex`$\tfrac{1}{2}q\Delta V$`,
      'Nessuna: la forza magnetica non compie lavoro',
      tex`$2q\Delta V$`,
    ],
    correct: 3,
    why: [
      'In un giro la particella attraversa lo spazio fra le D due volte, non una.',
      tex`Il fattore ½ non c'entra: a ogni passaggio fra le D il lavoro del campo elettrico è $q\Delta V$.`,
      'È vero per il campo magnetico, che fa solo curvare. Ad accelerare è il campo elettrico fra le D.',
      tex`A ogni giro attraversa due volte lo spazio fra le D, e ogni volta guadagna $q\Delta V$.`,
    ],
  },
  instance: instanceFrom<{ p: Particle; mev: number; radius: number; volt: number }>({
    original: { p: PROTON, mev: 250, radius: 0.85, volt: 800 },
    draw: (r) => ({ p: r.pick([PROTON, DEUTERON, ALPHA]), mev: r.num(10, 250, 1), radius: r.num(0.4, 1.5, 0.05), volt: r.num(500, 9900, 100) }),
    solve: ({ p, mev, radius, volt }) => {
      const n = mev * 1e6 / (2 * p.q * volt);
      const factor = p.q === 1 ? '' : tex`${p.q}\cdot `;
      return {
        text: tex`Sull'etichetta di un ciclotrone per terapia ci sono tre dati: energia cinetica delle particelle in uscita $${qty(mev, 'MeV')}$, raggio $${qty(radius, 'm')}$, tensione fra i due elettrodi a D $${qty(volt, 'V')}$. La macchina accelera particelle di questo tipo: ${p.text.replace(/^una? /, '')}.

Quanti giri compie una particella, partendo quasi da ferma, prima di uscire? (Non è detto che servano tutti i dati.)`,
        parts: [{
          id: 'N', label: 'Numero di giri (solo il numero)', value: n, unit: '',
          wrong: [
            { value: 2 * n, message: 'In un giro la particella attraversa due volte lo spazio fra le D: guadagna 2qΔV, non qΔV.' },
            { value: n / 2, message: 'Hai contato quattro passaggi fra le D per ogni giro: sono due.' },
            ...doubleCharge(p, n * p.q),
          ],
        }],
        steps: [
          tex`A ogni giro la particella passa due volte fra le D e guadagna $2q\Delta V$. In elettronvolt basta moltiplicare la tensione per la carica in unità di $e$: $${factor}2\cdot ${num(volt)} = ${num(2 * p.q * volt)}$ eV per giro.`,
          tex`Numero di giri: $$N = \frac{K}{2q\Delta V} = \frac{${num(mev * 1e6)}}{${factor}2\cdot ${num(volt)}} = ${num(n)}$$`,
          tex`Il raggio non serve: con il campo darebbe la velocità di uscita. Il conto resta valido anche ad alta energia, dove $\tfrac{1}{2}mv^2$ non vale più, perché usa solo il lavoro del campo elettrico.`,
        ],
      };
    },
  }),
};

/** Verso della corrente, asse perpendicolare e segno della componente di B: x = est, y = nord, z = alto. */
const COMPASS = [
  { to: 'sud', axis: 'ovest-est', positive: 'est', opposite: 'ovest', sign: 1 },
  { to: 'nord', axis: 'ovest-est', positive: 'est', opposite: 'ovest', sign: -1 },
  { to: 'est', axis: 'sud-nord', positive: 'nord', opposite: 'sud', sign: 1 },
  { to: 'ovest', axis: 'sud-nord', positive: 'nord', opposite: 'sud', sign: -1 },
] as const;

const filo: CalcExercise = {
  id: 'filo-sospeso', title: 'Filo sostenuto dal campo magnetico', chapter: 5, study: ['5.3'], source: source(6),
  law: {
    question: tex`Un filo orizzontale, di massa per unità di lunghezza $\lambda$, è percorso da una corrente $I$. Quale condizione dà il campo più piccolo che lo sostiene?`,
    options: [
      tex`$IB = \lambda$`,
      tex`$IB = \lambda g$`,
      tex`$IB\ell = \lambda g$`,
      tex`$\lambda vB = \lambda g$`,
    ],
    correct: 1,
    why: [
      'A destra c\'è una massa per unità di lunghezza, non una forza: manca $g$.',
      tex`Per un tratto lungo $\ell$ la forza è $I\ell B$ e il peso $\lambda\ell g$: la lunghezza si semplifica. Il campo è minimo se è perpendicolare al filo.`,
      'La lunghezza compare in tutti e due i membri: qui il peso è quello di un metro di filo e la forza quella di tutto il tratto.',
      'La forza magnetica dipende dalla carica in moto, cioè dalla corrente, non dalla massa.',
    ],
  },
  instance: instanceFrom<{ gcm: number; amp: number; dir: (typeof COMPASS)[number] }>({
    original: { gcm: 0.5, amp: 2, dir: COMPASS[0] },
    draw: (r) => ({ gcm: r.num(0.1, 0.9, 0.01), amp: r.num(1, 30, 0.1), dir: r.pick(COMPASS) }),
    solve: ({ gcm, amp, dir }) => {
      const lambda = gcm * 0.1;
      const b = lambda * G / amp;
      const conversion = 'Controlla la conversione della massa per unità di lunghezza: 1 g/cm = 0,1 kg/m.';
      return {
        text: tex`Un filo rettilineo orizzontale ha una massa per unità di lunghezza di $${qty(gcm, 'g/cm')}$ ed è percorso da una corrente di $${qty(amp, 'A')}$ diretta verso **${dir.to}**.

Trova il campo magnetico di intensità **minima** che basta a sostenere il filo contro il suo peso.

Usa $g = ${qty(G, 'm/s²')}$.`,
        parts: [{
          id: 'B', label: `Componente del campo lungo la direzione ${dir.axis} (positiva verso **${dir.positive}**)`, value: dir.sign * b, unit: 'T',
          wrong: [
            { value: -dir.sign * b, message: 'Il modulo è giusto, il verso no: il prodotto vettoriale fra il verso della corrente e il campo deve puntare in alto.' },
            { value: dir.sign * b / G, message: 'Hai usato la massa al posto del peso: manca g.' },
            { value: dir.sign * b * 10, message: conversion },
            { value: dir.sign * b / 10, message: conversion },
            { value: dir.sign * b / 100, message: conversion },
          ],
        }],
        steps: [
          tex`Massa per unità di lunghezza nel SI: $1\,\mathrm{g/cm} = 0{,}1\,\mathrm{kg/m}$, quindi $\lambda = ${qty(lambda, 'kg/m')}$.`,
          tex`Il campo è minimo se è perpendicolare al filo e la forza è tutta verticale. Per un tratto lungo $\ell$: $I\ell B = \lambda\ell g$, quindi $$B = \frac{\lambda g}{I} = \frac{${num(lambda)}\cdot ${num(G)}}{${num(amp)}} = ${qty(b, 'T')}$$`,
          tex`Verso: $\vec F = I\,\vec\ell\times\vec B$ deve puntare in alto. Con la corrente verso ${dir.to} succede se il campo punta verso **${dir.sign > 0 ? dir.positive : dir.opposite}** (mano destra: dita dal verso della corrente a quello del campo, il pollice indica la forza). La componente richiesta è $${qty(dir.sign * b, 'T')}$.`,
        ],
      };
    },
  }),
};

const coppiaMassima: CalcExercise = {
  id: 'coppia-massima-bobina', title: 'Coppia massima su una bobina', chapter: 5, study: ['5.4'], source: source(7),
  law: {
    question: 'Una bobina piana percorsa da corrente può essere orientata a piacere in un campo uniforme. Quando la coppia che subisce è massima?',
    options: [
      'Quando il campo è parallelo al piano della bobina.',
      'Quando il campo è perpendicolare al piano della bobina.',
      'Quando il campo forma 45° con il piano della bobina.',
      'È sempre la stessa: il campo è uniforme.',
    ],
    correct: 0,
    why: [
      'La coppia è $NIAB\\sin\\varphi$, con $\\varphi$ fra il campo e la normale: è massima quando la normale è perpendicolare al campo.',
      'Lì il campo è lungo la normale: le forze sui lati tendono solo a deformare la bobina, non a farla ruotare.',
      'A 45° il seno vale circa 0,71: non è il massimo.',
      'In un campo uniforme è nulla la forza totale, ma la coppia dipende dall\'orientamento.',
    ],
  },
  instance: instanceFrom({
    original: { turns: 50, cm: 5, mA: 25, b: 0.5 },
    draw: (r) => ({ turns: r.num(10, 250, 5), cm: r.num(2, 15, 0.1), mA: r.num(5, 900, 5), b: r.num(0.05, 1.5, 0.01) }),
    solve: ({ turns, cm, mA, b }) => {
      const area = Math.PI * (cm * 1e-2) ** 2;
      const torque = turns * mA * 1e-3 * area * b;
      return {
        text: tex`Una bobina circolare di ${turns} spire, di **raggio** $${qty(cm, 'cm')}$, è percorsa da una corrente di $${qty(mA, 'mA')}$. Si trova in un campo magnetico uniforme di $${qty(b, 'T')}$ e può essere orientata in qualunque modo.

Trova il massimo momento torcente (la coppia) che il campo può esercitare sulla bobina.`,
        parts: [{
          id: 'tau', label: 'Momento torcente massimo (modulo)', value: torque, unit: 'N·m',
          wrong: [
            { value: torque / turns, message: 'Hai contato una spira sola: il momento va moltiplicato per il numero di spire.' },
            { value: 4 * torque, message: 'Il dato è il raggio: non va raddoppiato, la sezione è πr².' },
            { value: torque / Math.PI, message: 'Manca π nell\'area: la spira è un cerchio, A = πr².' },
            { value: 0, message: 'Il momento è nullo quando il campo è perpendicolare al piano della bobina: il massimo si ha con il campo parallelo al piano.' },
          ],
        }],
        steps: [
          tex`La coppia è $\tau = NIAB\sin\varphi$, con $\varphi$ fra il campo e la **normale** alla bobina. È massima per $\varphi = 90^\circ$, cioè con il campo parallelo al piano della bobina.`,
          tex`Area di una spira: $$A = \pi r^2 = \pi\cdot (${num(cm * 1e-2)})^2 = ${qty(area, 'm²')}$$`,
          tex`Quindi $$\tau_{\max} = NIAB = ${turns}\cdot ${num(mA * 1e-3)}\cdot ${num(area)}\cdot ${num(b)} = ${qty(torque, 'N·m')}$$`,
        ],
      };
    },
  }),
};

const bobina: CalcExercise = {
  id: 'coppia-bobina-rettangolare', title: 'Coppia su una bobina rettangolare', chapter: 5, study: ['5.4'], source: source(8),
  law: {
    question: tex`Il **piano** di una bobina di $N$ spire forma un angolo $\theta$ con un campo uniforme $B$. Quanto vale il modulo della coppia?`,
    options: [
      tex`$\tau = NIAB\sin\theta$`,
      tex`$\tau = NIAB$, qualunque sia $\theta$`,
      tex`$\tau = NIAB\cos\theta$`,
      tex`$\tau = IAB\cos\theta$`,
    ],
    correct: 2,
    why: [
      tex`Il seno va con l'angolo fra il campo e la normale. Qui $\theta$ è misurato dal piano.`,
      'La coppia dipende dall\'orientamento: è nulla quando il campo è perpendicolare al piano.',
      tex`Nella formula $\tau = NIAB\sin\varphi$ l'angolo $\varphi$ è quello fra il campo e la normale, complementare di $\theta$: il suo seno è $\cos\theta$.`,
      'Questa è la coppia su una spira sola.',
    ],
  },
  instance: instanceFrom<{ turns: number; a: number; b: number; theta: number; field: number; amp: number; side: 1 | -1 }>({
    original: { turns: 100, a: 0.4, b: 0.3, theta: 30, field: 0.8, amp: 1.2, side: 1 },
    draw: (r) => ({
      turns: r.num(10, 200, 5), a: r.num(0.1, 0.6, 0.01), b: r.num(0.1, 0.6, 0.01),
      theta: r.num(15, 75, 1), field: r.num(0.1, 1.5, 0.01), amp: r.num(0.2, 5, 0.1), side: r.sign(),
    }),
    sensible: ({ turns, a, b, field, amp }) => turns * amp * a * b * field <= 50,
    solve: ({ turns, a, b, theta, field, amp, side }) => {
      const phi = 90 - theta;
      const area = a * b;
      const full = turns * amp * area * field;
      // (μ × B)_y = μ_z B_x, e |μ_z| = μ cos θ
      const torque = side * full * Math.cos(rad(theta));
      return {
        text: tex`Assi: $x$ verso destra, $y$ verso l'alto, $z$ uscente dal foglio. Una bobina rettangolare di ${turns} spire, con lati di $${qty(a, 'm')}$ e $${qty(b, 'm')}$, può ruotare attorno all'asse $y$, lungo il quale sta uno dei suoi lati. Il **piano** della bobina forma un angolo di $${num(theta)}^\circ$ con l'asse $x$. La corrente è di $${qty(amp, 'A')}$ e circola in modo che il momento magnetico $\vec\mu$ della bobina abbia componente $z$ **${side > 0 ? 'positiva' : 'negativa'}**.

C'è un campo magnetico uniforme di $${qty(field, 'T')}$ nel verso delle $x$ positive. Trova l'angolo fra il campo e la normale alla bobina e il momento torcente che la fa ruotare.`,
        parts: [
          {
            id: 'phi', label: 'Angolo acuto fra il campo e la normale al piano della bobina, in gradi', value: phi, unit: '°',
            wrong: [{ value: theta, message: 'Questo è l\'angolo fra il campo e il piano della bobina: la normale è perpendicolare al piano, quindi serve il complementare.' }],
          },
          {
            id: 'tau', label: tex`Momento torcente: componente lungo $y$, con il segno`, value: torque, unit: 'N·m',
            wrong: [
              { value: -torque, message: 'Il modulo è giusto, il verso no: il momento torcente è μ × B, in quest\'ordine, e porta μ verso il campo.' },
              { value: side * full * Math.sin(rad(theta)), message: 'Hai usato il seno dell\'angolo fra il campo e il piano: serve quello dell\'angolo fra il campo e la normale.' },
              { value: side * full, message: 'Manca il seno dell\'angolo fra il campo e la normale: questo sarebbe il momento massimo.' },
              { value: torque / turns, message: 'Hai contato una spira sola: il momento va moltiplicato per il numero di spire.' },
            ],
          },
        ],
        steps: [
          tex`Il campo è lungo $x$ e il piano forma $${num(theta)}^\circ$ con $x$. La normale è perpendicolare al piano: $$\varphi = 90^\circ - ${num(theta)}^\circ = ${qty(phi, '°')}$$`,
          tex`Area di una spira: $A = ${num(a)}\cdot ${num(b)} = ${qty(area, 'm²')}$.`,
          tex`Modulo: $$\tau = NIAB\sin\varphi = ${turns}\cdot ${num(amp)}\cdot ${num(area)}\cdot ${num(field)}\cdot \sin ${num(phi)}^\circ = ${qty(Math.abs(torque), 'N·m')}$$`,
          tex`Verso: $\vec\tau = \vec\mu\times\vec B$, con $\vec B$ lungo $+\hat{x}$. La componente di $\vec\mu$ lungo $x$ non contribuisce; quella lungo $z$ è ${side > 0 ? 'positiva' : 'negativa'} e $\hat{z}\times\hat{x} = \hat{y}$, quindi $\tau_y = ${qty(torque, 'N·m')}$.`,
          tex`La bobina tende a ruotare finché $\vec\mu$ è allineato con il campo, cioè finché il suo piano è perpendicolare all'asse $x$: lì il momento torcente è nullo.`,
        ],
      };
    },
  }),
};

export const FORZE_MAGNETICHE: CalcExercise[] = [angolo, forza, campo, orbite, ciclotrone, filo, coppiaMassima, bobina];
