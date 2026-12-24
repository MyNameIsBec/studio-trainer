# Differenze fra le note e i valori ricalcolati

| Nota | Punto | Scritto | Ricalcolato |
|---|---|---|---|
| Esami Svolti/Esame 06 Luglio 2026 - Svolto | Esercizio 1, forma di `depth` | «forte asimmetria positiva» | indice di asimmetria 0,20: quasi simmetrica ma con due picchi (sotto i 100 km e fra 500 e 650 km), da cui media 311 e mediana 247 |
| Esami Svolti/Esame 06 Luglio 2026 - Svolto | Esercizio 1, V di Cramér | 0,118, dal chi-quadrato con la correzione di Yates | 0,120: la V si calcola dal chi-quadrato senza correzione (14,40) |
| Esami Svolti/Esame 08 Giugno 2026 - Svolto | Esercizio 1, forma di `Income` | «asimmetria negativa lieve» | indice di asimmetria +0,21: quasi simmetrica. La media (4436) è sotto la mediana (4519), ma la coda più lunga è a destra, per l'Alaska (6315); senza l'Alaska l'indice è −0,31 |
| Esami Svolti/Esame 08 Giugno 2026 - Svolto | Esercizio 1, variabilità di `Illiteracy` | il Sud ha «la variabilità maggiore (sd 0.552)» | la variabilità maggiore è dell'Ovest: deviazione standard 0,608, e anche in rapporto alla media (0,59 contro 0,32) |
| Esami Svolti/Esame 08 Giugno 2026 - Svolto | Esercizio 1, chi-quadrato | p = 0,0005 senza avvertenze | il valore è giusto, ma le quattro frequenze attese `low` sono minori di 5 (2,34; 4,16; 3,12; 3,38) e R avvisa che l'approssimazione può essere inesatta. Il test esatto di Fisher (p = 0,0003) conferma la conclusione |
| Esami Svolti/Esame 08 Giugno 2026 - Svolto | Esercizio 3, effetto di `LowIncome` | p = 0,190, «non c'è evidenza che il reddito basso riduca l'aspettativa di vita» | vale solo con `region` scritta per prima. Il disegno è sbilanciato: con `LowIncome` per prima F = 17,59 e p = 0,0001. Cambia anche Tukey: resta significativa solo South-North Central (p = 0,045) e il Sud non «differisce da tutte» |
| Esami Svolti/Esame 08 Giugno 2026 - Svolto | Esercizio 3, interazione | «l'effetto della regione è lo stesso nelle due classi di reddito» | un p-value di 0,897 non lo dimostra: dice che non ci sono prove di un effetto diverso. Tre celle hanno al più 2 stati, quindi il test è poco potente |
