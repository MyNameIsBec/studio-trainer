# Differenze fra le note e i valori ricalcolati

## Errori

Valori o affermazioni sbagliati.

| Nota | Punto | Scritto | Ricalcolato |
|---|---|---|---|
| Esami Svolti/Esame 08 Giugno 2026 - Svolto | Esercizio 1, forma di `Income` | «asimmetria negativa lieve» | indice di asimmetria +0,21: quasi simmetrica. La media (4436) è sotto la mediana (4519), ma la coda più lunga è a destra, per l'Alaska (6315); senza l'Alaska l'indice è −0,31 |
| Esami Svolti/Esame 08 Giugno 2026 - Svolto | Esercizio 1, variabilità di `Illiteracy` | «il **Sud** ha il valore più alto (media 1.74, mediana 1.75) e la variabilità maggiore (sd 0.552); North Central il più basso (0.7)» | la variabilità maggiore è dell'Ovest: deviazione standard 0,608, e anche in rapporto alla media (0,59 contro 0,32) |
| Esami Svolti/Esame 08 Giugno 2026 - Svolto | Esercizio 3, interazione | «Interazione non significativa (p=0.897): l'effetto della regione è lo stesso nelle due classi di reddito» | un p-value di 0,897 non lo dimostra: dice che non ci sono prove di un effetto diverso. Tre celle hanno al più 2 stati, quindi il test è poco potente |
| Esami Svolti/Esame 25 Giugno 2026 - Svolto | Esercizio 1, forma di `conc` | «media 435, mediana 350, Q₁=175, Q₃=675 → forte asimmetria positiva (livelli crescenti 95→1000)» | indice di asimmetria 0,73, moderata. Non è un fenomeno osservato: sono 7 concentrazioni scelte da chi ha fatto l'esperimento, 12 misure ciascuna |
| Esami Svolti/Esame 25 Giugno 2026 - Svolto | Esercizio 1, piante `Mc` | «Le piante del Quebec assorbono molto più di quelle del Mississippi e delle `Mc` (non raffreddate del Mississippi) in generale» | `Mc` = Mississippi *chilled*, cioè raffreddate; le non raffreddate sono `Mn` |
| Esami Svolti/Esame 25 Giugno 2026 - Svolto | Esercizio 1, residui | «Residui accettabilmente normali (Shapiro p=0.052), leggera curvatura nel plot residui–fitted» | la curvatura è netta: residui medi −8,9 a 95 mL/L, +5,0 a 350, −3,6 a 1000, e un termine quadratico è significativo (p = 0,0004). Inoltre la dispersione cresce con `conc` e le 7 misure di una pianta non sono indipendenti |
| Esami Svolti/Esame 25 Giugno 2026 - Svolto | Esercizio 4, deviazione standard | s = 1,6932 | 1,6925. Gli intervalli e t della nota sono giusti |
| Esami Svolti/Esame 25 Giugno 2026 - Svolto | Esercizio 4, conclusione del test | «t=0.904<2.201, p=0.385 → non si rifiuta H₀: il tempo medio non è diverso da 40 s» | non rifiutare H₀ non la dimostra: i dati non danno prove sufficienti che la media sia diversa da 40 |
| Esami Svolti/Esame 06 Luglio 2026 - Svolto | Esercizio 1, forma di `depth` | «media 311.4, mediana 247, Q₁=99, Q₃=543 → forte asimmetria positiva (picco di eventi superficiali e profondi)» | indice di asimmetria 0,20: quasi simmetrica ma con due picchi (sotto i 100 km e fra 500 e 650 km), da cui media 311 e mediana 247 |
| Esami Svolti/Esame 06 Luglio 2026 - Svolto | Esercizio 1, V di Cramér | «V di Cramér = √(13.85/1000) ≈ 0.118, associazione debole», dal chi-quadrato con la correzione di Yates | 0,120: la V si calcola dal chi-quadrato senza correzione (14,40) |
| Esami Svolti/Esame 06 Luglio 2026 - Svolto | Esercizio 4, punto 4 | «la sua inclusione è però coerente con il fatto che s²≈σ² e che il test sulla media (che usava σ²=0.09) non ha rifiutato» | il test riguarda la media e non dà informazioni su σ: avrebbe potuto rifiutare con lo stesso intervallo per σ. Conta solo che s = 0,298 è vicino a 0,3 |

## Precisazioni

Il valore scritto è giusto; manca un'avvertenza che serve nel commento.

| Nota | Punto | Scritto | Che cosa manca |
|---|---|---|---|
| Esami Svolti/Esame 08 Giugno 2026 - Svolto | Esercizio 1, chi-quadrato | «χ²=17.63 (df 3), p=0.0005 → associazione significativa; V di Cramér = 0.594 (associazione forte)» | il valore è giusto, ma le quattro frequenze attese `low` sono minori di 5 (2,34; 4,16; 3,12; 3,38) e R avvisa che l'approssimazione può essere inesatta. Il test esatto di Fisher (p = 0,0003) conferma la conclusione |
| Esami Svolti/Esame 08 Giugno 2026 - Svolto | Esercizio 1, pendenza | «ogni punto percentuale in più di analfabetismo riduce l'aspettativa di vita di ~1.30 anni» | il coefficiente è giusto, ma «riduce» suggerisce una causa. Sono dati osservati, uno per stato: a un punto in più **corrispondono in media** 1,30 anni in meno |
| Esami Svolti/Esame 08 Giugno 2026 - Svolto | Esercizio 3, effetto di `LowIncome` | «`LowIncome` non significativa (p=0.190): non c'è evidenza che il reddito basso riduca l'aspettativa di vita (dati regioni)» | giusto per l'ordine che la nota usa, con `region` per prima. Manca l'avvertenza che il disegno è sbilanciato e l'ordine conta: con `LowIncome` per prima F = 17,59 e p = 0,0001, e Tukey trova diverse solo South e North Central (p = 0,045) |
| Esami Svolti/Esame 25 Giugno 2026 - Svolto | Esercizio 1, eterogeneità | «Entrambe le distribuzioni sono al massimo di eterogeneità, ma quella di `Plant` (più modalità) ha Gini molto più alto» | vero: 0,917 contro 0,5. Manca che questi valori non si confrontano tra loro, perché il massimo dipende dal numero di modalità: con l'indice normalizzato valgono entrambe 1 |
| Esami Svolti/Esame 25 Giugno 2026 - Svolto | Esercizio 1, pendenza | «ogni mL/L in più di CO2 aumenta l'uptake medio di ~0.018 μmol/m²·s» | il coefficiente è giusto. Qui la concentrazione è fissata da chi ha fatto l'esperimento, quindi una lettura causale è più difendibile, ma la regressione da sola dà un'associazione media, e l'aumento non è costante: la relazione è curva |
| Esami Svolti/Esame 25 Giugno 2026 - Svolto | Esercizio 3, ipotesi del modello | la nota non verifica le ipotesi | i residui non sono normali (Shapiro-Wilk, p = 0,000001) e le varianze delle celle differiscono (Bartlett, p = 0,0016): va detto nel commento |
| Esami Svolti/Esame 06 Luglio 2026 - Svolto | Esercizio 1, pendenza | «ogni stazione in più che rileva l'evento aumenta la magnitudo media di ~0.016» | il coefficiente è giusto, ma le stazioni non aumentano la magnitudo: sono i terremoti più forti a essere rilevati da più stazioni |
| Esami Svolti/Esame 06 Luglio 2026 - Svolto | Esercizio 3, effetto di `depth_class` | «`depth_class` significativa (p=0.0006): i terremoti superficiali hanno più stazioni (34.8 vs 31.6)» | giusto per l'ordine che la nota usa, con `depth_class` per prima. Manca l'avvertenza che con `mag_class` per prima F = 0,62 e p = 0,43: la media dei superficiali è più alta perché tra loro ci sono più terremoti `high`. Tra gli `high` i superficiali hanno **meno** stazioni (59,6 contro 65,3); tra gli `standard` non ci sono prove di una differenza |
| Esami Svolti/Esame 06 Luglio 2026 - Svolto | Esercizio 3, Tukey | «tutte le differenze tra livelli di `mag_class` e di `depth_class` sono significative» | giusto per l'ordine usato. Per `depth_class` p vale 0,0006 oppure 0,43 secondo l'ordine; i confronti tra le quattro combinazioni non cambiano |
| Esami Svolti/Esame 06 Luglio 2026 - Svolto | Esercizio 3, ipotesi del modello | la nota non verifica le ipotesi | varianze molto diverse: deviazione standard 22–24 nelle celle `high`, 10 nelle `standard` (Bartlett, p < 10⁻¹⁵), e residui non normali. I p-value sono approssimati |
