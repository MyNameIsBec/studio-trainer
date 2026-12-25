Si consideri il dataset costruito nell'Esercizio 1 a partire da `state.x77` e `state.region`. Si vuole studiare la variabile `Life Exp` (aspettativa di vita) in funzione di due fattori:

- `state.region`: regione geografica di appartenenza dello stato;
- `low_income`: classe di reddito, uguale a `low` se `Income` è minore o uguale al primo quartile (quello di `quantile()` senza altre opzioni) e a `standard` se `Income` è superiore al primo quartile.

Le due variabili vanno costruite di nuovo.

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

1. Calcolare le medie osservate di `Life Exp` per ciascun livello dei due fattori → `medie_regione`, `medie_low_income`, e per ciascuna combinazione dei fattori → `medie_combinazioni`, con le regioni sulle righe e `low`, `standard` sulle colonne.
2. Rappresentare graficamente le distribuzioni di `Life Exp` condizionate ai due fattori mediante un grafico appropriato.
3. Eseguire un'analisi della varianza (ANOVA) a due vie, in un solo modello con i due effetti principali e l'interazione, **scrivendo per prima `state.region`**: le combinazioni hanno numerosità diverse, quindi l'ordine dei fattori conta → `tab_anova`, la tabella che ne dà R (somme dei quadrati sequenziali), per verificare al livello 0,05:
   - l'effetto principale della variabile `state.region`;
   - l'effetto principale della variabile `low_income`;
   - l'eventuale presenza di interazione tra i due fattori.

   Le tre decisioni, in quest'ordine → `decisioni`, un vettore di tre parole: `"rifiuto"` se si rifiuta l'ipotesi che l'effetto sia nullo, `"non rifiuto"` altrimenti.
4. Qualora appropriato, applicare il test di Tukey HSD per i confronti multipli, identificando quali gruppi o combinazioni differiscono in modo significativo. Si correggono i confronti tra le regioni, nello stesso modello del punto 3 (con l'interazione, anche se non risultasse significativa): `p_tukey`, i p-value corretti di tutte le coppie di regioni, con i nomi delle coppie, e `coppie`, i nomi delle coppie che differiscono in modo significativo al livello 0,05, scritti come `"West-South"`. I confronti tra le combinazioni si possono aggiungere e commentare.

**Regole di correzione**

- Serve almeno un grafico.
- Si correggono i risultati del modello indicato: con i fattori nell'altro ordine, o senza l'interazione, i valori sono diversi. All'esame l'ordine lo scegli tu, e va dichiarato: confronta i due ordini nel commento.
- Una combinazione senza osservazioni si lascia `NA`.
- In `coppie` l'ordine non conta, e `"South-West"` vale quanto `"West-South"`.
- Meglio non arrotondare, nemmeno i passaggi intermedi; se lo fai, tieni almeno 3 cifre significative (in un vettore o in una tabella con gli stessi decimali, almeno 3 nel valore maggiore). Un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali.
- Negli altri vettori e tabelle i nomi non sono obbligatori, ma senza nomi conta l'ordine: `Northeast`, `South`, `North Central`, `West`; `low`, `standard`.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
