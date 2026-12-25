**1.** L'errore può venire da una consegna da computer o da smartphone: P(E) = 0,04 · 0,65 + 0,10 · 0,35 = 0,026 + 0,035 = **0,061**. Ha un errore il 6,1% delle consegne. Più della metà degli errori viene dagli smartphone (0,035 su 0,061), anche se sono solo il 35% delle consegne.

**2.** Per il teorema di Bayes, P(computer | nessun errore) = 0,96 · 0,65 / 0,939 = 0,624 / 0,939 = **0,665**. Prima dell'informazione era 0,65: aumenta di poco, perché le consegne senza errori sono la grande maggioranza con entrambi i dispositivi.

**3.** Ci sono 12 prove indipendenti, ognuna con due esiti (errore o no) e la stessa probabilità 0,061: il numero X di consegne con errore ha distribuzione **binomiale** con n = 12 e p = 0,061. In media ci si aspettano 0,73 consegne con errore.

- P(X = 2) = 66 · 0,061² · 0,939¹⁰ = **0,131**.
- P(X ≤ 1) = P(X = 0) + P(X = 1) = 0,470 + 0,366 = **0,836**. In circa cinque sessioni su sei c'è al massimo una consegna con errore.

L'indipendenza è un'ipotesi: un guasto della piattaforma colpirebbe più consegne insieme e renderebbe più probabili i valori alti.
