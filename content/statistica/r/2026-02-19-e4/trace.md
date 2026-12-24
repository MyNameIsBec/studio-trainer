Si consideri un campione casuale di 10 voti (in trentesimi) ottenuti all'esame di Statistica:

22, 18, 25, 30, 16, 21, 15, 24, 17, 20

Si assuma che i voti provengano da una popolazione normale $X \sim N(\mu,\sigma^2)$ con $\mu$, $\sigma^2$ ignoti.

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

1. Testare al livello di significatività $\alpha = 0.01$ l'ipotesi
$$H_0 : \mu = 20 \quad \text{vs} \quad H_1 : \mu > 20$$
→ `statistica`, il valore della statistica test; `p_value`; `decisione`, `"rifiuto"` se si rifiuta $H_0$ o `"non rifiuto"` altrimenti.
2. Supponendo ora che la varianza della popolazione sia nota e pari a $\sigma^2 = 8$, costruire un intervallo di confidenza al 95% per la media $\mu$ → `ic_media`.
3. Considerando come "sufficiente" un voto maggiore o uguale a 18, stimare la proporzione $p$ di studenti sufficienti → `p_sufficienti`, e costruire un intervallo di confidenza al 95% per $p$ utilizzando l'approssimazione normale → `ic_proporzione`.

**Regole di correzione**

- Ogni intervallo è un vettore di due valori, estremo inferiore e superiore in quest'ordine, e lascia il 2,5% di probabilità in ciascuna coda.
- La statistica test è positiva quando la media campionaria è maggiore del valore ipotizzato.
- La proporzione e il suo intervallo vanno bene sia fra 0 e 1 sia in percentuale.
- Meglio non arrotondare, soprattutto nei passaggi intermedi; se arrotondi un risultato, tieni almeno 3 cifre significative (in un vettore o in una tabella con gli stessi decimali, almeno 3 nel valore maggiore). Un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
