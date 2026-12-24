# Come si scrive un esercizio di calcolo di Fisica

Un esercizio è un `CalcExercise` (`shared/src/calc/types.ts`): gli stessi dati della nota al seme 0, dati nuovi con ogni altro seme. Un file per raccolta di esercizi (`elettrostatica.ts`, `gauss.ts`, …), ciascuno esporta il suo elenco; `index.ts` li unisce in `FISICA`.

## Modello

```ts
const piano: CalcExercise = {
  id: 'piano-carico',            // unico, non cambia più: è l'id dei tentativi salvati (`calc:piano-carico`)
  title: 'Campo di un grande piano carico',
  chapter: 3,                    // capitolo della sezione più centrale
  study: ['3.3'],                // "3.3" = capitolo 3, "## 3. …" della nota di teoria
  source: { note: 'Esercizi - Gauss, Condensatori e Dielettrici', section: 'Esercizio 4' },
  law: { question, options, correct: 3, why },   // un `why` per opzione, nello stesso ordine
  instance: instanceFrom({
    original: { sigma: 9 },                              // i dati della nota
    draw: (r) => ({ sigma: r.sign() * r.num(1, 40, 0.1) }),   // dati nuovi: min, max, passo
    sensible: ({ sigma }) => true,                       // facoltativo: scarta i dati poco fisici
    solve: ({ sigma }) => ({ text, parts, steps }),      // conti e testi, uguali per ogni seme
  }),
};
```

`instanceFrom` ripesca i dati finché sono sensati e nessun errore tipico cade vicino al valore giusto. Se non ci riesce in 5000 tentativi lancia un errore: allarga i vincoli.

## Regole

- **Traccia con parole tue**, stessi dati e stessa situazione della nota: le note riprendono un libro di testo.
- **Una sola risposta possibile.** Chiedi un modulo, oppure una componente dicendo l'asse e il verso positivo («positiva verso l'alto»). L'etichetta non deve far capire il segno.
- **Conti dai dati mostrati.** Nel testo si vedono tre cifre significative: scegli il passo di `r.num` in modo che bastino (con 3 cifre: 12,5 sì, 12,55 no), così non si calcola da un numero diverso da quello scritto.
- **Costanti** da `lib.ts`, e scritte in fondo alla traccia con `COSTANTI`. Quelle che servono e non ci sono vanno aggiunte lì.
- **Niente differenze quasi nulle.** Se un risultato è una somma di termini di segno opposto, metti `wellConditioned(...)` in `sensible`: il risultato dev'essere almeno 0,4 volte il termine più grande, altrimenti chi arrotonda i termini a tre cifre esce dalla tolleranza del 2%.
- **Approssimazioni lecite.** Se per certi dati una formula approssimata è valida (e magari il tuo `why` lo dice), deve dare un risultato accettato: scegli i dati in modo che disti meno del 2%, con margine. Per l'anello visto da lontano servono almeno 10 raggi: con 8 dista il 2,4%.
- **Grandezze che oscillano.** Chiedi l'ampiezza («valore massimo», non efficace) o il valore a un istante, mai una formula. L'istante si sceglie con `readablePhase(ωt)` in `sensible`, e fra gli errori tipici va la calcolatrice in gradi.
- **I passaggi mostrano il conto.** Per ogni risultato diverso da zero almeno una formula con i numeri, `simboli = conto = risultato`. Il test rifà quel conto con le cifre mostrate e pretende che sia accettato. Oltre alle quattro operazioni il test legge `\sqrt{…}`, `\ln(…)`, `e^{…}`, `\sin 60{,}0^\circ`, `\cos …^\circ`, `\sin(…)` e `\cos(…)` in radianti, e `\arcsin(…)`, che dà gradi: il risultato si scrive `qty(x, '°')`.
- **Dati ricavati da altri** (una forza, una tensione): passali da `round3` in `draw`, così il numero scritto è quello usato nei conti.
- **La legge non sempre allo stesso posto.** Varia `correct` da un esercizio all'altro: la pagina di solito mescola le opzioni, ma non quando una parla delle altre. Il test vuole tutti e quattro i posti, nessuno in più di metà degli esercizi.
- **I `why` non danno risposte.** Si leggono prima di fare i conti: se una spiegazione anticipa un risultato («nel metallo il campo è nullo»), va nei passaggi.
- **Valore nullo.** Scrivi `value: 0`, non `Math.cos(Math.PI / 2)`, e dai almeno un errore tipico diverso da zero: dà la scala per riconoscere come zero il residuo di un conto (un milionesimo di quel valore); tutto il resto è sbagliato.
- **Il risultato della nota si ricalcola, non si copia.** Se la nota sbaglia, voce in `content/fisica/ERRATA.md` e nel test il valore ricalcolato.

## Errori tipici (`wrong`)

Ogni voce è il valore a cui porta l'errore, nella stessa unità di `value`, e una frase che dice che cosa è successo. Prendili dagli «Errore comune» delle note e dalla Guida agli Archetipi.

- Calcolali dagli stessi dati, senza numeri fissi.
- **Cause coincidenti.** Per certi dati due errori danno lo stesso numero, o quasi. Elencali tutti e due, senza condizioni né ordine: il motore scrive un solo messaggio che nomina ogni causa compatibile con la risposta. Per questo ogni messaggio deve reggersi da solo, ed essere vero solo se l'errore è quello.
- Un messaggio deve essere vero per tutti i dati: «la carica più vicina» non esiste se le distanze sono uguali.
- Segno opposto e potenza di dieci sbagliata si riconoscono da soli. Per una componente aggiungi comunque `-value`, con la spiegazione del verso.
- **Errori dentro la tolleranza.** Se l'errore dista dal valore giusto quanto un arrotondamento, non può stare in `wrong`: mettilo in `caution`. La risposta resta accettata, con il messaggio accanto; scrivilo al condizionale («Se però questo è…»).
- `value: 0` in `wrong` riconosce solo lo zero scritto o il residuo di un conto, non un valore piccolo.
- Se per certi dati la formula sbagliata dà quasi il valore vero (l'anello visto da lontano), passa l'elenco da `distinct(value, [...])`, che toglie quelli indistinguibili. Usalo solo lì: di norma sono i dati a dover cambiare.

## Unità

Quelle di `shared/src/calc/units.ts`: `N/C`, `V/m`, `N·m²/C`, `µJ`, `keV`, `T`, `Wb`, `H`, `Ω·m`, `rad/s`, `°C`… Lo studente può rispondere in qualunque unità equivalente, anche con altri prefissi. Nell'esercizio separa sempre i prodotti con `·`: `Tm` si legge anche terametro, e `T·m/A` no. `unit: ''` è un numero puro: l'unità non si chiede. `°C` da solo è una temperatura (20 °C = 293 K); per una differenza di temperatura usa `K` e dillo nell'etichetta.

## Testi

Markdown con formule KaTeX `$…$`; `$$…$$` può stare in mezzo alla frase, `instanceFrom` lo mette su una riga sua. Usa `String.raw` (`tex`) quando ci sono `\`. Per i numeri:

- `num(3.6e6)` → `3{,}60\times 10^{6}`; `qty(40, 'C')` → numero e unità; `signed(...)` mette anche il `+`. Vanno dentro `$…$`.
- Mai un numero JavaScript nudo nel testo: avrebbe il punto e troppe cifre.

I messaggi di `why` e `wrong` sono frasi brevi; quelli di `wrong` sono testo semplice, senza formule (`x²`, `½`, `√` vanno bene).

## Richiamo di teoria

`richiamo` (facoltativo) serve quando i capitoli non hanno la teoria dell'esercizio: 4-8 righe con idea, formula, da dove viene, un errore da evitare. La pagina lo mostra a richiesta anche prima delle risposte: niente risultati, neanche un verso. Le formule `$$…$$` vanno già su righe loro.

## Prima di consegnare

1. Aggiungi i risultati attesi e l'ordine di grandezza in `server/test/calc/fisica.test.ts` (`EXPECTED`, `PLAUSIBLE`), e aggiorna il numero di esercizi.
2. `npx vitest run server/test/calc web/test/calcFormulas.test.tsx`: 200 semi per esercizio e tutte le formule.
3. Leggi qualche istanza intera, non solo il seme 0: un testo può essere corretto nei numeri e sbagliato nella frase.
