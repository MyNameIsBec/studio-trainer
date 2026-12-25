Una piattaforma universitaria per la consegna delle esercitazioni registra se gli studenti caricano i file tramite computer oppure tramite smartphone. Il 65% delle consegne avviene tramite computer. La probabilità che una consegna presenti un errore di caricamento è pari a 0.04 se avviene tramite computer e pari a 0.10 se avviene tramite smartphone.

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

1. Calcolare la probabilità che una consegna scelta a caso presenti un errore di caricamento → `prob_errore`.
2. **Sapendo che** una consegna non presenta errori di caricamento, calcolare la probabilità che essa sia stata effettuata tramite computer → `prob_computer_se_corretta`.
3. In una sessione d'esame vengono ricevute 12 consegne indipendenti. Assumendo che la probabilità di errore di caricamento sia quella calcolata al punto 1, individuare una distribuzione appropriata per descrivere il numero di consegne con errore → `distribuzione`, una parola scelta tra `"binomiale"`, `"esponenziale"`, `"geometrica"`, `"normale"`, `"Poisson"`, `"uniforme"`; e calcolare:
   - la probabilità che esattamente 2 consegne presentino errori → `prob_due`;
   - la probabilità che al massimo una consegna presenti errori → `prob_al_massimo_una`.

**Regole di correzione**

- Servono i valori esatti: una simulazione, o l'approssimazione con un'altra distribuzione, dà solo valori vicini.
- Le probabilità vanno bene anche in percentuale.
- Meglio non arrotondare, nemmeno i passaggi intermedi; se lo fai, tieni almeno 3 cifre significative.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
