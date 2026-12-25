In un laboratorio informatico si vuole valutare il tempo necessario per completare una procedura automatizzata. Su un campione casuale di n = 12 esecuzioni si osservano i seguenti tempi, espressi in secondi:

x = (38.4, 41.2, 39.7, 42.5, 40.1, 37.9, 43.0, 39.2, 41.8, 40.6, 38.8, 42.1).

Inoltre, su un secondo campione indipendente di 100 esecuzioni della stessa procedura, 18 hanno richiesto più di 42 secondi.

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

1. Costruire un intervallo di confidenza al 99% per il tempo medio μ, assumendo ignota la varianza della popolazione (**non usare la funzione `t.test`**) → `ic_99_media`, un vettore con l'estremo inferiore e quello superiore, in quest'ordine.
2. Verificare, al livello di significatività α = 0.05, se il tempo medio della procedura è diverso da 40 secondi (**non usare la funzione `t.test`**) → `statistica`, il valore della statistica del test; `p_value`; `decisione`: `"rifiuto"` o `"non rifiuto"` dell'ipotesi che il tempo medio sia 40 secondi.
3. Utilizzando il secondo campione, stimare la proporzione p di esecuzioni che richiedono più di 42 secondi → `stima_p`, e costruire un intervallo di confidenza al 99% per p, utilizzando l'approssimazione normale → `ic_99_p`, estremo inferiore e superiore. L'intervallo è quello centrato nella stima, con l'errore standard ricavato dalla stima stessa e da n = 100, senza correzione di continuità.
4. Spiegare, in un commento, il significato di **livello di confidenza** e di **livello di significatività** α, evidenziando la differenza tra un intervallo di confidenza e un test di ipotesi.

**Regole di correzione**

- Il codice non deve chiamare `t.test`, nemmeno come controllo.
- La proporzione e il suo intervallo vanno bene anche in percentuale.
- Meglio non arrotondare, nemmeno i passaggi intermedi; se lo fai, tieni almeno 3 cifre significative.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
