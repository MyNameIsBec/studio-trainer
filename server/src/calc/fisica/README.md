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
  law: { question, options, correct: 0, why },   // un `why` per opzione; la pagina mescola le opzioni da sé
  instance: instanceFrom({
    original: { sigma: 9 },                              // i dati della nota
    draw: (r) => ({ sigma: r.sign() * r.num(1, 40, 0.1) }),   // dati nuovi: min, max, passo
    sensible: ({ sigma }) => true,                       // facoltativo: scarta i dati poco fisici
    solve: ({ sigma }) => ({ text, parts, steps }),      // conti e testi, uguali per ogni seme
  }),
};
```

`instanceFrom` ripesca i dati finché sono sensati e nessun errore tipico cade vicino al valore giusto. Se non ci riesce in 500 tentativi lancia un errore: allarga i vincoli.

## Regole

- **Traccia con parole tue**, stessi dati e stessa situazione della nota: le note riprendono un libro di testo.
- **Una sola risposta possibile.** Chiedi un modulo, oppure una componente dicendo l'asse e il verso positivo («positiva verso l'alto»). L'etichetta non deve far capire il segno.
- **Conti dai dati mostrati.** Nel testo si vedono tre cifre significative: scegli il passo di `r.num` in modo che bastino (con 3 cifre: 12,5 sì, 12,55 no), così non si calcola da un numero diverso da quello scritto.
- **Costanti** da `lib.ts`, e scritte in fondo alla traccia con `COSTANTI`. Quelle che servono e non ci sono vanno aggiunte lì.
- **Niente differenze quasi nulle.** Se un risultato è una somma di termini di segno opposto, metti `wellConditioned(...)` in `sensible`: altrimenti chi arrotonda i passaggi esce dalla tolleranza del 2%.
- **Valore nullo.** Scrivi `value: 0`, non `Math.cos(Math.PI / 2)`, e dai almeno un errore tipico diverso da zero: dà la scala per riconoscere come zero il residuo di un conto (un milionesimo di quel valore); tutto il resto è sbagliato.
- **Il risultato della nota si ricalcola, non si copia.** Se la nota sbaglia, voce in `content/fisica/ERRATA.md` e nel test il valore ricalcolato.

## Errori tipici (`wrong`)

Ogni voce è il valore a cui porta l'errore, nella stessa unità di `value`, e una frase che dice che cosa è successo. Prendili dagli «Errore comune» delle note e dalla Guida agli Archetipi.

- Calcolali dagli stessi dati, senza numeri fissi.
- Se due errori portano allo stesso numero vince il primo dell'elenco.
- Segno opposto e potenza di dieci sbagliata si riconoscono da soli: scrivili solo se hai una spiegazione migliore.
- Se per certi dati la formula sbagliata dà quasi il valore vero (l'anello visto da lontano), passa l'elenco da `distinct(value, [...])`, che toglie quelli indistinguibili. Usalo solo lì: di norma sono i dati a dover cambiare.

## Unità

Quelle di `shared/src/calc/units.ts`: `N/C`, `V/m`, `N·m²/C`, `µJ`, `keV`, `T`, `Wb`, `H`, `Ω·m`, `rad/s`, `°C`… Lo studente può rispondere in qualunque unità equivalente, anche con altri prefissi. `unit: ''` è un numero puro: l'unità non si chiede. `°C` da solo è una temperatura (20 °C = 293 K); per una differenza di temperatura usa `K` e dillo nell'etichetta.

## Testi

Markdown con formule KaTeX `$…$`; `$$…$$` può stare in mezzo alla frase, `instanceFrom` lo mette su una riga sua. Usa `String.raw` (`tex`) quando ci sono `\`. Per i numeri:

- `num(3.6e6)` → `3{,}60\times 10^{6}`; `qty(40, 'C')` → numero e unità; `signed(...)` mette anche il `+`. Vanno dentro `$…$`.
- Mai un numero JavaScript nudo nel testo: avrebbe il punto e troppe cifre.

I messaggi di `why` e `wrong` sono frasi brevi; quelli di `wrong` sono testo semplice, senza formule (`x²`, `½`, `√` vanno bene).

## Prima di consegnare

1. Aggiungi i risultati attesi e l'ordine di grandezza in `server/test/calc/fisica.test.ts` (`EXPECTED`, `PLAUSIBLE`), e aggiorna il numero di esercizi.
2. `npx vitest run server/test/calc web/test/calcFormulas.test.tsx`: 200 semi per esercizio e tutte le formule.
3. Leggi qualche istanza intera, non solo il seme 0: un testo può essere corretto nei numeri e sbagliato nella frase.
