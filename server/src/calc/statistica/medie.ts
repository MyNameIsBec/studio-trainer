/** Intervalli e test sulla media, intervallo per la varianza (Esercizio 4). */
import { ap, eq, exam, fix, it, num, quantiles, ROUNDING, tex, type Field, type RLine, type StatExercise } from './lib.ts';

/** `of`: gli elementi del campione; `mean`: la grandezza da stimare, con l'articolo; `end`: desinenza degli aggettivi. */
interface Measure { intro: string; of: string; mean: string; end: 'o' | 'a'; unit: string; decimals: number }

const MISURE: Record<string, Measure> = {
  smartwatch: { intro: 'Un laboratorio misura la temperatura interna degli smartwatch di un produttore durante l\'uso continuo.', of: 'smartwatch', mean: 'la temperatura media', end: 'a', unit: '°C', decimals: 1 },
  caffeina: { intro: 'Un produttore di energy drink controlla quanta caffeina c\'è nelle bottiglie.', of: 'bottiglie', mean: 'il contenuto medio di caffeina', end: 'o', unit: 'mg', decimals: 1 },
  schede: { intro: 'Si misura la capacità effettiva delle schede di memoria di un\'azienda.', of: 'schede', mean: 'la capacità media', end: 'a', unit: 'GB', decimals: 1 },
  procedura: { intro: 'Un laboratorio informatico cronometra una procedura automatica.', of: 'esecuzioni', mean: 'il tempo medio di esecuzione', end: 'o', unit: 's', decimals: 1 },
  energia: { intro: 'Un gruppo di ricerca misura l\'energia che un modello di intelligenza artificiale consuma per ogni richiesta.', of: 'richieste', mean: 'il consumo medio', end: 'o', unit: 'Wh', decimals: 2 },
  voti: { intro: 'Si esaminano i voti, in trentesimi, di un esame universitario.', of: 'studenti', mean: 'il voto medio', end: 'o', unit: 'trentesimi', decimals: 0 },
  pane: { intro: 'Un panificio pesa le pagnotte che escono dal forno.', of: 'pagnotte', mean: 'il peso medio', end: 'o', unit: 'g', decimals: 0 },
  batterie: { intro: 'Un\'azienda prova quanto durano le sue batterie.', of: 'batterie', mean: 'la durata media', end: 'a', unit: 'ore', decimals: 0 },
  latenza: { intro: 'Un sito misura in quanto tempo risponde il suo server.', of: 'risposte', mean: 'il tempo medio di risposta', end: 'o', unit: 'ms', decimals: 0 },
  studio: { intro: 'Un\'indagine chiede quanti minuti al giorno si dedicano allo studio.', of: 'studenti', mean: 'il tempo medio di studio', end: 'o', unit: 'minuti', decimals: 0 },
};

const NORMAL = 'Le misure sono un campione casuale da una popolazione normale';
/** Come si può scrivere l'unità accanto alla risposta. */
const UNITS: Record<string, string[]> = {
  '°C': ['°C', 'C', 'gradi', 'gradi C', 'gradi Celsius'], mg: ['mg', 'milligrammi'], GB: ['GB', 'gigabyte'], s: ['s', 'sec', 'secondi'],
  Wh: ['Wh', 'wattora'], trentesimi: ['trentesimi', 'punti'], g: ['g', 'gr', 'grammi'], ore: ['ore', 'h', 'ora'],
  ms: ['ms', 'millisecondi'], minuti: ['minuti', 'min', 'minuto'],
};
const unitNames = (m: Measure): string[] => UNITS[m.unit]!;
const squareNames = (m: Measure): string[] => unitNames(m).flatMap((u) => [`${u}²`, `(${u})²`]);
const level = (conf: number): string => `${Number((conf * 100).toPrecision(6))}%`;
const short = (x: number): number => Number(x.toPrecision(12));

/** Il campione come codice R, da copiare: sei valori per riga, così non esce dalla pagina. */
const sampleCode = (x: number[], decimals: number): string =>
  `x <- c(${x.map((v, i) => (i > 0 && i % 6 === 0 ? '\n       ' : '') + v.toFixed(decimals)).join(', ').replaceAll(' \n', '\n')})`;
const block = (code: string): string => `\`\`\`r\n${code}\n\`\`\``;
/** I dati dell'originale possono avere meno decimali del contesto. */
const decimalsOf = (x: number[], m: Measure): number => (x.every((v) => short(v * 10) % 1 === 0) ? Math.min(1, m.decimals) : m.decimals);

interface Interval { x?: number[]; media?: number; n: number; conf: number }

const SWAPPED = 'Hai scambiato i due estremi.';
const ONE_TAIL = 'Hai messo tutto α in una coda: in un intervallo si divide fra le due, quindi il quantile è quello di 1 − α/2.';
const NO_ROOT = 'Hai diviso per n: l\'errore standard ha al denominatore la radice di n.';
const MINUS_ONE = 'Hai diviso per √(n − 1): con σ nota va √n, i gradi di libertà non c\'entrano.';
const NO_N = 'Questa è la deviazione standard di una misura, non della media: va divisa per la radice di n.';
const ONLY_SE = 'Questo è l\'errore standard: va ancora moltiplicato per il quantile.';

function sampleText(m: Measure, { x, media, n }: Interval, extra = ''): string {
  return x
    ? `${m.intro} Su ${n} ${m.of} si ottengono questi valori (in ${m.unit}):\n\n${block(sampleCode(x, decimalsOf(x, m)))}`
    : `${m.intro} Su ${n} ${m.of} la media campionaria è $\\bar x = ${num(media!)}$${extra} (in ${m.unit}).`;
}

const bounds = (m: Measure, errors: Record<string, string>): Field[] => (['inf', 'sup'] as const).map((id) => ({
  id, label: `Estremo **${id === 'inf' ? 'inferiore' : 'superiore'}** dell'intervallo`, names: unitNames(m), errors: { ...errors, scambiati: SWAPPED },
}));
const endings = (conf: number, mean: string, margin: number, inf: number, sup: number, dec: number): string =>
  tex`Intervallo al ${level(conf).replace('%', '\\%')}: $$${mean} \pm ${ap(margin)} \;\Rightarrow\; [${fix(inf, dec)};\ ${fix(sup, dec)}]$$`.replace('\\%', '%');

// ---- intervallo per la media ----

const MEAN_OPTIONS = [
  tex`Normale: $\bar x \pm z_{1-\alpha/2}\,\dfrac{\sigma}{\sqrt n}$`,
  tex`$t$ di Student con $n-1$ gradi di libertà: $\bar x \pm t_{1-\alpha/2}\,\dfrac{s}{\sqrt n}$`,
  tex`Chi-quadrato con $n-1$ gradi di libertà: $\dfrac{(n-1)s^2}{\chi^2}$`,
];

export const mediaNota: StatExercise<Interval & { dato: 'varianza' | 'sd'; var?: number; sd?: number }> = {
  id: 'intervallo-media-sigma-nota', title: 'Intervallo per una media: variabilità dichiarata', chapter: 3, study: ['3.9', '3.8'], source: exam('22 Gennaio', 4),
  law: {
    question: tex`Popolazione normale. Vuoi un intervallo di confidenza per $\mu$ e il testo dà il valore di $\sigma$ (o di $\sigma^2$) **della popolazione**. Quale usi? ${quantiles('z', 't')}`,
    options: [MEAN_OPTIONS[1]!, MEAN_OPTIONS[0]!, MEAN_OPTIONS[2]!, tex`Normale: $\bar x \pm z_{1-\alpha/2}\,\sigma$`],
    correct: 1,
    why: [
      tex`La $t$ serve quando $\sigma$ è stimata con $s$: tiene conto di quell'incertezza. Qui $\sigma$ è nota e va usata, anche se dal campione si può calcolare $s$.`,
      tex`Con $\sigma$ nota $(\bar X - \mu)/(\sigma/\sqrt n)$ è esattamente una normale standard.`,
      tex`Il chi-quadrato riguarda la varianza, non la media.`,
      tex`Manca $\sqrt n$: la media di $n$ misure varia meno di una misura sola.`,
    ],
  },
  present: ({ contesto, dati, altri }, v) => {
    const m = MISURE[contesto]!;
    const { x, n, conf, dato } = dati;
    const mean = x ? v('media') : dati.media!;
    const given = dato === 'varianza' ? dati.var! : dati.sd!;
    const sd = dato === 'varianza' ? Math.sqrt(given) : given;
    const dec = altri!.dec as number;
    const p = short((1 + conf) / 2);
    const swap = dato === 'varianza'
      ? 'Hai usato la varianza al posto della deviazione standard: prima va fatta la radice.'
      : 'Il testo dà già la deviazione standard: non va fatta la radice.';
    const errors = {
      una_coda: ONE_TAIL, scambio: swap, solo_se: 'Hai sommato e tolto l\'errore standard senza moltiplicarlo per il quantile.',
      t: 'Hai usato la t di Student: con σ nota si usa la normale.', meno_uno: MINUS_ONE };
    return {
      text: `${sampleText(m, dati)}${x ? '\n\n' : ' '}${NORMAL}, di cui è **nota** la ${dato === 'varianza' ? `varianza: $\\sigma^2 = ${num(given)}$` : `deviazione standard: $\\sigma = ${num(given)}$`}.

Costruisci l'intervallo di confidenza al **${level(conf)}** per ${m.mean} $\\mu$. ${ROUNDING} Dai gli estremi con almeno ${dec === 1 ? 'un decimale' : `${dec} decimali`}.`,
      fields: [
        ...(x ? [{ id: 'media', label: tex`Media campionaria $\bar x$`, names: unitNames(m) }] : []),
        { id: 'q', label: tex`Quantile da usare (positivo)`, errors: { una_coda: ONE_TAIL, t: errors.t } },
        { id: 'se', label: 'Errore standard della media', names: unitNames(m), errors: { scambio: swap, senza_radice: NO_ROOT, senza_n: NO_N, meno_uno: MINUS_ONE } },
        { id: 'margine', label: 'Margine d\'errore (metà ampiezza dell\'intervallo)', names: unitNames(m), errors: { ...errors, solo_se: ONLY_SE, senza_radice: NO_ROOT } },
        ...bounds(m, errors),
      ],
      steps: [
        ...(x ? [tex`Media campionaria: $\bar x ${eq(mean)}$.`] : []),
        tex`$\sigma$ è nota, quindi si usa la normale. Con confidenza $${num(conf)}$ restano $\alpha/2 = ${num(short((1 - conf) / 2))}$ in ciascuna coda: $z_{${num(p)}} ${eq(v('q'))}$ (sulle tavole ${it(Number(v('q').toFixed(2)))}).`,
        tex`Errore standard: $$\frac{\sigma}{\sqrt n} = \frac{${dato === 'varianza' ? tex`\sqrt{${num(given)}}` : num(given)}}{\sqrt{${n}}} ${eq(v('se'))}$$`,
        tex`Margine: $${ap(v('q'))}\cdot ${ap(v('se'))} ${eq(v('margine'))}$.`,
        endings(conf, ap(mean), v('margine'), v('inf'), v('sup'), dec),
        tex`Lettura: intervalli costruiti così contengono $\mu$ nel ${level(conf)} dei campioni. È il metodo ad avere questa probabilità, non il singolo intervallo.`,
      ],
      r: [
        x ? [sampleCode(x, decimalsOf(x, m))] : [`xbar <- ${mean}; n <- ${n}`],
        ...(x ? [['n <- length(x)'], ['xbar <- mean(x); xbar', 'media']] as RLine[] : []),
        [dato === 'varianza' ? `sigma <- sqrt(${given})` : `sigma <- ${sd}`],
        [`z <- qnorm(${p}); z`, 'q'], ['se <- sigma / sqrt(n); se', 'se'], ['z * se', 'margine'], ['xbar + c(-1, 1) * z * se', 'inf', 'sup'],
      ],
    };
  },
};

export const mediaIgnota: StatExercise<Interval & { s?: number }> = {
  id: 'intervallo-media-sigma-ignota', title: 'Intervallo per una media: variabilità da stimare', chapter: 3, study: ['3.10', '3.4'], source: exam('25 Giugno', 4),
  studyWarning: 'Attenzione: in §10 la nota scrive l\'intervallo [992,11; 1000,49]; con quei dati è [991,55; 1000,05].',
  studyQuote: '«`992.1096 1000.4904`» «$[992.11, 1000.49]$»',
  law: {
    question: tex`Popolazione normale, campione piccolo. Vuoi un intervallo di confidenza per $\mu$ e della variabilità conosci solo quella **del campione**. Quale usi? ${quantiles('z', 't')}`,
    options: [MEAN_OPTIONS[1]!, tex`Normale: $\bar x \pm z_{1-\alpha/2}\,\dfrac{s}{\sqrt n}$`, MEAN_OPTIONS[2]!, tex`$t$ di Student con $n$ gradi di libertà: $\bar x \pm t_{1-\alpha/2}\,\dfrac{s}{\sqrt n}$`],
    correct: 0,
    why: [
      tex`Sostituendo $\sigma$ con $s$ la statistica $(\bar X - \mu)/(S/\sqrt n)$ ha distribuzione $t_{n-1}$: code più pesanti, intervallo più largo.`,
      tex`Con $s$ al posto di $\sigma$ la normale sottovaluta l'incertezza: l'intervallo viene troppo stretto, soprattutto con pochi dati.`,
      'Il chi-quadrato riguarda la varianza, non la media.',
      tex`I gradi di libertà sono $n-1$: uno si perde perché $s$ usa la media stimata dagli stessi dati.`,
    ],
  },
  present: ({ contesto, dati, altri, errori }, v) => {
    const m = MISURE[contesto]!;
    const { x, n, conf } = dati;
    const SHORT = 'Hai ridotto la media a tre cifre, e l\'intervallo si è spostato: tienila con almeno due decimali.';
    const keepMean = errori?.media?.media_corta === undefined ? '' : ' Qui l\'intervallo è stretto: tieni la media con almeno due decimali.';
    const mean = x ? v('media') : dati.media!;
    const s = x ? v('s') : dati.s!;
    const dec = altri!.dec as number;
    const p = short((1 + conf) / 2);
    const z = 'Hai usato il quantile della normale: σ è stimata con s, quindi serve la t di Student.';
    const df = `Hai usato ${n} gradi di libertà: sono n − 1 = ${n - 1}.`;
    const errors = { z, una_coda: ONE_TAIL, gradi: df, media_corta: SHORT, solo_se: 'Hai sommato e tolto l\'errore standard senza moltiplicarlo per il quantile.' };
    return {
      text: `${sampleText(m, dati, ` e la deviazione standard campionaria è $s = ${dati.s === undefined ? '' : num(dati.s)}$`)}${x ? '\n\n' : ' '}${NORMAL}, di cui **non** si conosce la varianza.

Costruisci l'intervallo di confidenza al **${level(conf)}** per ${m.mean} $\\mu$, senza \`t.test\`. ${ROUNDING}${keepMean} Dai gli estremi con almeno ${dec === 1 ? 'un decimale' : `${dec} decimali`}.`,
      fields: [
        ...(x ? [
          { id: 'media', label: tex`Media campionaria $\bar x$`, names: unitNames(m), errors: { media_corta: 'Hai ridotto la media a tre cifre: così gli estremi si spostano troppo. Tienila con almeno due decimali.' } },
          { id: 's', label: tex`Deviazione standard campionaria $s$`, names: unitNames(m), errors: {
            diviso_n: 'Hai diviso per n: la deviazione standard campionaria divide per n − 1, come sd() in R.', varianza: 'Questa è la varianza s²: manca la radice.' } },
        ] : []),
        { id: 'q', label: 'Quantile da usare (positivo)', errors: { z, una_coda: ONE_TAIL, gradi: df } },
        { id: 'se', label: 'Errore standard stimato della media', names: unitNames(m), errors: {
          varianza: 'Hai usato s² al posto di s.', senza_radice: NO_ROOT, senza_n: NO_N, meno_uno: 'Hai diviso per √(n − 1): l\'n − 1 è già dentro s, qui va √n.' } },
        { id: 'margine', label: 'Margine d\'errore (metà ampiezza dell\'intervallo)', names: unitNames(m), errors: { ...errors, solo_se: ONLY_SE } },
        ...bounds(m, errors),
      ],
      steps: [
        ...(x ? [tex`Dal campione: $\bar x ${eq(mean)}$ e, dividendo per $n-1$, $s ${eq(s)}$.`] : []),
        tex`$\sigma$ non è nota, quindi si usa la $t$ con $n-1 = ${n - 1}$ gradi di libertà: $t_{${num(p)};\,${n - 1}} ${eq(v('q'))}$. Con la normale sarebbe più piccolo, e l'intervallo troppo stretto.`,
        tex`Errore standard: $$\frac{s}{\sqrt n} = \frac{${ap(s)}}{\sqrt{${n}}} ${eq(v('se'))}$$`,
        tex`Margine: $${ap(v('q'))}\cdot ${ap(v('se'))} ${eq(v('margine'))}$.`,
        endings(conf, ap(mean), v('margine'), v('inf'), v('sup'), dec),
        tex`Lettura: intervalli costruiti così contengono $\mu$ nel ${level(conf)} dei campioni.${x ? ' Con i dati grezzi si controlla con `t.test(x, conf.level = ' + conf + ')`.' : ''}`,
      ],
      r: [
        x ? [sampleCode(x, decimalsOf(x, m))] : [`xbar <- ${mean}; s <- ${s}; n <- ${n}`],
        ...(x ? [['n <- length(x)'], ['xbar <- mean(x); xbar', 'media'], ['s <- sd(x); s', 's']] as RLine[] : []),
        [`t <- qt(${p}, df = n - 1); t`, 'q'], ['se <- s / sqrt(n); se', 'se'], ['t * se', 'margine'], ['xbar + c(-1, 1) * t * se', 'inf', 'sup'],
      ],
    };
  },
};

// ---- test ----

export type Side = 'sinistra' | 'destra' | 'bilaterale';
export const H1: Record<Side, string> = { sinistra: '<', destra: '>', bilaterale: String.raw`\ne` };

interface TestInfo { side: Side; alpha: number; stat: string; dist: 'pnorm' | 'pt'; critical: string; value(part: string): number }

/** Statistica, valore critico, p-value e decisione: uguali in ogni test. */
export function testFields({ side, alpha, stat, critical }: TestInfo, n: number, statErrors: Record<string, string>): Field[] {
  return [
    { id: 'oss', label: `Statistica del test $${stat}$, con il suo segno`, errors: statErrors },
    { id: 'crit', label: `Valore critico $${critical}$, in **valore assoluto**`, errors: {
      altra_ipotesi: side === 'bilaterale'
        ? 'Questo è il valore critico di un test a una coda: H₁ dice «diverso», quindi α si divide fra le due code.'
        : 'Questo è il valore critico di un test bilaterale: H₁ indica un verso solo, quindi α sta tutto in una coda.',
      z: 'Hai usato il quantile della normale: σ è stimata con s, quindi serve la t di Student.',
      t: 'Hai usato la t di Student: qui la distribuzione è la normale.',
      gradi: `Hai usato ${n} gradi di libertà: sono n − 1 = ${n - 1}.` } },
    { id: 'p', label: 'p-value', errors: {
      due_code: 'Hai sommato le due code: H₁ indica un verso solo, il p-value è una coda.',
      altra_coda: `Hai preso la coda sbagliata: H₁ dice «${side === 'sinistra' ? 'minore' : 'maggiore'}», quindi serve la coda ${side}.`,
      una_coda: 'Questa è una coda sola: H₁ dice «diverso», quindi il p-value va raddoppiato.',
      gradi: `Hai usato ${n} gradi di libertà: sono n − 1 = ${n - 1}.`,
      complementare: 'Questo è 1 meno il p-value: conta quanto è raro un valore così lontano da H₀, o più lontano.',
      normale: 'Hai usato pnorm: con σ stimata serve pt con n − 1 gradi di libertà.' } },
    { id: 'decisione', label: `Decisione al livello $\\alpha = ${num(alpha)}$: scrivi **1** se rifiuti $H_0$, **0** se non la rifiuti`, errors: {
      opposta: `La decisione è l'altra: si rifiuta H₀ se il p-value è minore di α, cioè se la statistica supera il valore critico dalla parte di H₁.` } },
  ];
}

export function testSteps({ side, alpha, dist, value }: TestInfo, letter: 'Z' | 'T', conclusion: { reject: string; keep: string }): string[] {
  const [oss, crit, p] = [value('oss'), value('crit'), value('p')];
  const rejects = value('decisione') === 1;
  const rule = side === 'sinistra' ? tex`${letter} < -${ap(crit)}` : side === 'destra' ? tex`${letter} > ${ap(crit)}` : tex`|${letter}| > ${ap(crit)}`;
  const prob = side === 'sinistra' ? tex`P(${letter} < ${ap(oss)})` : side === 'destra' ? tex`P(${letter} > ${ap(oss)})` : tex`2\,P(${letter} > ${ap(Math.abs(oss))})`;
  return [
    tex`Regione di rifiuto, con $H_1$ ${side === 'bilaterale' ? 'bilaterale' : `a ${side}`} e $\alpha = ${num(alpha)}$: $${rule}$. Qui $${letter} ${eq(oss)}$: ${rejects ? 'ci cade' : 'non ci cade'}.`,
    tex`p-value: $${prob} ${eq(p)}$, ${rejects ? 'minore' : 'maggiore'} di $${num(alpha)}$. In R si usa ${dist === 'pt' ? '`pt`' : '`pnorm`'}.`,
    rejects ? `**Si rifiuta $H_0$**: ${conclusion.reject}` : `**Non si rifiuta $H_0$**: ${conclusion.keep} Non vuol dire che $H_0$ sia dimostrata.`,
  ];
}

export function testR(side: Side, alpha: number, stat: string, distribution: 'norm' | 't'): RLine[] {
  const df = distribution === 't' ? ', df = n - 1' : '';
  const p = side === 'sinistra' ? `p${distribution}(${stat}${df})` : side === 'destra' ? `1 - p${distribution}(${stat}${df})` : `2 * (1 - p${distribution}(abs(${stat})${df}))`;
  return [
    [`q${distribution}(${short(side === 'bilaterale' ? 1 - alpha / 2 : 1 - alpha)}${df})`, 'crit'],
    [`p <- ${p}; p`, 'p'], [`p < ${alpha}`, 'decisione'],
  ];
}

const VERSUS: Record<Side, (end: string) => string> = { sinistra: () => 'inferiore a', destra: () => 'superiore a', bilaterale: (end) => `divers${end} da` };

interface MeanTest { media: number; var?: number; sd?: number; n: number; mu0: number; alfa: number; coda: Side }

const testOf = (known: boolean): StatExercise<MeanTest>['present'] => ({ contesto, dati }, v) => {
  const m = MISURE[contesto]!;
  const { media, n, mu0, alfa, coda } = dati;
  const sd = dati.sd ?? Math.sqrt(dati.var!);
  const shown = dati.sd === undefined ? tex`\sqrt{${num(dati.var!)}}` : num(sd);
  const spread = !known
    ? `La media campionaria è $\\bar x = ${num(media)}$ e la deviazione standard campionaria è $s = ${num(sd)}$ (in ${m.unit}). ${NORMAL}, di cui **non** si conosce la varianza.`
    : `La media campionaria è $\\bar x = ${num(media)}$ (in ${m.unit}). ${NORMAL}, di cui è **nota** la ${dati.sd === undefined ? `varianza: $\\sigma^2 = ${num(dati.var!)}$` : `deviazione standard: $\\sigma = ${num(sd)}$`}.`;
  const letter = known ? 'Z' : 'T';
  const symbol = known ? tex`\sigma` : 's';
  const claim = `${m.mean} è ${VERSUS[coda](m.end)} ${it(mu0)} ${m.unit}`;
  const a = short(coda === 'bilaterale' ? 1 - alfa / 2 : 1 - alfa);
  const info: TestInfo = {
    side: coda, alpha: alfa, dist: known ? 'pnorm' : 'pt', value: v,
    stat: tex`${letter} = \dfrac{\bar x - \mu_0}{${symbol}/\sqrt n}`, critical: known ? 'z' : 't',
  };
  const swap = dati.sd === undefined ? 'Hai usato la varianza al posto della deviazione standard: prima va fatta la radice.'
    : known ? 'Il testo dà già la deviazione standard: non va fatta la radice.' : 'Hai usato s² al posto di s.';
  const minusOne = known ? MINUS_ONE : 'Hai diviso per √(n − 1): l\'n − 1 è già dentro s, qui va √n.';
  return {
    text: `${m.intro} Si esaminano ${n} ${m.of}. ${spread}

Verifica al livello $\\alpha = ${num(alfa)}$ se ${claim}: $$H_0: \\mu = ${num(mu0)} \\qquad H_1: \\mu ${H1[coda]} ${num(mu0)}$$

${ROUNDING}`,
    fields: [
      { id: 'se', label: `Errore standard ${known ? '' : 'stimato '}della media`, names: unitNames(m), errors: {
        scambio: swap, senza_radice: NO_ROOT, meno_uno: minusOne } },
      ...testFields(info, n, { meno_uno: minusOne, scambio: swap, senza_radice: NO_ROOT, senza_n: 'Hai diviso per la deviazione standard: al denominatore va l\'errore standard, con la radice di n.' }),
    ],
    steps: [
      tex`Errore standard: $$\frac{${symbol}}{\sqrt n} = \frac{${shown}}{\sqrt{${n}}} ${eq(v('se'))}$$`,
      tex`Statistica: $$${letter} = \frac{${num(media)} - ${num(mu0)}}{${ap(v('se'))}} ${eq(v('oss'))}$$ ${known ? tex`Sotto $H_0$ è una normale standard, perché $\sigma$ è nota.` : tex`Sotto $H_0$ è una $t$ con $n-1 = ${n - 1}$ gradi di libertà, perché $\sigma$ è stimata con $s$.`} Il quantile è quello di $${num(a)}$: $${ap(v('crit'))}$.`,
      ...testSteps(info, letter, { reject: `i dati danno evidenza che ${claim}.`, keep: `i dati non bastano per dire che ${claim}.` }),
    ],
    r: [
      [known ? `xbar <- ${media}; sigma <- ${dati.sd === undefined ? `sqrt(${dati.var})` : sd}; n <- ${n}; mu0 <- ${mu0}` : `xbar <- ${media}; s <- ${sd}; n <- ${n}; mu0 <- ${mu0}`],
      [`se <- ${known ? 'sigma' : 's'} / sqrt(n); se`, 'se'],
      [`${known ? 'z' : 't'} <- (xbar - mu0) / se; ${known ? 'z' : 't'}`, 'oss'],
      ...testR(coda, alfa, known ? 'z' : 't', known ? 'norm' : 't'),
    ],
  };
};

const Z_TEST = tex`$Z = \dfrac{\bar x - \mu_0}{\sigma/\sqrt n}$, da confrontare con la normale standard`;
const T_TEST = tex`$T = \dfrac{\bar x - \mu_0}{s/\sqrt n}$, da confrontare con la $t$ con $n-1$ gradi di libertà`;
const CHI_TEST = tex`$\dfrac{(n-1)s^2}{\sigma_0^2}$, da confrontare con il chi-quadrato con $n-1$ gradi di libertà`;

export const testNota: StatExercise<MeanTest> = {
  id: 'test-media-sigma-nota', title: 'Verificare una media: variabilità dichiarata', chapter: 3, study: ['3.18', '3.16', '3.17'], source: exam('06 Luglio', 4),
  added: { 0: 'la media è già calcolata dal campione', 1: 'la media è già calcolata dal campione' },
  law: {
    question: tex`Vuoi verificare un'ipotesi su $\mu$. La popolazione è normale e il testo dà $\sigma$ (o $\sigma^2$) **della popolazione**. Quale statistica usi?`,
    options: [CHI_TEST, T_TEST, tex`$\dfrac{\bar x - \mu_0}{\sigma}$, da confrontare con la normale standard`, Z_TEST],
    correct: 3,
    why: [
      'È il test sulla varianza: qui l\'ipotesi riguarda la media.',
      tex`La $t$ si usa quando $\sigma$ è stimata dal campione. Qui è nota.`,
      tex`Al denominatore va l'errore standard della media, $\sigma/\sqrt n$, non la deviazione standard di una singola misura.`,
      tex`Con $\sigma$ nota, sotto $H_0$ la media standardizzata è una normale standard.`,
    ],
  },
  present: testOf(true),
};

export const testIgnota: StatExercise<MeanTest> = {
  id: 'test-media-sigma-ignota', title: 'Verificare una media: variabilità da stimare', chapter: 3, study: ['3.19', '3.16', '3.17'], source: exam('25 Giugno', 4),
  added: { 0: 'media e deviazione standard sono già calcolate dal campione', 1: 'media e deviazione standard sono già calcolate dal campione' },
  studyWarning: 'Attenzione: in §19 la nota scrive p = 0,060 e non rifiuta $H_0$; con quei dati s = 5,94, p = 0,026 e al 5% si rifiuta.',
  studyQuote: '«`t = -1.7152, df = 9, p-value = 0.06018`» «`s <- sd(x) # 7.74`» «p-value = 0.060 > 0.05 → non si rifiuta $H_0$»',
  law: {
    question: tex`Vuoi verificare un'ipotesi su $\mu$. La popolazione è normale e della variabilità conosci solo quella **del campione**. Quale statistica usi?`,
    options: [Z_TEST.replace(tex`\sigma/`, 's/'), CHI_TEST, T_TEST, T_TEST.replace('n-1', 'n')],
    correct: 2,
    why: [
      tex`Con $s$ al posto di $\sigma$ la statistica non è più normale: con pochi dati si rifiuterebbe troppo spesso.`,
      'È il test sulla varianza: qui l\'ipotesi riguarda la media.',
      tex`Sotto $H_0$ la media standardizzata con $s$ è una $t_{n-1}$, che ha code più pesanti della normale.`,
      tex`I gradi di libertà sono quelli di $s^2$, cioè $n-1$.`,
    ],
  },
  present: testOf(false),
};

// ---- intervallo per la varianza ----

export const varianza: StatExercise<{ x?: number[]; s?: number; n: number; conf: number }> = {
  id: 'intervallo-varianza', title: 'Intervallo per la variabilità', chapter: 3, study: ['3.13', '3.3'], source: exam('06 Luglio', 4),
  law: {
    question: tex`Popolazione normale con $\mu$ e $\sigma^2$ ignote. Quale intervallo di confidenza va bene per $\sigma^2$? ${quantiles('chi', 'z', 't')}`,
    options: [
      tex`$s^2 \pm z_{1-\alpha/2}\,\dfrac{s}{\sqrt n}$`,
      tex`$\left[\dfrac{(n-1)s^2}{\chi^2_{\alpha/2}},\ \dfrac{(n-1)s^2}{\chi^2_{1-\alpha/2}}\right]$, con $n-1$ gradi di libertà`,
      tex`$\left[\dfrac{(n-1)s^2}{\chi^2_{1-\alpha/2}},\ \dfrac{(n-1)s^2}{\chi^2_{\alpha/2}}\right]$, con $n-1$ gradi di libertà`,
      tex`$s^2 \pm t_{1-\alpha/2}\,\dfrac{s}{\sqrt n}$, con $n-1$ gradi di libertà`,
    ],
    correct: 2,
    why: [
      'È la forma dell\'intervallo per la media. La varianza campionaria non è simmetrica attorno a σ².',
      tex`Gli estremi sono scambiati: $\chi^2_{\alpha/2}$ è il quantile piccolo, e dividendo per un numero piccolo si ottiene l'estremo grande.`,
      tex`$(n-1)S^2/\sigma^2$ è un chi-quadrato con $n-1$ gradi di libertà. Ricavando $\sigma^2$ i quantili passano al denominatore, e il più grande dà l'estremo inferiore.`,
      tex`La $t$ riguarda la media con $\sigma$ stimata, non la varianza.`,
    ],
  },
  present: ({ contesto, dati: { x, s, n, conf } }, v) => {
    const m = MISURE[contesto]!;
    const s2 = x ? v('s2') : s! ** 2;
    const [hi, lo] = [short((1 + conf) / 2), short((1 - conf) / 2)];
    const names = squareNames(m);
    const errors = {
      scambiati: 'Hai scambiato i quantili: quello grande va al denominatore dell\'estremo inferiore, quello piccolo del superiore.',
      con_n: 'Al numeratore hai messo n: va n − 1.', gradi: `Hai usato ${n} gradi di libertà: sono n − 1 = ${n - 1}.`, dev: 'Al numeratore hai messo s: va la varianza s².', una_coda: ONE_TAIL };
    const quantile = { scambiati: 'Questo è l\'altro quantile: il chi-quadrato non è simmetrico, i due valori sono diversi.', una_coda: ONE_TAIL, gradi: `Hai usato ${n} gradi di libertà: sono n − 1 = ${n - 1}.` };
    const root = { senza_radice: 'Questo è l\'estremo per la varianza: manca la radice.', scambiati: SWAPPED };
    return {
      text: `${x ? sampleText(m, { x, n, conf }) + '\n\n' : `${m.intro} Su ${n} ${m.of} la deviazione standard campionaria è $s = ${num(s!)}$ (in ${m.unit}). `}${NORMAL}, con media e varianza ignote.

Costruisci gli intervalli di confidenza al **${level(conf)}** per la varianza $\\sigma^2$ e per la deviazione standard $\\sigma$. ${ROUNDING}`,
      fields: [
        ...(x ? [{ id: 's2', label: tex`Varianza campionaria $s^2$`, names, errors: { diviso_n: 'Hai diviso per n: la varianza campionaria divide per n − 1, come var() in R.', dev: 'Questa è la deviazione standard s: serve il suo quadrato.' } }] : []),
        { id: 'alto', label: tex`Quantile $\chi^2$ per l'estremo **inferiore** di $\sigma^2$`, errors: quantile },
        { id: 'basso', label: tex`Quantile $\chi^2$ per l'estremo **superiore** di $\sigma^2$`, errors: quantile },
        { id: 'inf', label: tex`Estremo inferiore per $\sigma^2$`, names, errors },
        { id: 'sup', label: tex`Estremo superiore per $\sigma^2$`, names, errors },
        { id: 'dev_inf', label: tex`Estremo inferiore per $\sigma$`, names: unitNames(m), errors: root },
        { id: 'dev_sup', label: tex`Estremo superiore per $\sigma$`, names: unitNames(m), errors: root },
      ],
      steps: [
        x ? tex`Varianza campionaria, dividendo per $n-1$: $s^2 ${eq(s2)}$.` : tex`Varianza campionaria: $s^2 = ${num(s!)}^2 ${eq(s2)}$.`,
        tex`Quantili del chi-quadrato con $${n - 1}$ gradi di libertà: $\chi^2_{${num(hi)}} ${eq(v('alto'))}$ e $\chi^2_{${num(lo)}} ${eq(v('basso'))}$.`,
        tex`Il quantile **grande** va sotto l'estremo **inferiore**: $$\frac{(n-1)s^2}{\chi^2_{${num(hi)}}} = \frac{${n - 1}\cdot ${ap(s2)}}{${ap(v('alto'))}} ${eq(v('inf'))} \qquad \frac{(n-1)s^2}{\chi^2_{${num(lo)}}} = \frac{${n - 1}\cdot ${ap(s2)}}{${ap(v('basso'))}} ${eq(v('sup'))}$$`,
        tex`Per $\sigma$ si fa la radice degli estremi: $[${ap(v('dev_inf'))};\ ${ap(v('dev_sup'))}]$.`,
        tex`Controllo: $s^2 ${eq(s2)}$ sta nell'intervallo, ma non al centro, perché il chi-quadrato è asimmetrico.`,
      ],
      r: [
        ...(x ? [[sampleCode(x, decimalsOf(x, m))], ['n <- length(x)'], ['s2 <- var(x); s2', 's2']] as RLine[] : [[`s2 <- ${s}^2; n <- ${n}`]] as RLine[]),
        [`qchisq(${hi}, df = n - 1)`, 'alto'], [`qchisq(${lo}, df = n - 1)`, 'basso'],
        [`ic <- (n - 1) * s2 / qchisq(c(${hi}, ${lo}), df = n - 1); ic`, 'inf', 'sup'], ['sqrt(ic)', 'dev_inf', 'dev_sup'],
      ],
    };
  },
};
