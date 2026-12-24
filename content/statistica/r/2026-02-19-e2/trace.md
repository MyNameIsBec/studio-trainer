Una piattaforma di streaming analizza il comportamento degli utenti rispetto a due eventi:

- $A$: l'utente ha un abbonamento premium;
- $B$: l'utente guarda almeno un film durante la settimana.

Dati raccolti mostrano che: $P(A) = 0.40$; $P(B\,|\,A) = 0.85$; $P(B\,|\,A^c) = 0.50$.

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

1. Calcolare la probabilità che un utente guardi almeno un film durante la settimana → `p_film`.
2. Calcolare la probabilità che un utente non abbia un abbonamento premium **sapendo che** non ha guardato alcun film → `p_nopremium_dato_nofilm`.
3. Si considerino 20 utenti selezionati casualmente e si assuma indipendenza tra di loro. Calcolare la probabilità che almeno 15 di essi abbiano un abbonamento premium → `p_almeno15`.

**Regole di correzione**

- Le probabilità vanno bene sia fra 0 e 1 sia in percentuale.
- Meglio non arrotondare, soprattutto nei passaggi intermedi; se arrotondi un risultato, tieni almeno 3 cifre significative (in un vettore o in una tabella con gli stessi decimali, almeno 3 nel valore maggiore). Un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
