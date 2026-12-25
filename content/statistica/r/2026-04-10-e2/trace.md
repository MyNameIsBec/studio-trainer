Un gruppo di studenti universitari viene analizzato rispetto alle loro abitudini di studio. Si considerino i seguenti eventi:

- $A$: lo studente segue regolarmente le lezioni;
- $B$: lo studente supera l'esame al primo appello.

Dai dati raccolti risulta che: $P(A) = 0.60$, $P(B\,|\,A) = 0.75$, $P(B\,|\,A') = 0.35$, dove $A'$ è l'evento complementare di $A$.

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

1. Calcolare la probabilità che uno studente superi l'esame al primo appello → `p_supera`.
2. Calcolare la probabilità che uno studente **non segua regolarmente le lezioni sapendo che non ha superato l'esame** al primo appello → `p_nonsegue_dato_nonsupera`.
3. Sapendo che il numero di studenti che si presentano allo sportello di tutorato in un'ora ha media pari a 3, **individuare una distribuzione appropriata** → `distribuzione`, il suo nome in una parola, fra virgolette; e calcolare la probabilità che in una data ora si presentino almeno 4 studenti → `p_almeno4`.

**Regole di correzione**

- Le probabilità vanno bene sia fra 0 e 1 sia in percentuale.
- Meglio non arrotondare, soprattutto nei passaggi intermedi; se arrotondi un risultato, tieni almeno 3 cifre significative (in un vettore o in una tabella con gli stessi decimali, almeno 3 nel valore maggiore). Un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
