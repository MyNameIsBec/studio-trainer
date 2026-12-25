Si consideri il dataset `LifeCycleSavings` (dataset dell'esercizio 1): 50 paesi, con il tasso di risparmio aggregato `sr`, il reddito disponibile pro capite `dpi` e il suo tasso di crescita `ddpi`. Si definiscano le seguenti variabili:

- `dpi_cat`, ottenuta suddividendo la variabile `dpi` in tre classi: `basso`, `medio`, `alto`;
- `ddpi_cat`, ottenuta suddividendo la variabile `ddpi` in due classi: `bassa`, `alta`.

L'esame non dice come dividerle, e lì la scelta va fatta e motivata da te. Qui le tre classi di `dpi` sono delimitate dai **terzili**, calcolati da `quantile()` senza altre opzioni (ogni classe comprende il suo estremo destro, la prima anche il minimo); per `ddpi` si usa la **mediana**: `alta` se `ddpi` è maggiore della mediana, `bassa` altrimenti.

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

1. Calcolare le medie di `sr` per ciascun livello dei due fattori → `medie_dpi`, `medie_ddpi`; e per ciascuna combinazione dei fattori → `medie_celle`, con `dpi_cat` sulle righe e `ddpi_cat` sulle colonne.
2. Rappresentare graficamente le distribuzioni di `sr` condizionate ai due fattori, utilizzando un grafico appropriato (ad esempio boxplot).
3. Eseguire un'analisi della varianza (ANOVA) a due vie per verificare l'effetto principale di `dpi_cat`, l'effetto principale di `ddpi_cat` e l'eventuale presenza di interazione tra i due fattori → `tab_anova`, la tabella ANOVA completa, con i due fattori, l'interazione e i residui sulle righe e gradi di libertà, somme dei quadrati, medie dei quadrati, F e p-value sulle colonne. Commentare dettagliatamente i risultati al livello di significatività $\alpha = 0.05$ → `decisioni`, tre parole nell'ordine `dpi_cat`, `ddpi_cat`, interazione: `"rifiuto"` se si rifiuta l'ipotesi di assenza dell'effetto, `"non rifiuto"` altrimenti. All'esame la scelta del modello spetta a te, e va motivata; qui è fissata. Le combinazioni non hanno la stessa numerosità, quindi l'ordine dei fattori in `aov()` conta: **scrivi `dpi_cat` per primo e tieni l'interazione**, qui e nel test di Tukey, anche se non risulta significativa.
4. Qualora appropriato, applicare il test di Tukey HSD per i confronti multipli, a partire dal modello del punto 3, identificando quali gruppi differiscono in modo significativo al 5%:
   - fra le classi di `dpi_cat` → `p_tukey_dpi`, i tre p-value corretti, con i nomi delle coppie; `coppie_dpi`, le coppie che differiscono;
   - fra le due classi di `ddpi_cat` → `p_tukey_ddpi`, il p-value;
   - fra le combinazioni dei due fattori → `coppie_celle`, le coppie di combinazioni che differiscono.

**Regole di correzione**

- Serve almeno 1 grafico.
- `tab_anova` può essere direttamente il risultato di `summary()` o di `anova()`.
- Le coppie si scrivono come nei risultati di `TukeyHSD()`, per esempio `"alto-basso"` e `"alto:bassa-medio:bassa"`; l'ordine dentro la coppia e fra le coppie non conta. Se nessuna coppia differisce scrivi `"nessuna"`.
- Meglio non arrotondare, soprattutto nei passaggi intermedi; se arrotondi un risultato, tieni almeno 3 cifre significative (in un vettore o in una tabella con gli stessi decimali, almeno 3 nel valore maggiore). Un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali.
- Senza nomi conta l'ordine: `basso`, `medio`, `alto` per `dpi_cat` e `bassa`, `alta` per `ddpi_cat`.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
