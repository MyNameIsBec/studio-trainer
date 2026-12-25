Si consideri il dataset `Pima.tr` del pacchetto MASS (dataset dell'esercizio 1). Si definisca una nuova variabile `npreg_cat` ottenuta suddividendo la variabile `npreg` (numero di gravidanze) in tre classi: `basso`, `medio` e `alto` → `npreg_cat`. L'esame non dice come, e lì la scelta va fatta e motivata da te: qui le classi sono delimitate dai **terzili**, calcolati da `quantile()` senza altre opzioni; ogni classe comprende il suo estremo destro e la prima comprende anche il minimo.

Si richiede di analizzare la variabile `glu` in funzione di due fattori: `type` (Yes/No) e `npreg_cat`.

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

1. Calcolare le medie di `glu` per ciascun livello dei due fattori → `medie_type`, `medie_npreg`; e per ciascuna combinazione dei fattori → `medie_celle`, con `type` sulle righe e `npreg_cat` sulle colonne.
2. Rappresentare graficamente le distribuzioni di `glu` condizionate ai due fattori, utilizzando un grafico appropriato (ad esempio boxplot).
3. Eseguire un'analisi della varianza (ANOVA) a due vie per verificare l'effetto principale di `type`, l'effetto principale di `npreg_cat` e l'eventuale presenza di interazione tra i due fattori. Riportare la tabella ANOVA completa → `tab_anova`, con i due fattori, l'interazione e i residui sulle righe e gradi di libertà, somme dei quadrati, medie dei quadrati, F e p-value sulle colonne. Commentare dettagliatamente i risultati al livello di significatività $\alpha = 0.05$ → `decisioni`, tre parole nell'ordine `type`, `npreg_cat`, interazione: `"rifiuto"` se si rifiuta l'ipotesi di assenza dell'effetto, `"non rifiuto"` altrimenti. All'esame la scelta del modello spetta a te, e va motivata; qui è fissata. Le combinazioni non hanno la stessa numerosità, quindi l'ordine dei fattori in `aov()` conta: **scrivi `type` per primo e tieni l'interazione**, qui e nel test di Tukey, anche se non risulta significativa.
4. Qualora appropriato, applicare il test di Tukey HSD per i confronti multipli, a partire dal modello del punto 3, identificando quali gruppi differiscono in modo significativo al 5%:
   - fra le classi di `npreg_cat` → `p_tukey_npreg`, i tre p-value corretti, con i nomi delle coppie; `coppie_npreg`, le coppie che differiscono;
   - fra le combinazioni dei due fattori → `coppie_celle`, le coppie di combinazioni che differiscono.

**Regole di correzione**

- Serve almeno 1 grafico.
- `tab_anova` può essere direttamente il risultato di `summary()` o di `anova()`.
- Le coppie si scrivono come nei risultati di `TukeyHSD()`, per esempio `"alto-basso"` e `"Yes:basso-No:alto"`; l'ordine dentro la coppia e fra le coppie non conta. Se nessuna coppia differisce scrivi `"nessuna"`.
- Meglio non arrotondare, soprattutto nei passaggi intermedi; se arrotondi un risultato, tieni almeno 3 cifre significative (in un vettore o in una tabella con gli stessi decimali, almeno 3 nel valore maggiore). Un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali.
- Senza nomi conta l'ordine: `No`, `Yes` per il diabete e `basso`, `medio`, `alto` per le gravidanze.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
