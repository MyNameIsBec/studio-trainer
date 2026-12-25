Un'azienda produce energy drink e vuole verificare se la quantità media di caffeina in una bottiglia sia almeno 80 mg. Si misura la quantità di caffeina su un campione casuale di 12 bottiglie, ottenendo i seguenti valori (in mg):

78.5, 81.2, 79.8, 82.0, 80.5, 79.9, 80.1, 79.7, 81.0, 78.8, 79.5, 80.3

Si assume che la quantità di caffeina segua una distribuzione normale $X \sim N(\mu, \sigma^2)$.

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

1. Testare al livello di significatività $\alpha = 0.05$ l'ipotesi
$$H_0 : \mu = 80 \quad \text{vs} \quad H_1 : \mu > 80$$
→ `statistica`, il valore della statistica test; `p_value`; `decisione`, `"rifiuto"` se si rifiuta $H_0$ o `"non rifiuto"` altrimenti.
2. Costruire un intervallo di confidenza al 95% per la media $\mu$ → `ic_media`.
3. Costruire un intervallo di confidenza al 95% per la varianza $\sigma^2$ → `ic_varianza`, e per la deviazione standard $\sigma$ → `ic_dev_std`.

**Regole di correzione**

- Ogni intervallo è un vettore di due valori, estremo inferiore e superiore in quest'ordine, e lascia il 2,5% di probabilità in ciascuna coda.
- La statistica test è positiva quando la media campionaria è maggiore del valore ipotizzato.
- Meglio non arrotondare, soprattutto nei passaggi intermedi; se arrotondi un risultato, tieni almeno 3 cifre significative (in un vettore o in una tabella con gli stessi decimali, almeno 3 nel valore maggiore). Un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
