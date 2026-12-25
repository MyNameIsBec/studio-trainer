La biblioteca UNIPA utilizza un gruppo Telegram per prenotare i posti in aula studio. Le prenotazioni possono essere per un posto singolo oppure per un tavolo di gruppo. Il 70% delle prenotazioni riguarda posti singoli. La probabilità che una prenotazione venga annullata è pari a 0.08 se riguarda un posto singolo e pari a 0.03 se riguarda un tavolo di gruppo.

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

1. Calcolare la probabilità che una prenotazione scelta a caso venga annullata → `prob_annullata`.
2. **Sapendo che** una prenotazione non è stata annullata, calcolare la probabilità che essa riguardasse un tavolo di gruppo → `prob_gruppo_se_non_annullata`.
3. Durante il periodo degli esami, il gruppo Telegram della biblioteca riceve in media 4 messaggi di richiesta di informazioni ogni ora. Individuare una distribuzione appropriata per descrivere il numero di messaggi ricevuti in un intervallo di tempo → `distribuzione`, una parola scelta tra `"binomiale"`, `"esponenziale"`, `"geometrica"`, `"normale"`, `"Poisson"`, `"uniforme"`; e calcolare:
   - la probabilità che in mezz'ora non arrivi alcun messaggio → `prob_nessuno_mezzora`;
   - la probabilità che in un'ora arrivino almeno 3 messaggi → `prob_almeno_3`.

**Regole di correzione**

- Servono i valori esatti: una simulazione dà solo valori vicini.
- Le probabilità vanno bene anche in percentuale.
- Meglio non arrotondare, nemmeno i passaggi intermedi; se lo fai, tieni almeno 3 cifre significative.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
