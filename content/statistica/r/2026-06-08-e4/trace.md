In un corso universitario si vuole stimare la proporzione di studenti che utilizzano regolarmente R per lo studio e le esercitazioni. Su un campione casuale di n = 80 studenti, 48 dichiarano di utilizzare regolarmente R.

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

1. Stimare la proporzione p di studenti che utilizzano regolarmente R → `stima_p`.
2. Costruire un intervallo di confidenza al 95% per la proporzione p, utilizzando l'approssimazione normale → `ic_95`, un vettore con l'estremo inferiore e quello superiore, in quest'ordine. L'intervallo è quello centrato nella stima, con l'errore standard ricavato dalla stima stessa e da n = 80, senza correzione di continuità.
3. Spiegare **a parole**, in un commento, cosa accadrebbe (e perché) all'ampiezza dell'intervallo di confidenza, e scrivere l'esito, `"aumenta"`, `"diminuisce"` o `"non cambia"`:
   - se la numerosità campionaria aumentasse, mantenendo invariata la proporzione campionaria osservata → `ampiezza_n_maggiore`;
   - se si passasse da un livello di confidenza del 95% a un livello di confidenza del 99% → `ampiezza_99`.

**Regole di correzione**

- La proporzione e l'intervallo vanno bene anche in percentuale.
- Meglio non arrotondare, nemmeno i passaggi intermedi; se lo fai, tieni almeno 3 cifre significative.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
