/** Variabili aleatorie discrete, Binomiale e Poisson (terzo punto dell'Esercizio 2). */
import { ap, eq, exam, it, num, PROBABILITIES, tex, type Field, type RLine, type StatExercise } from './lib.ts';

// ---- distribuzione assegnata con una tabella ----

/** `two`: due intervalli o prove indipendenti. */
const CONTEGGI: Record<string, { x: string; two: string }> = {
  notifiche: { x: 'il numero di notifiche che uno studente riceve sul telefono in dieci minuti di lezione', two: 'due periodi di dieci minuti' },
  chiamate: { x: 'il numero di chiamate che arrivano a un centralino in un minuto', two: 'due minuti' },
  gol: { x: 'il numero di gol segnati da una squadra in una partita', two: 'due partite' },
  guasti: { x: 'il numero di guasti di una stampante in una settimana', two: 'due settimane' },
  prestiti: { x: 'il numero di libri che un utente prende in prestito in una visita in biblioteca', two: 'due visite' },
  ritardi: { x: 'il numero di treni in ritardo su una linea in una giornata', two: 'due giornate' },
};

interface Discrete { p: number[]; k: number; manca?: number; pesi?: number[]; da: number; min: number; max: number }

export const discreta: StatExercise<Discrete> = {
  id: 'variabile-discreta', title: 'Una distribuzione da completare', chapter: 2, study: ['2.6'], source: exam('08 Giugno', 2),
  law: {
    question: 'La tabella dà le probabilità di una variabile aleatoria discreta e contiene una costante $k$. Quale condizione la determina?',
    options: [
      tex`$\sum_x x\,P(X = x) = 1$`,
      tex`$\sum_x P(X = x) = 1$`,
      'Le probabilità sono tutte uguali.',
      tex`$P(X = 0) = 0$`,
    ],
    correct: 1,
    why: [
      'Questa somma è il valore atteso, che può valere qualunque numero.',
      'Uno dei valori deve accadere: le probabilità di tutti i valori possibili sommano a 1. Devono anche essere non negative.',
      'Succede solo nella distribuzione uniforme: nessuno dice che lo sia.',
      'Il valore 0 ha la probabilità scritta nella tabella, come gli altri.',
    ],
  },
  present: ({ contesto, dati: { p, k, manca, pesi, da, min, max }, altri }, v) => {
    const c = CONTEGGI[contesto]!;
    const x = p.map((_, i) => i);
    const cell = (i: number) => (pesi ? (pesi[i] === 1 ? 'k' : `${pesi[i]}k`) : i === manca! - 1 ? 'k' : it(p[i]!));
    const sum = (keep: (i: number) => boolean) => p.filter((_, i) => keep(i)).map(num).join(' + ');
    const moment2 = altri!.momento2 as number;
    const others = p.filter((_, i) => i !== manca! - 1);
    return {
      text: `Sia $X$ ${c.x}. La sua distribuzione è:

| x | ${x.join(' | ')} |
|---|${x.map(() => '---').join('|')}|
| P(X = x) | ${x.map(cell).join(' | ')} |

dove $k$ è una costante da determinare.

${PROBABILITIES}`,
      fields: [
        { id: 'k', label: 'Il valore di $k$', errors: {
          somma_altre: 'Questa è la somma delle altre probabilità: k è ciò che manca per arrivare a 1.',
          un_valore: 'Hai diviso 1 per il numero dei valori: contano i coefficienti di k, non quanti sono i valori.',
          somma_pesi: 'Questa è la somma dei coefficienti: k è 1 diviso questa somma.' } },
        { id: 'ge', label: tex`$P(X \ge ${da})$`, errors: {
          stretta: `Hai calcolato P(X > ${da}): «maggiore o uguale» comprende anche ${da}.`,
          complementare: `Questa è P(X < ${da}), la probabilità dell'evento contrario.` } },
        { id: 'fra', label: tex`$P(${min} \le X \le ${max})$`, errors: {
          stretta: 'Hai lasciato fuori gli estremi: con ≤ sono compresi.',
          solo_massimo: `Questa è P(X ≤ ${max}): va tolta la probabilità dei valori minori di ${min}.` } },
        { id: 'media', label: 'Il valore atteso $E(X)$', errors: { media_semplice: 'Hai fatto la media dei valori: ciascuno va pesato con la sua probabilità.' } },
        { id: 'var', label: tex`La varianza $\mathrm{Var}(X)$`, errors: {
          momento: 'Questo è E(X²): va tolto il quadrato del valore atteso.',
          senza_quadrato: 'Hai tolto E(X) invece del suo quadrato.',
          dev: 'Questa è la deviazione standard, la radice della varianza.' } },
        { id: 'dev', label: 'La deviazione standard di $X$', errors: {
          varianza: 'Questa è la varianza: manca la radice quadrata.',
          momento: 'Hai fatto la radice di E(X²), senza togliere il quadrato del valore atteso.' } },
        { id: 'due', label: `La probabilità che in ${c.two} indipendenti $X$ valga $0$ tutte e due le volte`, errors: {
          somma: 'Hai sommato: per eventi indipendenti che accadono tutti e due le probabilità si moltiplicano.',
          una: 'Questa è la probabilità per una volta sola.' } },
      ],
      steps: [
        pesi
          ? tex`Le probabilità sommano a 1: $${pesi.reduce((a, b) => a + b, 0)}\,k = 1$, quindi $k ${eq(k)}$. Le probabilità sono, nell'ordine, $${p.map(num).join(',\\ ')}$.`
          : tex`Le probabilità sommano a 1: $$k = 1 - (${others.map(num).join(' + ')}) = ${num(k)}$$`,
        tex`$$P(X \ge ${da}) = ${sum((i) => i >= da)} ${eq(v('ge'))}$$ $$P(${min} \le X \le ${max}) = ${sum((i) => i >= min && i <= max)} ${eq(v('fra'))}$$`,
        tex`Valore atteso: ogni valore per la sua probabilità. $$E(X) = ${p.map((q, i) => tex`${i}\cdot ${num(q)}`).join(' + ')} ${eq(v('media'))}$$`,
        tex`Varianza: $E(X^2) = \sum_x x^2 P(X = x) ${eq(moment2)}$, quindi $$\mathrm{Var}(X) = E(X^2) - [E(X)]^2 = ${ap(moment2)} - ${ap(v('media'))}^2 ${eq(v('var'))}$$ e la deviazione standard è $\sqrt{${ap(v('var'))}} ${eq(v('dev'))}$.`,
        tex`Indipendenza: le due probabilità si moltiplicano. $$P(X_1 = 0,\ X_2 = 0) = ${num(p[0]!)}^2 ${eq(v('due'))}$$`,
      ],
      r: [
        [`x <- 0:${p.length - 1}`],
        ...(pesi ? [[`w <- c(${pesi.join(', ')})`], ['k <- 1 / sum(w); k', 'k'], ['p <- k * w']] as RLine[]
          : [[`k <- 1 - sum(c(${others.join(', ')})); k`, 'k'], [`p <- c(${p.map((q, i) => (i === manca! - 1 ? 'k' : q)).join(', ')})`]] as RLine[]),
        [`sum(p[x >= ${da}])`, 'ge'], [`sum(p[x >= ${min} & x <= ${max}])`, 'fra'], ['EX <- sum(x * p); EX', 'media'],
        ['VarX <- sum(x^2 * p) - EX^2; VarX', 'var'], ['sqrt(VarX)', 'dev'], ['p[1]^2', 'due'],
      ],
    };
  },
};

// ---- eventi su un conteggio ----

type Tail = 'esatti' | 'almeno' | 'piu' | 'massimo' | 'meno';
const PEOPLE = /^(utenti|studenti|pazienti)/;
type Noun = readonly [one: string, many: string];

const WORDS: Record<Tail, string> = { esatti: 'esattamente', almeno: 'almeno', piu: 'più di', massimo: 'al massimo', meno: 'meno di' };
const said = (tail: Tail, k: number, [one, many]: Noun): string => `${WORDS[tail]} ${k} ${k === 1 ? one : many}`;
const SIGN: Record<Tail, string> = { esatti: '=', almeno: String.raw`\ge`, piu: '>', massimo: String.raw`\le`, meno: '<' };
const PLAIN: Record<Tail, string> = { esatti: '=', almeno: '≥', piu: '>', massimo: '≤', meno: '<' };

function tailErrors(tail: Tail, k: number): Record<string, string> {
  const other: Record<Exclude<Tail, 'esatti'>, [Tail, string]> = {
    almeno: ['piu', `«almeno ${k}» comprende ${k}. In R è 1 − P(X ≤ ${k - 1}), non 1 − P(X ≤ ${k}).`],
    piu: ['almeno', `«più di ${k}» non comprende ${k}. In R è 1 − P(X ≤ ${k}).`],
    massimo: ['meno', `«al massimo ${k}» comprende ${k}: la ripartizione va calcolata in ${k}, non in ${k - 1}.`],
    meno: ['massimo', `«meno di ${k}» non comprende ${k}: la ripartizione va calcolata in ${k - 1}.`],
  };
  const against: Record<Tail, string> = { esatti: '', almeno: `P(X < ${k})`, piu: `P(X ≤ ${k})`, massimo: `P(X > ${k})`, meno: `P(X ≥ ${k})` };
  return {
    cumulata: `Questa è P(X ≤ ${k}): «esattamente ${k}» chiede un valore solo (in R la funzione che comincia per d, non per p).`,
    ...(tail === 'esatti' ? {} : { estremo: `Hai calcolato P(X ${PLAIN[other[tail][0]]} ${k}): ${other[tail][1]}` }),
    complementare: `Hai calcolato ${against[tail]}, l'evento contrario: è la coda sbagliata.`,
    solo_k: `Questa è P(X = ${k}): mancano gli altri valori.`,
  };
}

/** L'ultimo valore compreso nella ripartizione che serve. */
const upTo = (tail: Tail, k: number): number => (tail === 'almeno' || tail === 'meno' ? k - 1 : k);
/** Dalla domanda alla ripartizione: ` = 1 - P(X \le 3)`; vuoto se non cambia niente. */
const rewrite = (tail: Tail, k: number): string =>
  tail === 'almeno' || tail === 'piu' ? tex` = 1 - P(X \le ${upTo(tail, k)})` : tail === 'meno' ? tex` = P(X \le ${k - 1})` : '';
const inR = (tail: Tail, k: number, name: string, args: string): string =>
  tail === 'esatti' ? `d${name}(${k}, ${args})` : tail === 'almeno' || tail === 'piu' ? `1 - p${name}(${upTo(tail, k)}, ${args})` : `p${name}(${upTo(tail, k)}, ${args})`;

// ---- Binomiale ----

const PROVE: Record<string, { text(n: number, p: string): string; noun: Noun }> = {
  consegne: { text: (n, p) => `In una sessione d'esame arrivano ${n} consegne, indipendenti fra loro. Ciascuna ha un errore di caricamento con probabilità ${p}.`, noun: ['consegna con errore', 'consegne con errore'] },
  premium: { text: (n, p) => `Si scelgono a caso ${n} utenti di una piattaforma, indipendenti fra loro. Ciascuno ha l'abbonamento premium con probabilità ${p}.`, noun: ['utente premium', 'utenti premium'] },
  quiz: { text: (n, p) => `Un quiz ha ${n} domande con ${p === '0,25' ? 4 : 5} risposte ciascuna, di cui una sola giusta. Uno studente risponde a tutte a caso: ogni volta indovina con probabilità ${p}.`, noun: ['risposta giusta', 'risposte giuste'] },
  semi: { text: (n, p) => `Un vivaio pianta ${n} semi. Ciascuno germoglia con probabilità ${p}, indipendentemente dagli altri.`, noun: ['seme germogliato', 'semi germogliati'] },
  difetti: { text: (n, p) => `Da una produzione molto grande si prendono a caso ${n} pezzi. Ciascuno è difettoso con probabilità ${p}, indipendentemente dagli altri.`, noun: ['pezzo difettoso', 'pezzi difettosi'] },
  chiamate: { text: (n, p) => `Un operatore fa ${n} telefonate, indipendenti fra loro. Ciascuna si chiude con una vendita con probabilità ${p}.`, noun: ['vendita', 'vendite'] },
  tiri: { text: (n, p) => `Una giocatrice di pallacanestro tira ${n} tiri liberi. Ne segna ciascuno con probabilità ${p}, indipendentemente dagli altri.`, noun: ['canestro', 'canestri'] },
};

const exact = (name: string): string => `Questo è il valore dell'approssimazione ${name}: qui la distribuzione è Binomiale, e il conto esatto si fa con dbinom e pbinom.`;
const APPROXIMATIONS = { poisson: exact('di Poisson, con λ = np'), normale: exact('Normale, con la correzione di continuità') };

export const binomiale: StatExercise<{ n: number; p: number; k1: number; tipo: Tail; k2: number }> = {
  id: 'conteggio-prove', title: 'Quanti casi su un numero fissato di prove', chapter: 2, study: ['2.11'], source: exam('06 Luglio', 2),
  added: { 0: 'il valore atteso è una domanda aggiunta', 1: 'il valore atteso e P(X = 8) sono domande aggiunte' },
  law: {
    question: 'Si ripete $n$ volte la stessa prova, ogni volta con la stessa probabilità $p$ di successo e in modo indipendente. Quale distribuzione ha il numero $X$ di successi?',
    options: ['Poisson di parametro $np$', 'Normale di media $np$', 'Binomiale di parametri $n$ e $p$', 'Uniforme sui valori da $0$ a $n$'],
    correct: 2,
    why: [
      'La Poisson conta eventi in un tempo o in uno spazio, senza un massimo. Approssima la Binomiale solo con $n$ grande e $p$ piccola; qui le prove sono poche e il calcolo esatto è immediato.',
      'La Normale è continua: qui $X$ è un conteggio. L\'approssimazione vale per $np$ e $n(1-p)$ grandi.',
      'Numero di prove fissato, prove indipendenti, stessa probabilità: sono le tre condizioni della Binomiale.',
      'Nella Binomiale i valori non hanno tutti la stessa probabilità: dipende da quante sequenze danno $k$ successi e da $p$.',
    ],
  },
  present: ({ contesto, dati: { n, p, k1, tipo, k2 } }, v) => {
    const c = PROVE[contesto]!;
    const q = Number((1 - p).toPrecision(12));
    return {
      text: `${c.text(n, it(p))}

Sia $X$ il numero di ${c.noun[1]}. Individua la distribuzione di $X$ e calcola i valori **esatti**, senza approssimazioni con altre distribuzioni.

${PROBABILITIES}`,
      fields: [
        { id: 'media', label: `Il valore atteso di $X$`, names: [c.noun[1], c.noun[0], c.noun[1].split(' ')[0]!, ...(PEOPLE.test(c.noun[1]) ? ['persone'] : [])], errors: { varianza: 'Questa è la varianza, np(1 − p): il valore atteso è np.' } },
        { id: 'esatti', label: tex`$P(X = ${k1})$: ${said('esatti', k1, c.noun)}`, errors: {
          ...tailErrors('esatti', k1),
          senza_coefficiente: 'Manca il coefficiente binomiale: così hai la probabilità di una sola sequenza, non di tutte quelle con lo stesso numero di successi.',
          scambio: 'Hai scambiato p e 1 − p: p è la probabilità del caso che conti.', ...APPROXIMATIONS } },
        { id: 'coda', label: tex`$P(X ${SIGN[tipo]} ${k2})$: ${said(tipo, k2, c.noun)}`, errors: { ...tailErrors(tipo, k2), ...APPROXIMATIONS } },
      ],
      steps: [
        tex`$X \sim \mathrm{Bin}(${n},\ ${num(p)})$: le prove sono ${n}, indipendenti e con la stessa probabilità. Valore atteso: $$E(X) = np = ${n}\cdot ${num(p)} ${eq(v('media'))}$$`,
        tex`$$P(X = ${k1}) = \binom{${n}}{${k1}}\,${num(p)}^{${k1}}\cdot ${num(q)}^{${n - k1}} ${eq(v('esatti'))}$$`,
        tex`«${said(tipo, k2, c.noun)}» $$P(X ${SIGN[tipo]} ${k2})${rewrite(tipo, k2)} ${eq(v('coda'))}$$ In R ${'`pbinom(k, n, p)`'} dà $P(X \le k)$: il valore da passare è $${upTo(tipo, k2)}$.`,
      ],
      r: [[`n <- ${n}; p <- ${p}`], ['n * p', 'media'], [inR('esatti', k1, 'binom', 'n, p'), 'esatti'], [inR(tipo, k2, 'binom', 'n, p'), 'coda']],
    };
  },
};

// ---- Poisson ----

/** `unit`: l'intervallo a cui si riferisce la media; `spans`: gli altri intervalli, per ampiezza. */
interface Flow { text(rate: string): string; noun: Noun; unit: string; spans: Record<string, string> }
const HOURS = { 0.25: 'in un quarto d\'ora', 0.5: 'in mezz\'ora', 1.5: 'in un\'ora e mezza', 2: 'in due ore', 3: 'in tre ore' };

const FLUSSI: Record<string, Flow> = {
  messaggi: { text: (r) => `Durante gli esami il gruppo Telegram di una biblioteca riceve in media ${r} richieste ogni ora.`, noun: ['richiesta', 'richieste'], unit: 'in un\'ora', spans: HOURS },
  tutorato: { text: (r) => `Allo sportello di tutorato si presentano in media ${r} studenti ogni ora.`, noun: ['studente', 'studenti'], unit: 'in un\'ora', spans: HOURS },
  pronto: { text: (r) => `A un pronto soccorso arrivano in media ${r} pazienti ogni ora.`, noun: ['paziente', 'pazienti'], unit: 'in un\'ora', spans: HOURS },
  server: { text: (r) => `Un server registra in media ${r} accessi falliti ogni ora.`, noun: ['accesso fallito', 'accessi falliti'], unit: 'in un\'ora', spans: HOURS },
  refusi: { text: (r) => `In una bozza di stampa ci sono in media ${r} refusi per pagina.`, noun: ['refuso', 'refusi'], unit: 'in una pagina', spans: { 2: 'in due pagine', 3: 'in tre pagine', 4: 'in quattro pagine' } },
  buche: { text: (r) => `Su una strada provinciale si contano in media ${r} buche per chilometro.`, noun: ['buca', 'buche'], unit: 'in un chilometro', spans: { 2: 'in due chilometri', 3: 'in tre chilometri', 4: 'in quattro chilometri' } },
};

export const poisson: StatExercise<{ tasso: number; volte: number; tipo1: Tail; k1: number; tipo2: Tail; k2: number }> = {
  id: 'conteggio-tempo', title: 'Quanti eventi in un intervallo', chapter: 2, study: ['2.12'], source: exam('25 Giugno', 2),
  law: {
    question: 'Gli eventi accadono uno alla volta, indipendenti, con un ritmo medio costante. Quale distribuzione ha il numero $X$ di eventi in un intervallo?',
    options: [
      'Poisson, con $\\lambda$ uguale alla media di eventi in **quell\'**intervallo',
      'Binomiale, con $n$ uguale alla media di eventi',
      'Esponenziale, con tasso uguale alla media di eventi',
      'Poisson, con lo stesso $\\lambda$ per ogni intervallo, lungo o corto',
    ],
    correct: 0,
    why: [
      'Conteggio senza un massimo, ritmo costante, eventi indipendenti: è la Poisson. Se l\'intervallo cambia, $\\lambda$ cambia in proporzione.',
      'La Binomiale vuole un numero fissato di prove: qui non c\'è, si conosce solo una media.',
      'L\'Esponenziale descrive il **tempo di attesa** fra un evento e il successivo, che è continuo; qui si contano gli eventi.',
      'In un intervallo doppio ci si aspetta il doppio degli eventi: $\\lambda$ va riscalato.',
    ],
  },
  present: ({ contesto, dati: { tasso, volte, tipo1, k1, tipo2, k2 } }, v) => {
    const c = FLUSSI[contesto]!;
    const span = c.spans[String(volte)]!;
    const l1 = v('lambda');
    const field = (id: string, tail: Tail, k: number, where: string, more = {}): Field =>
      ({ id, label: tex`$P(X ${SIGN[tail]} ${k})$ **${where}**: ${said(tail, k, c.noun)}`, errors: { ...tailErrors(tail, k), ...more } });
    const step = (tail: Tail, k: number, where: string, lambda: number, id: string) => (tail === 'esatti'
      ? tex`${where[0]!.toUpperCase() + where.slice(1)}, con $\lambda = ${num(lambda)}$: $$P(X = ${k}) = \frac{${num(lambda)}^{${k}}}{${k}!}\,e^{-${num(lambda)}} ${eq(v(id))}$$`
      : tex`${where[0]!.toUpperCase() + where.slice(1)}, con $\lambda = ${num(lambda)}$: $$P(X ${SIGN[tail]} ${k})${rewrite(tail, k)} ${eq(v(id))}$$ In R ${'`ppois(k, lambda)`'} dà $P(X \le k)$: il valore da passare è $${upTo(tail, k)}$.`);
    return {
      text: `${c.text(it(tasso))} Gli eventi sono indipendenti e il ritmo è costante.

Individua una distribuzione adatta al numero $X$ di ${c.noun[1]} e rispondi. Attenzione: le domande riguardano intervalli diversi.

${PROBABILITIES}`,
      fields: [
        { id: 'lambda', label: tex`Il parametro $\lambda$ per il conteggio **${span}**`, names: [c.noun[1], c.noun[0], c.noun[1].split(' ')[0]!, ...(PEOPLE.test(c.noun[1]) ? ['persone'] : [])], errors: {
          non_riscalato: 'Questa è la media per l\'intervallo del testo: va riscalata a quello della domanda.',
          rovescio: 'Hai riscalato al contrario: in un intervallo più lungo ci si aspettano più eventi, in uno più corto meno.' } },
        field('prima', tipo1, k1, span, { non_riscalato: 'Non hai riscalato λ: hai usato la media per l\'intervallo del testo.' }),
        field('seconda', tipo2, k2, c.unit),
      ],
      steps: [
        tex`Il numero di eventi in un intervallo, con ritmo costante e indipendenza, è una **Poisson**. La media è $${num(tasso)}$ ${c.unit}; ${span} diventa $$\lambda = ${num(tasso)}\cdot ${num(volte)} ${eq(l1)}$$`,
        step(tipo1, k1, span, l1, 'prima'),
        step(tipo2, k2, c.unit, tasso, 'seconda'),
      ],
      r: [[`lambda <- ${tasso} * ${volte}; lambda`, 'lambda'], [inR(tipo1, k1, 'pois', 'lambda'), 'prima'], [inR(tipo2, k2, 'pois', String(tasso)), 'seconda']],
    };
  },
};
