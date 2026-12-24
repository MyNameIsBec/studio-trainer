# Differenze fra le note e i valori ricalcolati

| Nota | Punto | Scritto | Ricalcolato |
|---|---|---|---|
| Esami Svolti/Esame 06 Luglio 2026 - Svolto | Esercizio 1, forma di `depth` | «forte asimmetria positiva» | indice di asimmetria 0,20: quasi simmetrica ma con due picchi (sotto i 100 km e fra 500 e 650 km), da cui media 311 e mediana 247 |
| Esami Svolti/Esame 06 Luglio 2026 - Svolto | Esercizio 1, V di Cramér | 0,118, dal chi-quadrato con la correzione di Yates | 0,120: la V si calcola dal chi-quadrato senza correzione (14,40) |
| Esami Svolti/Esame 22 Gennaio 2026 - Svolto | Esercizio 1, forma di `Solar.R` | «circa simmetrica» | asimmetria a sinistra: media 184,8 < mediana 207, indice −0,49 (più forte, in valore assoluto, di quello di `Wind`, 0,46, che la nota chiama asimmetrica) |
| Esami Svolti/Esame 22 Gennaio 2026 - Svolto | Esercizio 1, previsione a 12 mph | «IC 95% [24,54; 36,05]» accanto alla previsione | quell’intervallo è per l’ozono **medio** delle giornate con quel vento (`interval = "confidence"`); la traccia chiede «una giornata» e il suo intervallo di previsione è [−22,4; 83,0] |
| Esami Svolti/Esame 22 Gennaio 2026 - Svolto | Esercizio 1, residui | solo non normalità ed eteroschedasticità | manca il difetto principale, la curvatura: residui medi +11,8 con poco vento, −11,3 al centro, +11,4 con molto vento; il termine quadratico in `Wind` ha p = 5·10⁻⁷ |
| Esami Svolti/Esame 22 Gennaio 2026 - Svolto | Esercizio 3, Tukey sulle combinazioni | tre coppie significative (A:L con B:H, A:M, A:H) | sono cinque, tutte quelle con A:L: mancano B:L (p = 0,030) e B:M (p = 0,040) |
| Esami Svolti/Esame 22 Gennaio 2026 - Svolto | Esercizio 3, ipotesi dell’ANOVA | non verificate | normalità accettabile (Shapiro-Wilk p = 0,82), varianze non omogenee (Bartlett p = 0,024; deviazioni standard delle celle da 4,9 a 18,1) |
| Esami Svolti/Esame 22 Gennaio 2026 - Svolto | Esercizio 4, codice | `x <- E` | non si può eseguire: `E` non esiste; vanno scritti i 12 valori. I risultati della nota sono giusti |
