Un bar vuole analizzare le abitudini dei clienti in merito all'acquisto di caffè e dolcetti. Dati raccolti in precedenza mostrano che:

- la probabilità che un cliente acquisti un dolcetto è 0.65;
- la probabilità che acquisti un caffè **dato che** ha già acquistato un dolcetto è 0.75;
- la probabilità che un cliente non acquisti né caffè né dolcetto è 0.10.

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

Sulla base di questi dati, calcolare:

1. la probabilità che un cliente acquisti sia un caffè che un dolcetto → `p_entrambi`;
2. la probabilità che un cliente acquisti un dolcetto **dato che** ha acquistato un caffè → `p_dolcetto_dato_caffe`;
3. la probabilità che un cliente non acquisti un caffè **dato che** non ha acquistato un dolcetto → `p_nocaffe_dato_nodolcetto`.

**Regole di correzione**

- Le probabilità vanno bene sia fra 0 e 1 sia in percentuale.
- Meglio non arrotondare, soprattutto nei passaggi intermedi; se arrotondi un risultato, tieni almeno 3 cifre significative (in un vettore o in una tabella con gli stessi decimali, almeno 3 nel valore maggiore). Un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
