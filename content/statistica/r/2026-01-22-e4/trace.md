Un'azienda produttrice di smartwatch dichiara che la temperatura media interna dei sensori durante l'uso continuo è pari a 37 °C. Un laboratorio indipendente vuole verificare se, in realtà, la temperatura media sia significativamente inferiore a quanto dichiarato.

Si assume che la temperatura misurata, indicata con $X$, sia una variabile casuale distribuita normalmente con media $\mu$ e varianza $\sigma^2$. Da un campione casuale di $n = 12$ smartwatch si ottengono le seguenti misurazioni della temperatura interna (in °C):

36.5, 37.2, 36.8, 37.5, 36.9, 37.0, 36.6, 36.7, 37.1, 36.4, 36.3, 36.8

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

**(a)** Supponendo che la varianza sia nota e pari a $\sigma^2 = 2$, costruire un intervallo di confidenza al 95% per il parametro $\mu$ → `ic_nota`.

**(b)** Nello stesso contesto con varianza nota, condurre un test d'ipotesi al livello di significatività $\alpha = 0.05$ per
$$H_0 : \mu = 37 \quad \text{vs} \quad H_1 : \mu < 37$$
→ `statistica_nota`, il valore della statistica test; `p_nota`, il p-value; `decisione_nota`, `"rifiuto"` se si rifiuta $H_0$ o `"non rifiuto"` altrimenti.

**(c)** Ora si assuma che la varianza sia ignota.

1. Costruire l'intervallo di confidenza al 95% per $\mu$ utilizzando la deviazione standard campionaria → `ic_ignota`.
2. Ripetere il test di ipotesi del punto (b) usando l'approccio corretto per varianza ignota → `statistica_ignota`, `p_ignota`, `decisione_ignota`.
3. Confrontare i risultati ottenuti con quelli del test con varianza nota:
   - quale dei due intervalli di confidenza è più ampio? → `piu_ampio`, `"nota"` o `"ignota"`. Motivare la differenza in un commento;
   - il risultato del test cambia? Confrontare i risultati in un commento.

**Regole di correzione**

- Ogni intervallo è un vettore di due valori, estremo inferiore e superiore in quest'ordine, simmetrico intorno alla media campionaria.
- La statistica test è negativa quando la media campionaria è minore del valore ipotizzato.
- Meglio non arrotondare, soprattutto nei passaggi intermedi; se arrotondi un risultato, tieni almeno 3 cifre significative (in un vettore o in una tabella con gli stessi decimali, almeno 3 nel valore maggiore). Un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
