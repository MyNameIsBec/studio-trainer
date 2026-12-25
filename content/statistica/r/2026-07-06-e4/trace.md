Un gruppo di ricerca sta valutando il consumo energetico necessario per elaborare una richiesta da parte di un modello di intelligenza artificiale. Su un campione casuale di n = 12 richieste si osservano i seguenti consumi, espressi in Wh:

x = (2.8, 3.4, 3.1, 3.6, 3.0, 3.7, 3.3, 3.5, 2.9, 3.6, 3.1, 3.4).

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

1. Supponendo **nota** la varianza della popolazione, pari a σ² = 0.09, verificare al livello di significatività α = 0.05 se il consumo medio per richiesta è maggiore di 3.2 Wh → `statistica`, il valore della statistica del test, positivo se la media osservata supera 3.2; `p_value`; `decisione`: `"rifiuto"` o `"non rifiuto"` dell'ipotesi che il consumo medio non superi 3.2 Wh.
2. Supponendo ora **ignota** la varianza della popolazione, stimare la varianza σ² con lo stimatore non distorto → `varianza`, e la deviazione standard σ con la sua radice quadrata → `deviazione`.
3. Assumendo che i consumi energetici siano normalmente distribuiti, costruire un intervallo di confidenza al 95% per la varianza σ² → `ic_varianza`, e per la deviazione standard σ → `ic_sigma`: due vettori con l'estremo inferiore e quello superiore, in quest'ordine, lasciando la stessa probabilità nelle due code.
4. A partire dal valore noto σ² = 0.09, ricavare il corrispondente valore di σ → `sigma_nota`. Verificare se tale valore appartiene all'intervallo di confidenza ottenuto per la deviazione standard → `appartiene`: `"sì"` o `"no"`. In un commento, discutere criticamente il risultato: il fatto che il valore appartenga, oppure non appartenga, all'intervallo era un risultato scontato? Motivare la risposta.

**Regole di correzione**

- Meglio non arrotondare, nemmeno i passaggi intermedi; se lo fai, tieni almeno 3 cifre significative.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
