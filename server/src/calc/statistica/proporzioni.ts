/** Proporzioni e numerosità del campione (Esercizio 4). */
import { H1, testFields, testR, testSteps, type Side } from './medie.ts';
import { ap, eq, exam, fix, it, num, quantiles, ROUNDING, tex, type StatExercise } from './lib.ts';

const INFERENCE = 'Intervalli di Confidenza e Test di Ipotesi';

interface Share { intro: string; of: string; they: string; quota: string }

const QUOTE: Record<string, Share> = {
  usano_r: { intro: 'In un corso universitario si vuole sapere quanti studenti usano R per esercitarsi.', of: 'studenti', they: 'lo usano regolarmente', quota: 'la quota di studenti che usano R' },
  lenti: { intro: 'Una procedura automatica a volte supera il tempo limite di 42 secondi.', of: 'esecuzioni', they: 'lo hanno superato', quota: 'la quota di esecuzioni oltre il limite' },
  clienti: { intro: 'Un negozio chiede ai clienti se sono soddisfatti del servizio.', of: 'clienti', they: 'rispondono di sì', quota: 'la quota di clienti soddisfatti' },
  famiglie: { intro: 'Un\'indagine chiede alle famiglie di una città se hanno un animale domestico.', of: 'famiglie', they: 'ne hanno uno', quota: 'la quota di famiglie con un animale' },
  pezzi: { intro: 'Un\'azienda controlla la qualità della sua produzione.', of: 'pezzi', they: 'hanno un difetto', quota: 'la quota di pezzi con un difetto' },
  votanti: { intro: 'Un sondaggio riguarda una proposta di referendum.', of: 'elettori', they: 'sono favorevoli', quota: 'la quota di elettori favorevoli' },
};
const level = (conf: number): string => `${Number((conf * 100).toPrecision(6))}%`;
const short = (x: number): number => Number(x.toPrecision(12));
const ONE_TAIL = 'Hai messo tutto α in una coda: in un intervallo si divide fra le due, quindi il quantile è quello di 1 − α/2.';

export const proporzione: StatExercise<{ x: number; n: number; conf: number }> = {
  id: 'intervallo-proporzione', title: 'Intervallo per una quota', chapter: 3, study: ['3.12', '3.8'], source: exam('08 Giugno', 4),
  added: { 0: 'l\'ampiezza in numeri è una domanda aggiunta', 1: 'l\'ampiezza è una domanda aggiunta' },
  law: {
    question: tex`Su $n$ elementi, con $n$ grande, $x$ hanno una caratteristica e $\hat p = x/n$. Quale intervallo di confidenza per la proporzione $p$ usa l'approssimazione normale? ${quantiles('z', 't')}`,
    options: [
      tex`$\hat p \pm z_{1-\alpha/2}\sqrt{\dfrac{\hat p(1-\hat p)}{n}}$`,
      tex`$\hat p \pm t_{1-\alpha/2;\,n-1}\,\dfrac{s}{\sqrt n}$`,
      tex`$\hat p \pm z_{1-\alpha/2}\,\dfrac{\hat p(1-\hat p)}{n}$`,
      tex`$x \pm z_{1-\alpha/2}\sqrt{\dfrac{\hat p(1-\hat p)}{n}}$`,
    ],
    correct: 0,
    why: [
      tex`La varianza di $\hat p$ è $p(1-p)/n$, stimata mettendo $\hat p$ al posto di $p$. Con $n\hat p$ e $n(1-\hat p)$ almeno 5 la normale va bene.`,
      tex`La $t$ vale per la media di una popolazione normale con $\sigma$ stimata. Qui i dati sono sì o no, e il testo chiede l'approssimazione normale.`,
      tex`$\hat p(1-\hat p)/n$ è una varianza: per l'errore standard manca la radice.`,
      tex`L'intervallo è per una proporzione: al centro va $\hat p$, non il conteggio $x$.`,
    ],
  },
  present: ({ contesto, dati: { x, n, conf } }, v) => {
    const c = QUOTE[contesto]!;
    const p = short((1 + conf) / 2);
    const [ph, z, se] = [v('stima'), v('q'), v('se')];
    const margin = v('ampiezza') / 2;
    const errors = { una_coda: ONE_TAIL, solo_se: 'Hai sommato e tolto l\'errore standard senza moltiplicarlo per il quantile.', scambiati: 'Hai scambiato i due estremi.' };
    return {
      text: `${c.intro} Su un campione casuale di ${n} ${c.of}, **${x}** ${c.they}.

Costruisci l'intervallo di confidenza al **${level(conf)}** per la proporzione $p$, con l'approssimazione normale centrata su $\\hat p$ e senza correzione di continuità. ${ROUNDING} Dai gli estremi con almeno tre decimali, o in percentuale con almeno un decimale.`,
      fields: [
        { id: 'stima', label: tex`Stima $\hat p$ della proporzione`, errors: { complementare: 'Questa è la quota di chi non ha la caratteristica.' } },
        { id: 'q', label: 'Quantile da usare (positivo)', errors: { una_coda: ONE_TAIL } },
        { id: 'se', label: tex`Errore standard stimato di $\hat p$`, errors: {
          senza_radice: 'Questa è la varianza stimata: manca la radice.', senza_q: 'Sotto la radice manca il fattore (1 − p̂).' } },
        { id: 'inf', label: 'Estremo **inferiore**', errors },
        { id: 'sup', label: 'Estremo **superiore**', errors },
        { id: 'ampiezza', label: 'Ampiezza dell\'intervallo (da un estremo all\'altro)', errors: { margine: 'Questa è metà dell\'ampiezza, il margine d\'errore.' } },
      ],
      steps: [
        tex`Stima: $\hat p = ${x}/${n} ${eq(ph)}$. L'approssimazione va bene: $n\hat p = ${x}$ e $n(1-\hat p) = ${n - x}$ sono almeno 5.`,
        tex`Errore standard: $$\sqrt{\frac{\hat p(1-\hat p)}{n}} = \sqrt{\frac{${ap(ph)}\cdot ${ap(1 - ph)}}{${n}}} ${eq(se)}$$`,
        tex`Con confidenza $${num(conf)}$ il quantile è $z_{${num(p)}} ${eq(z)}$ e il margine è $${ap(z)}\cdot ${ap(se)} ${eq(margin)}$.`,
        tex`$$${ap(ph)} \pm ${ap(margin)} \;\Rightarrow\; [${fix(v('inf'), 4)};\ ${fix(v('sup'), 4)}]$$ L'ampiezza è due volte il margine: $${ap(v('ampiezza'))}$.`,
        tex`Per commentare: l'ampiezza diminuisce se cresce $n$ (con $\sqrt n$: per dimezzarla servono quattro volte i dati) e aumenta se cresce la confidenza. In R ${'`prop.test`'} usa un'altra formula e dà estremi un po' diversi.`,
      ],
      r: [
        [`x <- ${x}; n <- ${n}`], ['phat <- x / n; phat', 'stima'], [`z <- qnorm(${p}); z`, 'q'],
        ['se <- sqrt(phat * (1 - phat) / n); se', 'se'], ['ic <- phat + c(-1, 1) * z * se; ic', 'inf', 'sup'], ['diff(ic)', 'ampiezza'],
      ],
    };
  },
};

export const testProporzione: StatExercise<{ x: number; n: number; p0: number; alfa: number; coda: Side }> = {
  id: 'test-proporzione', title: 'Verificare una quota', chapter: 3, study: ['3.31', '3.16', '3.17'],
  source: { note: INFERENCE, section: '31. Riepilogo rapido: cosa usare per ogni richiesta d\'esame' },
  origin: (i) => (i === 0
    ? 'Campione dell\'appello del 25 giugno 2026, Esercizio 4; il valore 0,12 e il livello sono aggiunti.'
    : 'Esercizio sul modello dell\'appello del 25 giugno 2026, Esercizio 4, con un\'ipotesi da verificare aggiunta.'),
  law: {
    question: tex`Vuoi verificare $H_0: p = p_0$ con $n$ grande e l'approssimazione normale. Quale statistica usi?`,
    options: [
      tex`$\dfrac{\hat p - p_0}{\sqrt{\hat p(1-\hat p)/n}}$`,
      tex`$\dfrac{\hat p - p_0}{\sqrt{p_0(1-p_0)/n}}$`,
      tex`$\dfrac{\hat p - p_0}{p_0(1-p_0)/n}$`,
      tex`$\dfrac{\hat p - p_0}{s/\sqrt n}$, con la $t$ di Student`,
    ],
    correct: 1,
    why: [
      tex`È l'errore standard dell'intervallo di confidenza. Nel test si ragiona come se $H_0$ fosse vera, quindi la proporzione è $p_0$.`,
      tex`Sotto $H_0$ la varianza di $\hat p$ è nota, $p_0(1-p_0)/n$: la statistica è circa una normale standard.`,
      'Al denominatore c\'è una varianza: manca la radice.',
      tex`La $t$ vale per la media di una popolazione normale con $\sigma$ stimata; qui i dati sono sì o no.`,
    ],
  },
  present: ({ contesto, dati: { x, n, p0, alfa, coda } }, v) => {
    const c = QUOTE[contesto]!;
    const [ph, se] = [v('stima'), v('se')];
    const claim = `${c.quota} è ${{ sinistra: 'inferiore a', destra: 'superiore a', bilaterale: 'diversa da' }[coda]} ${it(p0)}`;
    const info = { side: coda, alpha: alfa, dist: 'pnorm' as const, value: v, stat: 'Z', critical: 'z' };
    const estimated = 'Hai messo p̂ nell\'errore standard: nel test si usa p₀, perché si ragiona sotto H₀.';
    return {
      text: `${c.intro} Su un campione casuale di ${n} ${c.of}, **${x}** ${c.they}.

Verifica al livello $\\alpha = ${num(alfa)}$ se ${claim}: $$H_0: p = ${num(p0)} \\qquad H_1: p ${H1[coda]} ${num(p0)}$$

Usa l'approssimazione normale, **senza** correzione di continuità. ${ROUNDING}`,
      fields: [
        { id: 'stima', label: tex`Stima $\hat p$ della proporzione` },
        { id: 'se', label: tex`Errore standard di $\hat p$, se $H_0$ è vera`, errors: { senza_radice: 'Questa è la varianza: manca la radice.', se_stimato: estimated } },
        ...testFields(info, n, { senza_radice: 'Al denominatore hai messo la varianza: manca la radice.', senza_n: 'Nell\'errore standard manca n.', se_stimato: estimated }),
      ],
      steps: [
        tex`Stima: $\hat p = ${x}/${n} ${eq(ph)}$. L'approssimazione va bene: $np_0 = ${num(short(n * p0))}$ e $n(1-p_0) = ${num(short(n * (1 - p0)))}$ sono almeno 5.`,
        tex`Errore standard sotto $H_0$: $$\sqrt{\frac{p_0(1-p_0)}{n}} = \sqrt{\frac{${num(p0)}\cdot ${num(short(1 - p0))}}{${n}}} ${eq(se)}$$`,
        tex`Statistica: $$Z = \frac{${ap(ph)} - ${num(p0)}}{${ap(se)}} ${eq(v('oss'))}$$`,
        ...testSteps(info, 'Z', { reject: `i dati danno evidenza che ${claim}.`, keep: `i dati non bastano per dire che ${claim}.` }),
        `Controllo in R: \`prop.test(${x}, ${n}, p = ${p0}${coda === 'bilaterale' ? '' : `, alternative = "${coda === 'destra' ? 'greater' : 'less'}"`}, correct = FALSE)\` dà lo stesso p-value.`,
      ],
      r: [
        [`x <- ${x}; n <- ${n}; p0 <- ${p0}`], ['phat <- x / n; phat', 'stima'], ['se <- sqrt(p0 * (1 - p0) / n); se', 'se'],
        ['z <- (phat - p0) / se; z', 'oss'], ...testR(coda, alfa, 'z', 'norm'),
      ],
    };
  },
};

/** `of`: chi o che cosa si osserva; `people`: sono persone. */
const STIME: Record<string, { intro: string; of: string; unit: string; people?: true }> = {
  stipendi: { intro: 'Si vuole stimare lo stipendio medio annuo dei neolaureati.', of: 'neolaureati', people: true, unit: 'euro' },
  sonno: { intro: 'Si vuole stimare quanto dormono in media gli studenti in una notte.', of: 'studenti', people: true, unit: 'minuti' },
  peso: { intro: 'Un magazzino vuole stimare il peso medio dei colli in arrivo.', of: 'colli', unit: 'kg' },
  attesa: { intro: 'Un ufficio vuole stimare l\'attesa media allo sportello.', of: 'utenti', people: true, unit: 'minuti' },
  spesa: { intro: 'Un supermercato vuole stimare la spesa media per scontrino.', of: 'scontrini', unit: 'euro' },
};

export const numerosita: StatExercise<{ sigma: number; dato: 'margine' | 'ampiezza'; massimo: number; conf: number }> = {
  id: 'numerosita-campione', title: 'Quante osservazioni servono', chapter: 3, study: ['3.14', '3.9'],
  source: { note: INFERENCE, section: '14. Dimensione Campionaria' },
  origin: (i) => `${i === 0 ? 'Numeri' : 'Esercizio sul modello'} della nota «${INFERENCE}», §14.`,
  law: {
    question: tex`Con $\sigma$ nota vuoi un intervallo per $\mu$ con margine d'errore al massimo $E$ (l'intervallo è $\bar x \pm E$). Quale formula dà $n$? ${quantiles('z')}`,
    options: [tex`$n = \dfrac{z_{1-\alpha/2}\,\sigma}{E}$`, tex`$n = \left(\dfrac{z_{1-\alpha/2}\,\sigma}{E}\right)^2$`, tex`$n = \left(\dfrac{z_{1-\alpha/2}\,\sigma^2}{E}\right)^2$`, tex`$n = \left(\dfrac{E}{z_{1-\alpha/2}\,\sigma}\right)^2$`],
    correct: 1,
    why: [
      tex`Questa è $\sqrt n$: manca il quadrato.`,
      tex`Si ricava da $E = z\,\sigma/\sqrt n$. Dimezzare $E$ costa quattro volte più osservazioni.`,
      tex`Nel margine c'è $\sigma$, non $\sigma^2$.`,
      'È capovolta: chiedendo più precisione le osservazioni diminuirebbero.',
    ],
  },
  present: ({ contesto, dati: { sigma, dato, massimo, conf }, altri }, v) => {
    const c = STIME[contesto]!;
    const p = short((1 + conf) / 2);
    const e = altri!.margine as number;
    const width = dato === 'ampiezza';
    return {
      text: `${c.intro} Da indagini precedenti la deviazione standard della popolazione è nota: $\\sigma = ${num(sigma)}$ ${c.unit}.

Quante osservazioni servono, come minimo, perché l'intervallo di confidenza al **${level(conf)}** per la media ${width
        ? `sia **largo in tutto** al massimo ${it(massimo)} ${c.unit}, da un estremo all'altro`
        : `abbia un **margine d'errore** di al massimo ${it(massimo)} ${c.unit} (l'intervallo è $\\bar x \\pm E$)`}? ${ROUNDING} Con meno cifre $n$ può cambiare.`,
      fields: [
        { id: 'q', label: 'Quantile da usare (positivo)', errors: { una_coda: ONE_TAIL } },
        { id: 'grezzo', label: 'Il valore che dà la formula, **prima** di arrotondare', errors: {
          senza_quadrato: 'Questa è la radice di n: manca il quadrato.', una_coda: ONE_TAIL, varianza: 'Hai usato la varianza: nella formula va la deviazione standard σ.',
          margine: width ? 'Hai usato tutta l\'ampiezza come margine: E è metà ampiezza.' : 'Hai dimezzato E: il testo dà già il margine, cioè metà ampiezza.' } },
        { id: 'n', label: tex`La numerosità $n$ da usare, un numero intero`, names: [c.of, 'osservazioni', ...(c.people ? ['persone'] : [])], errors: {
          difetto: 'Hai arrotondato per difetto, oppure hai tenuto poche cifre nei passaggi: con quel numero il margine supera di poco il massimo. Si arrotonda sempre per eccesso.',
          passaggi: 'Un arrotondamento nei passaggi ha spostato il risultato. Con quattro cifre la formula dà un altro intero: ricontrolla la risposta precedente.' } },
      ],
      steps: [
        tex`Quantile: $z_{${num(p)}} ${eq(v('q'))}$.${width ? tex` Il margine è metà ampiezza: $E = ${num(massimo)}/2 = ${num(e)}$.` : tex` Il margine è $E = ${num(e)}$.`}`,
        tex`Dal margine $E = z\,\sigma/\sqrt n$ si ricava $$n = \left(\frac{z\,\sigma}{E}\right)^2 = \left(\frac{${ap(v('q'))}\cdot ${num(sigma)}}{${num(e)}}\right)^2 ${eq(v('grezzo'))}$$`,
        tex`Si arrotonda **per eccesso**, qualunque sia la parte decimale: $n = ${v('n')}$. Con un'osservazione in meno il margine sarebbe più grande di $${num(e)}$.`,
      ],
      r: [[`sigma <- ${sigma}; E <- ${width ? `${massimo} / 2` : massimo}`], [`z <- qnorm(${p}); z`, 'q'], ['(z * sigma / E)^2', 'grezzo'], ['ceiling((z * sigma / E)^2)', 'n']],
    };
  },
};
