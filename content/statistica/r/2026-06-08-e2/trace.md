Il numero di notifiche ricevute da uno studente sul telefono durante una lezione di 10 minuti è descritto dalla variabile aleatoria discreta X, con la seguente distribuzione di probabilità:

| x | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| P(X = x) | 0.10 | 0.25 | k | 0.20 | 0.15 |

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

1. Determinare il valore di k affinché la funzione assegnata sia una distribuzione di probabilità → `k`.
2. Calcolare:
   - P(X ≥ 2) → `prob_almeno_2`;
   - P(1 ≤ X ≤ 3) → `prob_da_1_a_3`;
   - il valore atteso E(X) → `valore_atteso`.
3. Calcolare la varianza e la deviazione standard di X → `varianza`, `deviazione`.
4. Si considerino 2 intervalli indipendenti di 10 minuti. Calcolare la probabilità che in entrambi gli intervalli lo studente non riceva alcuna notifica → `prob_nessuna_in_due`.

**Regole di correzione**

- Servono i valori esatti, calcolati dalla distribuzione: una simulazione dà solo valori vicini.
- `k` va scritto come nella tabella, fra 0 e 1. Le altre probabilità vanno bene anche in percentuale.
- Meglio non arrotondare, nemmeno i passaggi intermedi; se lo fai, tieni almeno 3 cifre significative.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
