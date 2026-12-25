Il dataset `warpbreaks` disponibile in R contiene dati provenienti da un esperimento sul numero di rotture di fili di lana (`breaks`) durante la tessitura. L'esperimento considera due fattori:

- `wool`: tipo di lana utilizzata (A o B)
- `tension`: livello di tensione applicata (L = bassa, M = media, H = alta)

Ogni combinazione di fattori è stata replicata 9 volte.

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

1. Calcolare le medie del numero di rotture per ciascun livello dei due fattori → `medie_wool`, `medie_tension`; e per ciascuna combinazione dei fattori → `medie_celle`, con `wool` sulle righe e `tension` sulle colonne.
2. Rappresentare graficamente le distribuzioni del numero di rotture condizionatamente ai due fattori, con un grafico appropriato.
3. Eseguire un'analisi della varianza (ANOVA) a due vie per verificare l'effetto principale del tipo di lana (`wool`), l'effetto principale del livello di tensione (`tension`) e l'eventuale presenza di interazione tra i due fattori. Riportare la tabella ANOVA completa → `tab_anova`, con i due fattori, l'interazione e i residui sulle righe e gradi di libertà, somme dei quadrati, medie dei quadrati, F e p-value sulle colonne. Commentare i risultati al livello di significatività $\alpha = 0.05$ → `decisioni`, tre parole nell'ordine `wool`, `tension`, interazione: `"rifiuto"` se si rifiuta l'ipotesi di assenza dell'effetto, `"non rifiuto"` altrimenti.
4. Qualora appropriato, applicare il test di Tukey HSD per i confronti multipli, a partire dal modello del punto 3 con l'interazione, qualunque sia l'esito del suo test (all'esame la scelta del modello va motivata), identificando quali gruppi o combinazioni differiscono in modo significativo al 5%:
   - fra i livelli di `tension` → `p_tukey_tension`, i tre p-value corretti, con i nomi delle coppie; `coppie_tension`, le coppie che differiscono;
   - fra le combinazioni dei due fattori → `coppie_celle`, le coppie di combinazioni che differiscono.

**Regole di correzione**

- Serve almeno 1 grafico.
- `tab_anova` può essere direttamente il risultato di `summary()` o di `anova()`.
- Le coppie si scrivono come nei risultati di `TukeyHSD()`, per esempio `"H-L"` e `"B:H-A:M"`; l'ordine dentro la coppia e fra le coppie non conta. Se nessuna coppia differisce scrivi `"nessuna"`.
- Meglio non arrotondare, soprattutto nei passaggi intermedi; se arrotondi un risultato, tieni almeno 3 cifre significative (in un vettore o in una tabella con gli stessi decimali, almeno 3 nel valore maggiore). Un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali.
- Senza nomi conta l'ordine: `A`, `B` per la lana e `L`, `M`, `H` per la tensione.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
