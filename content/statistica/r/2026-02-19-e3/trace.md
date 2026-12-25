Si consideri il dataset `Boston` del pacchetto MASS (dataset dell'esercizio 1): ogni riga è una zona della città. Si definiscano le seguenti variabili:

- `lstat_cat`, ottenuta suddividendo la variabile `lstat` in tre classi: `basso`, `medio`, `alto`;
- `rm_cat`, ottenuta suddividendo la variabile `rm` in due classi: `poche`, `molte`.

L'esame non dice come dividerle, e lì la scelta va fatta e motivata da te. Qui le tre classi di `lstat` sono delimitate dai **terzili**, calcolati da `quantile()` senza altre opzioni (ogni classe comprende il suo estremo destro, la prima anche il minimo); per `rm` si usa la **mediana**: `molte` se `rm` è maggiore della mediana, `poche` altrimenti.

Si richiede di analizzare la variabile `medv` (valore delle abitazioni) in funzione dei due fattori `lstat_cat` e `rm_cat`.

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

1. Calcolare le medie di `medv` per ciascun livello dei due fattori → `medie_lstat`, `medie_rm`; e per ciascuna combinazione dei fattori → `medie_celle`, con `lstat_cat` sulle righe e `rm_cat` sulle colonne.
2. Rappresentare graficamente le distribuzioni di `medv` condizionate ai due fattori mediante un grafico appropriato e commentare eventuali differenze.
3. Eseguire un'analisi della varianza (ANOVA) a due vie per verificare l'effetto principale di `lstat_cat`, l'effetto principale di `rm_cat` e l'eventuale presenza di interazione tra i due fattori. Riportare la tabella ANOVA completa → `tab_anova`, con i due fattori, l'interazione e i residui sulle righe e gradi di libertà, somme dei quadrati, medie dei quadrati, F e p-value sulle colonne. Commentare dettagliatamente i risultati al livello di significatività $\alpha = 0.05$ → `decisioni`, tre parole nell'ordine `lstat_cat`, `rm_cat`, interazione: `"rifiuto"` se si rifiuta l'ipotesi di assenza dell'effetto, `"non rifiuto"` altrimenti. All'esame la scelta del modello spetta a te, e va motivata; qui è fissata. Le combinazioni non hanno la stessa numerosità, quindi l'ordine dei fattori in `aov()` conta: **scrivi `lstat_cat` per primo e tieni l'interazione**, qui e nel test di Tukey, qualunque sia l'esito del suo test.
4. Qualora appropriato, applicare il test di Tukey HSD per i confronti multipli, a partire dal modello completo del punto 3, identificando quali gruppi differiscono in modo significativo al 5%:
   - fra le classi di `lstat_cat` → `diff_lstat`, le tre differenze stimate dal test, con i nomi delle coppie; `coppie_lstat`, le coppie che differiscono;
   - fra le combinazioni dei due fattori → `coppie_celle`, le coppie di combinazioni che differiscono.

**Regole di correzione**

- Serve almeno 1 grafico.
- `tab_anova` può essere direttamente il risultato di `summary()` o di `anova()`.
- Le coppie si scrivono come nei risultati di `TukeyHSD()`, per esempio `"alto-basso"` e `"alto:poche-medio:molte"`; l'ordine fra le coppie non conta, e nemmeno quello dentro la coppia: basta che il segno della differenza corrisponda (primo gruppo meno secondo). Se nessuna coppia differisce scrivi `"nessuna"`.
- Meglio non arrotondare, soprattutto nei passaggi intermedi; se arrotondi un risultato, tieni almeno 3 cifre significative (in un vettore o in una tabella con gli stessi decimali, almeno 3 nel valore maggiore). Un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali.
- Senza nomi conta l'ordine: `basso`, `medio`, `alto` per `lstat_cat` e `poche`, `molte` per `rm_cat`.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
