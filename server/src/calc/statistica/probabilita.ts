/** Probabilità condizionata, probabilità totale e Bayes (primo e secondo punto dell'Esercizio 2). */
import { ap, capital, eq, exam, num, PROBABILITIES, tex, the, type RLine, type StatExercise } from './lib.ts';

/** `of`: «dei clienti»; `one`: «un cliente». */
interface Pair { intro: string; of: string; one: string; a: string; b: string }

const COPPIE: Record<string, Pair> = {
  bar: { intro: 'Un bar studia che cosa ordinano i clienti.', of: 'dei clienti', one: 'un cliente', a: 'compra un dolcetto', b: 'prende un caffè' },
  palestra: { intro: 'Una palestra guarda quali attività scelgono gli iscritti.', of: 'degli iscritti', one: 'un iscritto', a: 'usa la sala pesi', b: 'frequenta un corso di nuoto' },
  libreria: { intro: 'Una libreria analizza gli acquisti fatti con la tessera.', of: 'dei clienti', one: 'un cliente', a: 'compra narrativa', b: 'compra saggistica' },
  turisti: { intro: 'Un ufficio turistico intervista chi visita la città.', of: 'dei turisti', one: 'un turista', a: 'visita il duomo', b: 'visita il mercato storico' },
  servizi: { intro: 'Un\'indagine riguarda due servizi di streaming, Alfa e Beta.', of: 'degli intervistati', one: 'un intervistato', a: 'è abbonato ad Alfa', b: 'è abbonato a Beta' },
  corso: { intro: 'Un docente confronta frequenza e uso del materiale in rete.', of: 'degli studenti', one: 'uno studente', a: 'frequenta le lezioni', b: 'scarica le dispense' },
};

export const congiunta: StatExercise<{ a: number; ba: number; nessuno: number }> = {
  id: 'tabella-congiunta', title: 'Due abitudini degli stessi clienti', chapter: 2, study: ['2.3', '2.1', '2.2'], source: exam('05 Febbraio', 2),
  law: {
    question: 'Conosci $P(A)$, $P(B \\mid A)$ e la probabilità che non accada né $A$ né $B$. Da dove si parte per trovare la probabilità che accadano tutti e due?',
    options: [
      tex`$P(A \cap B) = P(A)\cdot P(B)$`,
      tex`$P(A \cap B) = P(B \mid A)$`,
      tex`$P(A \cap B) = P(A) + P(B)$`,
      tex`$P(A \cap B) = P(B \mid A)\cdot P(A)$`,
    ],
    correct: 3,
    why: [
      'Vale solo se i due eventi sono indipendenti, e qui nessuno lo garantisce. Inoltre $P(B)$ non è fra i dati.',
      'La condizionata è una quota di chi ha già $A$; l\'intersezione è una quota di tutti. Va moltiplicata per $P(A)$.',
      'La somma riguarda l\'unione, e solo per eventi incompatibili.',
      'È la regola della catena. Trovata l\'intersezione si completa la tabella a doppia entrata, e da lì si leggono tutte le condizionate.',
    ],
  },
  present: ({ contesto, dati: { a, ba, nessuno } }, v) => {
    const c = COPPIE[contesto]!;
    const [ab, b] = [v('ab'), v('b')];
    const onlyA = Number((a - ab).toPrecision(12));
    return {
      text: `${c.intro} Risulta che:

- ${the(a)} ${c.of} ${c.a};
- fra chi ${c.a}, ${the(ba)} ${c.b};
- ${the(nessuno)} ${c.of} non ${c.a} e non ${c.b}.

Si sceglie a caso ${c.one}. Eventi: $A$ = «${c.a}», $B$ = «${c.b}».

${PROBABILITIES}`,
      fields: [
        { id: 'ab', label: tex`$P(A \cap B)$: ${c.a} ${/^[eè]/.test(c.b) ? 'ed' : 'e'} ${c.b}`, errors: {
          condizionata: 'Questa è P(B|A), la quota fra chi ha già A: per l\'intersezione va moltiplicata per P(A).',
          divisa: 'Hai diviso per P(A): dalla condizionata all\'intersezione si moltiplica.' } },
        { id: 'b', label: tex`$P(B)$: ${c.b}`, errors: {
          senza_nessuno: 'Hai tolto da 1 solo chi ha A senza B: va tolto anche chi non ha né A né B.',
          unione: 'Questa è P(A ∪ B): comprende anche chi ha A senza B.',
          solo_insieme: 'Questa è P(A ∩ B): manca chi ha B senza A.' } },
        { id: 'a_dato_b', label: tex`$P(A \mid B)$: ${c.a}, sapendo che ${c.b}`, errors: {
          inversa: 'Questa è P(B|A), non P(A|B): la condizione è l\'evento dopo la barra, e va al denominatore.',
          congiunta: 'Questa è l\'intersezione: va divisa per P(B).',
          indipendenti: 'Questa è P(A): sapere che è accaduto B cambia la probabilità, i due eventi non sono indipendenti.' } },
        { id: 'nb_dato_na', label: tex`$P(B' \mid A')$: non ${c.b}, sapendo che non ${c.a}`, errors: {
          congiunta: 'Questa è P(A\' ∩ B\'): va divisa per P(A\').',
          altra_condizione: 'Questa è P(B\'|A), 1 meno P(B|A): qui la condizione è che A non sia accaduto.',
          inversa: 'Hai diviso per P(B\'): la condizione è A\', quindi il denominatore è P(A\').' } },
      ],
      steps: [
        tex`Regola della catena: $$P(A \cap B) = P(B \mid A)\,P(A) = ${num(ba)}\cdot ${num(a)} ${eq(ab)}$$`,
        tex`Chi ha $A$ ma non $B$: $P(A \cap B') = ${num(a)} - ${num(ab)} = ${num(onlyA)}$. Non ha $B$ chi sta in questo gruppo oppure non ha né $A$ né $B$: $$P(B) = 1 - (${num(onlyA)} + ${num(nessuno)}) ${eq(b)}$$`,
        tex`Condizionata: $$P(A \mid B) = \frac{P(A \cap B)}{P(B)} = \frac{${num(ab)}}{${num(b)}} ${eq(v('a_dato_b'))}$$ Non è $P(B \mid A) = ${num(ba)}$: là la condizione è $A$.`,
        tex`Sui complementari: $$P(B' \mid A') = \frac{P(A' \cap B')}{P(A')} = \frac{${num(nessuno)}}{1 - ${num(a)}} ${eq(v('nb_dato_na'))}$$`,
      ],
      r: [
        [`pA <- ${a}; pB_A <- ${ba}; pNessuno <- ${nessuno}`],
        ['pAB <- pB_A * pA; pAB', 'ab'], ['pB <- 1 - (pA - pAB) - pNessuno; pB', 'b'], ['pAB / pB', 'a_dato_b'], ['pNessuno / (1 - pA)', 'nb_dato_na'],
      ],
    };
  },
};

interface Binary { intro: string; of: string; one: string; a: string; na: string; b: string; nb: string }

const DUE_VIE: Record<string, Binary> = {
  lezioni: { intro: 'Si studiano le abitudini di un gruppo di studenti.', of: 'degli studenti', one: 'uno studente', a: 'segue regolarmente le lezioni', na: 'non segue regolarmente le lezioni', b: 'supera l\'esame al primo appello', nb: 'non supera l\'esame al primo appello' },
  prenotazioni: { intro: 'Una biblioteca raccoglie le prenotazioni delle aule studio.', of: 'delle prenotazioni', one: 'una prenotazione', a: 'riguarda un posto singolo', na: 'riguarda un tavolo di gruppo', b: 'viene annullata', nb: 'non viene annullata' },
  consegne: { intro: 'Una piattaforma riceve le esercitazioni degli studenti.', of: 'delle consegne', one: 'una consegna', a: 'arriva da un computer', na: 'arriva da uno smartphone', b: 'ha un errore di caricamento', nb: 'non ha errori di caricamento' },
  film: { intro: 'Un servizio di streaming osserva i suoi utenti per una settimana.', of: 'degli utenti', one: 'un utente', a: 'ha l\'abbonamento premium', na: 'non ha l\'abbonamento premium', b: 'guarda almeno un film', nb: 'non guarda nessun film' },
  posta: { intro: 'Si controlla il filtro antispam di una casella di posta.', of: 'dei messaggi', one: 'un messaggio', a: 'è pubblicità indesiderata', na: 'è un messaggio regolare', b: 'viene bloccato dal filtro', nb: 'non viene bloccato dal filtro' },
  fornitori: { intro: 'Un\'officina compra lo stesso pezzo da due fornitori.', of: 'dei pezzi', one: 'un pezzo', a: 'viene dal fornitore Alfa', na: 'viene dal fornitore Beta', b: 'è difettoso', nb: 'non è difettoso' },
  treni: { intro: 'Si analizza la puntualità dei treni di una linea.', of: 'dei treni', one: 'un treno', a: 'viaggia con la pioggia', na: 'viaggia con tempo asciutto', b: 'arriva in ritardo', nb: 'arriva in orario' },
  diagnosi: { intro: 'Un test rapido viene provato su un gruppo di pazienti.', of: 'dei pazienti', one: 'un paziente', a: 'ha l\'infezione', na: 'non ha l\'infezione', b: 'risulta positivo al test', nb: 'risulta negativo al test' },
};

const BAYES_ERRORS = {
  inversa: 'Hai scambiato la condizione: questa è la probabilità dell\'esito sapendo la causa, non della causa sapendo l\'esito. Serve Bayes.',
  congiunta: 'Questo è solo il numeratore, la probabilità che accadano insieme: va diviso per la probabilità dell\'evento osservato.',
  altro_evento: 'Hai usato l\'evento sbagliato: si sa che B non è accaduto, quindi al posto di P(B|·) e P(B) vanno i complementari.',
  denominatore: 'Il numeratore va bene, il denominatore no: l\'evento osservato è B\', quindi si divide per 1 − P(B).',
  a_priori: 'Questa è la probabilità della causa prima di sapere l\'esito.',
};

export const bayesDue: StatExercise<{ a: number; b: number; bn: number; chiede: 'AB' | 'AnB' | 'nAnB' }> = {
  id: 'bayes-due-vie', title: 'Dall\'esito alla causa: due gruppi', chapter: 2, study: ['2.2', '2.1'], source: exam('10 Aprile', 2),
  law: {
    question: 'La popolazione è divisa in due gruppi, $A$ e $A\'$. Conosci la probabilità dell\'esito in ciascun gruppo; vuoi quella di un gruppo, sapendo l\'esito. Che cosa serve?',
    options: [
      'La probabilità totale per l\'esito, poi il teorema di Bayes.',
      'Basta la probabilità dell\'esito nel gruppo, che è già fra i dati.',
      'Il prodotto della probabilità del gruppo per quella dell\'esito, come per eventi indipendenti.',
      'La media delle due probabilità dell\'esito, poi il complementare.',
    ],
    correct: 0,
    why: [
      'La probabilità totale pesa i due gruppi e dà il denominatore; Bayes rovescia la condizione, dall\'esito al gruppo.',
      'Quella è la probabilità dell\'esito sapendo il gruppo. Qui la condizione è l\'esito: le due probabilità in genere sono diverse.',
      'L\'esito dipende dal gruppo, altrimenti i due dati sarebbero uguali: gli eventi non sono indipendenti.',
      'I gruppi non hanno lo stesso peso: la media semplice vale solo se sono grandi uguali.',
    ],
  },
  present: ({ contesto, dati: { a, b, bn, chiede } }, v) => {
    const c = DUE_VIE[contesto]!;
    const pb = v('pb');
    const [cause, causeText, weight, given] = chiede === 'nAnB' ? ['A\'', c.na, 1 - a, bn] as const : ['A', c.a, a, b] as const;
    const seen = chiede === 'AB';
    const short = (x: number) => Number(x.toPrecision(12));
    const [lik, total] = seen ? [given, pb] : [short(1 - given), short(1 - pb)];
    const event = seen ? 'B' : 'B\'';
    const w = short(weight);
    const rPrior = chiede === 'nAnB' ? '(1 - pA)' : 'pA';
    const rGiven = chiede === 'nAnB' ? 'pB_nA' : 'pB_A';
    return {
      text: `${c.intro} ${capital(the(a))} ${c.of} ${c.a}, il resto no. Se ${c.one} ${c.a}, ${c.b} con probabilità ${String(b).replace('.', ',')}; se ${c.na}, con probabilità ${String(bn).replace('.', ',')}.

Si sceglie a caso ${c.one}. Eventi: $A$ = «${c.a}», $B$ = «${c.b}».

${PROBABILITIES}`,
      fields: [
        { id: 'pb', label: tex`$P(B)$: ${c.b}`, errors: {
          pesi_scambiati: 'Hai scambiato i pesi: P(B|A) va moltiplicata per P(A), P(B|A\') per P(A\').',
          media: 'Hai fatto la media semplice: i due gruppi non hanno lo stesso peso.',
          complementare: 'Questa è P(B\'), la probabilità che B non accada.' } },
        { id: 'bayes', label: tex`$P(${cause} \mid ${event})$: ${causeText}, sapendo che ${seen ? c.b : c.nb}`, errors: {
          ...BAYES_ERRORS, altra_causa: 'Questa è la probabilità dell\'altro gruppo, con la stessa condizione: le due sommano a 1.' } },
      ],
      steps: [
        tex`Probabilità totale: i due gruppi, ciascuno con il suo peso. $$P(B) = P(B \mid A)\,P(A) + P(B \mid A')\,P(A') = ${num(b)}\cdot ${num(a)} + ${num(bn)}\cdot ${num(short(1 - a))} ${eq(pb)}$$`,
        ...(seen ? [] : [tex`Si sa che $B$ **non** è accaduto, quindi servono i complementari: $P(B' \mid ${cause}) = 1 - ${num(given)} = ${num(lik)}$ e $P(B') = 1 - ${num(pb)} = ${num(total)}$.`]),
        tex`Teorema di Bayes: $$P(${cause} \mid ${event}) = \frac{P(${event} \mid ${cause})\,P(${cause})}{P(${event})} = \frac{${num(lik)}\cdot ${num(w)}}{${num(total)}} ${eq(v('bayes'))}$$`,
        tex`Lettura: prima di sapere l'esito la probabilità di «${causeText}» era $${num(w)}$, dopo è $${ap(v('bayes'))}$. Non va confusa con $P(${event} \mid ${cause}) = ${num(lik)}$.`,
      ],
      r: [
        [`pA <- ${a}; pB_A <- ${b}; pB_nA <- ${bn}`],
        ['pB <- pB_A * pA + pB_nA * (1 - pA); pB', 'pb'],
        [seen ? `${rGiven} * ${rPrior} / pB` : `(1 - ${rGiven}) * ${rPrior} / (1 - pB)`, 'bayes'],
      ],
    };
  },
};

interface Ternary { intro: string; of: string; one: string; causes: [string, string, string]; b: string; nb: string }

const TRE_VIE: Record<string, Ternary> = {
  preparazione: { intro: 'Per preparare un esame ogni studente sceglie un solo metodo.', of: 'degli studenti', one: 'uno studente', causes: ['segue le lezioni di recupero', 'studia per conto suo', 'si affida a un tutor'], b: 'supera l\'esame', nb: 'non supera l\'esame' },
  linee: { intro: 'Una fabbrica produce lo stesso pezzo su tre linee.', of: 'dei pezzi', one: 'un pezzo', causes: ['esce dalla linea 1', 'esce dalla linea 2', 'esce dalla linea 3'], b: 'è difettoso', nb: 'non è difettoso' },
  corrieri: { intro: 'Un negozio in rete affida ogni pacco a uno di tre corrieri.', of: 'dei pacchi', one: 'un pacco', causes: ['viaggia con il corriere Rossi', 'viaggia con il corriere Verdi', 'viaggia con il corriere Bianchi'], b: 'arriva in ritardo', nb: 'arriva puntuale' },
  canali: { intro: 'Un sito di vendite registra da dove arriva ogni visitatore.', of: 'dei visitatori', one: 'un visitatore', causes: ['arriva da un motore di ricerca', 'arriva dai social', 'arriva dalla newsletter'], b: 'compra qualcosa', nb: 'non compra niente' },
  sedi: { intro: 'Una prova di lingua si tiene in tre sedi.', of: 'dei candidati', one: 'un candidato', causes: ['sostiene la prova a Palermo', 'sostiene la prova a Catania', 'sostiene la prova a Messina'], b: 'supera la prova', nb: 'non supera la prova' },
};

export const bayesTre: StatExercise<{ p: number[]; b: number[]; quale: number; evento: boolean }> = {
  id: 'bayes-tre-vie', title: 'Dall\'esito alla causa: tre gruppi', chapter: 2, study: ['2.2', '2.1'], source: exam('22 Gennaio', 2),
  law: {
    question: 'Tre gruppi $C_1, C_2, C_3$ coprono tutta la popolazione, senza sovrapporsi. Come si trova la probabilità dell\'esito $B$ per un elemento scelto a caso?',
    options: [
      tex`$P(B) = P(B \mid C_1) + P(B \mid C_2) + P(B \mid C_3)$`,
      tex`$P(B) = \dfrac{P(B \mid C_1) + P(B \mid C_2) + P(B \mid C_3)}{3}$`,
      tex`$P(B) = \sum_i P(B \mid C_i)\,P(C_i)$`,
      tex`$P(B) = P(B \mid C_1)\cdot P(B \mid C_2)\cdot P(B \mid C_3)$`,
    ],
    correct: 2,
    why: [
      'Sono quote di gruppi diversi: sommate senza pesi possono anche superare 1.',
      'La media semplice tratta i gruppi come se fossero grandi uguali.',
      'È la probabilità totale: ogni gruppo conta quanto è grande. Il risultato è poi il denominatore di Bayes.',
      'Il prodotto riguarda eventi indipendenti che accadono tutti insieme; un elemento sta invece in un gruppo solo.',
    ],
  },
  present: ({ contesto, dati: { p, b, quale, evento } }, v) => {
    const c = TRE_VIE[contesto]!;
    const short = (x: number) => Number(x.toPrecision(12));
    const pb = v('pb');
    const j = quale - 1;
    const lik = evento ? b[j]! : short(1 - b[j]!);
    const total = evento ? pb : short(1 - pb);
    const event = evento ? 'B' : 'B\'';
    return {
      text: `${c.intro} Si sa che:

${c.causes.map((cause, i) => `- ${the(p[i]!)} ${c.of} ${cause}; fra questi, la probabilità che accada $B$ è $${num(b[i]!)}$${i < 2 ? ';' : '.'}`).join('\n')}

L'evento $B$ è «${c.b}». Si sceglie a caso ${c.one}; $C_1$, $C_2$, $C_3$ sono i tre gruppi, nell'ordine.

${PROBABILITIES}`,
      fields: [
        { id: 'pb', label: tex`$P(B)$: ${c.b}`, errors: {
          somma: 'Hai sommato le tre probabilità senza moltiplicarle per il peso dei gruppi.',
          media: 'Hai fatto la media semplice: i tre gruppi non hanno lo stesso peso.',
          complementare: 'Questa è P(B\'), la probabilità che B non accada.' } },
        { id: 'bayes', label: tex`$P(C_${quale} \mid ${event})$: ${c.causes[j]}, sapendo che ${evento ? c.b : c.nb}`, errors: BAYES_ERRORS },
      ],
      steps: [
        tex`Probabilità totale: $$P(B) = \sum_i P(B \mid C_i)\,P(C_i) = ${b.map((x, i) => tex`${num(x)}\cdot ${num(p[i]!)}`).join(' + ')} ${eq(pb)}$$`,
        ...(evento ? [] : [tex`Si sa che $B$ **non** è accaduto: $P(B' \mid C_${quale}) = 1 - ${num(b[j]!)} = ${num(lik)}$ e $P(B') = 1 - ${num(pb)} = ${num(total)}$.`]),
        tex`Teorema di Bayes: $$P(C_${quale} \mid ${event}) = \frac{P(${event} \mid C_${quale})\,P(C_${quale})}{P(${event})} = \frac{${num(lik)}\cdot ${num(p[j]!)}}{${num(total)}} ${eq(v('bayes'))}$$`,
        tex`Lettura: il gruppo pesava $${num(p[j]!)}$ su tutti, e pesa $${ap(v('bayes'))}$ fra i casi in cui ${evento ? '$B$ è accaduto' : '$B$ non è accaduto'}. $P(${event} \mid C_${quale}) = ${num(lik)}$ risponde a un'altra domanda.`,
      ],
      r: [
        [`p <- c(${p.join(', ')}); b <- c(${b.join(', ')})`],
        ['pB <- sum(b * p); pB', 'pb'],
        [evento ? `b[${quale}] * p[${quale}] / pB` : `(1 - b[${quale}]) * p[${quale}] / (1 - pB)`, 'bayes'],
      ] satisfies RLine[],
    };
  },
};
