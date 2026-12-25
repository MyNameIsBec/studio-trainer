Si consideri il dataset `quakes`, già introdotto nell'Esercizio 1. Si vuole studiare la variabile `stations`, che indica il numero di stazioni che hanno rilevato il terremoto, in funzione delle due variabili qualitative costruite nell'Esercizio 1, che vanno create di nuovo:

- `depth_class`, uguale a `superficiale` se `depth` è minore o uguale alla sua media, e a `profondo` altrimenti;
- `mag_class`, uguale a `high` se `mag` è maggiore o uguale al suo terzo quartile, e a `standard` altrimenti.

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

1. Calcolare le medie osservate di `stations` per ciascun livello dei due fattori → `medie_depth`, `medie_mag`, e per ciascuna combinazione dei fattori → `medie_combinazioni`, con le classi di profondità sulle righe e quelle di magnitudo sulle colonne.
2. Rappresentare graficamente le distribuzioni di `stations` condizionate ai due fattori mediante un grafico appropriato.
3. Eseguire un'analisi della varianza (ANOVA) a due vie, in un solo modello con i due effetti principali e l'interazione, **scrivendo per prima `depth_class`**: le combinazioni hanno numerosità diverse, quindi l'ordine dei fattori conta → `tab_anova`, la tabella che ne dà R (somme dei quadrati sequenziali), per verificare al livello 0,05:
   - l'effetto principale della variabile `depth_class`;
   - l'effetto principale della variabile `mag_class`;
   - l'eventuale presenza di interazione tra i due fattori.

   Le tre decisioni, in quest'ordine → `decisioni`, un vettore di tre parole: `"rifiuto"` se si rifiuta l'ipotesi che l'effetto sia nullo, `"non rifiuto"` altrimenti.
4. Qualora appropriato, applicare il test di Tukey HSD per i confronti multipli, identificando quali gruppi o combinazioni differiscono in modo significativo. Si correggono i confronti tra le quattro combinazioni, nello stesso modello del punto 3 (con l'interazione, qualunque sia l'esito del suo test): `p_tukey`, i p-value corretti delle 6 coppie, con i nomi delle coppie, e `coppie`, i nomi delle coppie che differiscono in modo significativo al livello 0,05, scritti come `"profondo:standard-profondo:high"`.
5. Spiegare, in un commento, il significato di **effetto principale** e di **interazione** in un'ANOVA a due vie. In particolare, chiarire come si interpreta un'interazione significativa.

**Regole di correzione**

- Serve almeno un grafico.
- Si correggono i risultati del modello indicato: con i fattori nell'altro ordine i valori degli effetti principali sono diversi. All'esame l'ordine lo scegli tu, e va dichiarato: confronta i due ordini nel commento.
- In `coppie` l'ordine non conta, e una coppia scritta al contrario vale lo stesso.
- Meglio non arrotondare, nemmeno i passaggi intermedi; se lo fai, tieni almeno 3 cifre significative (in un vettore o in una tabella con gli stessi decimali, almeno 3 nel valore maggiore). Un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali.
- Negli altri vettori e tabelle i nomi non sono obbligatori, ma senza nomi conta l'ordine: `profondo`, `superficiale`; `high`, `standard`.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
